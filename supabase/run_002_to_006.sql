-- HostelSwap: run 002 to 006 in one go (001 must already be done). Paste all, press Run once.

-- ===== 002_events_notes =====
-- Events + Notes. Supabase SQL Editor mein poora paste karke Run karo.
create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;
create policy "see own admin row" on public.admins for select to authenticated using (user_id = (select auth.uid()));

create table public.events (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 80),
  kind text not null check (kind in ('tournament','club','cultural','notice')),
  starts_at timestamptz not null,
  venue text not null check (char_length(venue) between 2 and 80),
  description text check (char_length(description) <= 400));
create index events_start_idx on public.events (starts_at);
alter table public.events enable row level security;
create policy "everyone sees events" on public.events for select to anon, authenticated using (true);
create policy "admins post events" on public.events for insert to authenticated
  with check (owner_id = (select auth.uid()) and exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy "admins remove events" on public.events for delete to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

create table public.notes (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 80),
  subject text not null check (char_length(subject) between 2 and 40),
  sem int not null check (sem between 1 and 8),
  by_name text not null check (char_length(by_name) between 2 and 40),
  file_path text not null, size_kb int not null check (size_kb between 1 and 5120));
create index notes_created_idx on public.notes (created_at desc);
alter table public.notes enable row level security;
create policy "everyone sees notes" on public.notes for select to anon, authenticated using (true);
create policy "login users share notes" on public.notes for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "owner or admin removes notes" on public.notes for delete to authenticated
  using (owner_id = (select auth.uid()) or exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('notes','notes', true, 5242880, array['application/pdf']) on conflict (id) do nothing;
create policy "notes upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'notes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "notes delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'notes' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Khud ko admin banao (apna email likho), phir alag se Run karo:
-- insert into public.admins (user_id) select id from auth.users where email = 'tumhara@email.com';

-- ===== 003_profiles_saved_alerts =====
-- Round 1: profiles, saved items, notifications, price-drop alerts. SQL Editor mein Run karo.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade, created_at timestamptz default now(),
  name text not null check (char_length(name) between 2 and 40), block text check (char_length(block) <= 30),
  phone text check (phone ~ '^[0-9]{10}$'), avatar text);
alter table public.profiles enable row level security;
create policy "read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "create own profile" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "update own profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create table public.saved (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  created_at timestamptz default now(), primary key (user_id, item_id));
alter table public.saved enable row level security;
create policy "read own saved" on public.saved for select to authenticated using (user_id = (select auth.uid()));
create policy "save items" on public.saved for insert to authenticated with check (user_id = (select auth.uid()));
create policy "unsave items" on public.saved for delete to authenticated using (user_id = (select auth.uid()));

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade, created_at timestamptz not null default now(),
  kind text not null, text text not null, item_id uuid references public.items(id) on delete cascade, read boolean not null default false);
create index notif_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
create policy "read own alerts" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "mark own alerts read" on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Seller price kam kare to saved karne walon ko alert (database khud bhejta hai, client nahi)
create function public.notify_price_drop() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.price < old.price then
    insert into public.notifications (user_id, kind, text, item_id)
    select s.user_id, 'price', new.title || ' dropped to Rs ' || new.price || ' (was Rs ' || old.price || ')', new.id
    from public.saved s where s.item_id = new.id and s.user_id <> new.owner_id;
  end if;
  return new;
end $$;
create trigger items_price_drop after update of price on public.items for each row execute function public.notify_price_drop();
create policy "owner updates items" on public.items for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars','avatars', true, 524288, array['image/jpeg']) on conflict (id) do nothing;
create policy "avatar upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatar delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ===== 004_timeline_wanted =====
-- Timeline on items + Wanted board. SQL Editor mein Run karo.
alter table public.items add column available_until date;
grant select (available_until) on public.items to anon;   -- logout users bhi expiry filter use kar sakein

create table public.needs (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 80),
  details text check (char_length(details) <= 300),
  kind text not null check (kind in ('borrow','buy')),
  needed_by date, budget int check (budget between 0 and 100000),
  by_name text not null check (char_length(by_name) between 2 and 40),
  phone text not null check (phone ~ '^[0-9]{10}$'));
create index needs_created_idx on public.needs (created_at desc);
alter table public.needs enable row level security;
create policy "everyone sees needs" on public.needs for select to anon, authenticated using (true);
create policy "login users post needs" on public.needs for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "owner or admin removes needs" on public.needs for delete to authenticated
  using (owner_id = (select auth.uid()) or exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
-- Phone sirf login wale ko
revoke select on public.needs from anon;
grant select (id,created_at,owner_id,title,details,kind,needed_by,budget,by_name) on public.needs to anon;
-- Spam: max 5 open requests per user
create function public.enforce_need_limit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.needs where owner_id = new.owner_id and (needed_by is null or needed_by >= current_date)) >= 5 then
    raise exception 'Limit: max 5 open requests'; end if;
  return new;
end $$;
create trigger need_limit before insert on public.needs for each row execute function public.enforce_need_limit();

-- ===== 005_need_dates =====
-- Wanted board: From-Until date range (exam ke din ke liye). SQL Editor mein Run karo.
alter table public.needs add column needed_from date;
alter table public.needs add constraint needs_dates_ok check (needed_from is null or needed_by is null or needed_from <= needed_by);
grant select (needed_from) on public.needs to anon;

-- ===== 006_security =====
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
