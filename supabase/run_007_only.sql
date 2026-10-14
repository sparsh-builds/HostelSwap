-- HostelSwap: run 007 only (Lost and found). Paste all, press Run once.
-- 007 Lost and found. Run after 006. Safe to run once.
create table public.lostfound (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('lost','found')),
  title text not null check (char_length(title) between 3 and 80),
  details text check (char_length(details) <= 300),
  place text not null check (char_length(place) between 2 and 60),
  happened_on date not null default current_date,
  photo text,
  by_name text not null check (char_length(by_name) between 2 and 40),
  phone text not null check (phone ~ '^[0-9]{10}$'),
  resolved boolean not null default false,
  constraint lostfound_photo_ok check (photo is null or photo like owner_id::text || '/%')
);
create index lostfound_open_idx on public.lostfound (created_at desc) where not resolved;
create index lostfound_owner_idx on public.lostfound (owner_id);

alter table public.lostfound enable row level security;
create policy "everyone sees lostfound" on public.lostfound for select to anon, authenticated using (true);
create policy "login users post lostfound" on public.lostfound for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "owner marks resolved" on public.lostfound for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owner or admin removes lostfound" on public.lostfound for delete to authenticated
  using (owner_id = (select auth.uid()) or exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

-- Phone is never readable directly (same rule as items and needs). Only "resolved" can be updated.
revoke select, update on public.lostfound from anon, authenticated;
grant select (id,created_at,owner_id,kind,title,details,place,happened_on,photo,by_name,resolved) on public.lostfound to anon, authenticated;
grant update (resolved) on public.lostfound to authenticated;

-- Spam: max 5 open posts per user
create function public.enforce_lostfound_limit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.lostfound where owner_id = new.owner_id and not resolved and created_at > now() - interval '30 days') >= 5 then
    raise exception 'Limit: max 5 open posts';
  end if;
  return new;
end $$;
create trigger lostfound_limit before insert on public.lostfound for each row execute function public.enforce_lostfound_limit();
revoke execute on function public.enforce_lostfound_limit() from public, anon, authenticated;

-- reveal_contact now also serves lost and found posts
alter table public.contact_reveals drop constraint if exists contact_reveals_kind_check;
alter table public.contact_reveals add constraint contact_reveals_kind_check check (kind in ('item','need','lost'));

create or replace function public.reveal_contact(p_kind text, p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); ph text; owner uuid; ttl text;
begin
  if uid is null then raise exception 'Please log in'; end if;
  if p_kind = 'item' then select phone, owner_id, title into ph, owner, ttl from public.items where id = p_id;
  elsif p_kind = 'need' then select phone, owner_id, title into ph, owner, ttl from public.needs where id = p_id;
  elsif p_kind = 'lost' then select phone, owner_id, title into ph, owner, ttl from public.lostfound where id = p_id and not resolved;
  else raise exception 'Bad kind'; end if;
  if ph is null then raise exception 'Not found'; end if;
  if owner = uid then return ph; end if;
  if not exists (select 1 from public.contact_reveals where user_id = uid and kind = p_kind and target_id = p_id) then
    if (select count(*) from public.contact_reveals where user_id = uid and created_at > now() - interval '1 day') >= 20 then
      raise exception 'Daily limit reached (20 contacts). Try again tomorrow.';
    end if;
    insert into public.contact_reveals (user_id, kind, target_id) values (uid, p_kind, p_id) on conflict do nothing;
    insert into public.notifications (user_id, kind, text, item_id)
      values (owner, 'interest', case p_kind when 'item' then 'Someone is interested in ' when 'need' then 'Someone can help with ' else 'Someone replied to your post: ' end || ttl,
              case when p_kind = 'item' then p_id else null end);
  end if;
  return ph;
end $$;
revoke all on function public.reveal_contact(text, uuid) from public, anon;
grant execute on function public.reveal_contact(text, uuid) to authenticated;
