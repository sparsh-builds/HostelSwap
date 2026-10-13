-- 006 Security hardening. Run AFTER 001-005. Deploy the matching frontend in the same sitting.
-- 1) Phone numbers can no longer be bulk-read. They are only handed out one at a time by reveal_contact().
-- 2) Upload caps per user (photos 80, notes 20, avatars 6).
-- 3) Photo paths must live inside the owner's own folder.
-- 4) Trigger functions are not callable from the API.

-- ---------- 1. Phone lock ----------
revoke select on public.items from anon, authenticated;
grant select (id,created_at,owner_id,title,cat,type,price,orig,cond,seller_name,photos,docs,available_until) on public.items to anon, authenticated;
revoke select on public.needs from anon, authenticated;
grant select (id,created_at,owner_id,title,details,kind,needed_from,needed_by,budget,by_name) on public.needs to anon, authenticated;

create table public.contact_reveals (
  user_id    uuid not null references auth.users(id) on delete cascade,
  kind       text not null check (kind in ('item','need')),
  target_id  uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, target_id)
);
create index contact_reveals_user_time on public.contact_reveals (user_id, created_at desc);
alter table public.contact_reveals enable row level security;   -- no policies: only the function below touches it

create or replace function public.reveal_contact(p_kind text, p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); ph text; owner uuid; ttl text; fresh boolean;
begin
  if uid is null then raise exception 'Please log in'; end if;
  if p_kind = 'item' then select phone, owner_id, title into ph, owner, ttl from public.items where id = p_id;
  elsif p_kind = 'need' then select phone, owner_id, title into ph, owner, ttl from public.needs where id = p_id;
  else raise exception 'Bad kind'; end if;
  if ph is null then raise exception 'Not found'; end if;
  if owner = uid then return ph; end if;
  -- Re-opening something you already revealed is free and does not count.
  if not exists (select 1 from public.contact_reveals where user_id = uid and kind = p_kind and target_id = p_id) then
    if (select count(*) from public.contact_reveals where user_id = uid and created_at > now() - interval '1 day') >= 20 then
      raise exception 'Daily limit reached (20 contacts). Try again tomorrow.';
    end if;
    insert into public.contact_reveals (user_id, kind, target_id) values (uid, p_kind, p_id) on conflict do nothing;
    insert into public.notifications (user_id, kind, text, item_id)
      values (owner, 'interest', case when p_kind = 'item' then 'Someone is interested in ' else 'Someone can help with ' end || ttl,
              case when p_kind = 'item' then p_id else null end);
  end if;
  return ph;
end $$;
revoke all on function public.reveal_contact(text, uuid) from public, anon;
grant execute on function public.reveal_contact(text, uuid) to authenticated;

-- ---------- 2. Upload caps ----------
create or replace function public.my_file_count(b text) returns int
language sql security definer stable set search_path = public, storage as $$
  select count(*)::int from storage.objects where bucket_id = b and (storage.foldername(name))[1] = auth.uid()::text
$$;
revoke all on function public.my_file_count(text) from public, anon;
grant execute on function public.my_file_count(text) to authenticated;

drop policy if exists "apne folder mein upload" on storage.objects;
create policy "apne folder mein upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text and public.my_file_count('photos') < 80);
drop policy if exists "notes upload own folder" on storage.objects;
create policy "notes upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'notes' and (storage.foldername(name))[1] = (select auth.uid())::text and public.my_file_count('notes') < 20);
drop policy if exists "avatar upload own folder" on storage.objects;
create policy "avatar upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text and public.my_file_count('avatars') < 6);

create or replace function public.enforce_notes_limit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.notes where owner_id = new.owner_id) >= 20 then raise exception 'Limit: max 20 notes'; end if;
  return new;
end $$;
drop trigger if exists notes_limit on public.notes;
create trigger notes_limit before insert on public.notes for each row execute function public.enforce_notes_limit();

-- ---------- 3. Paths must belong to the owner ----------
create or replace function public.paths_ok(o uuid, p text[]) returns boolean language sql immutable as $$
  select coalesce(bool_and(x like o::text || '/%'), true) from unnest(p) x
$$;
alter table public.items add constraint items_paths_ok check (public.paths_ok(owner_id, photos || docs)) not valid;

-- ---------- 4. Trigger functions are not API endpoints ----------
revoke execute on function public.enforce_listing_limit() from public, anon, authenticated;
revoke execute on function public.enforce_need_limit() from public, anon, authenticated;
revoke execute on function public.notify_price_drop() from public, anon, authenticated;
revoke execute on function public.enforce_notes_limit() from public, anon, authenticated;

-- Check afterwards (should list reveal_contact and my_file_count only):
-- select routine_name from information_schema.routine_privileges where grantee in ('anon','authenticated') and routine_schema='public';
