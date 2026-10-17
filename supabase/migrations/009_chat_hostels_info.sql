-- 009 Hostels, chat-only contact, in-app chat, mess menu, important numbers.
-- Run AFTER 001-008, and BEFORE you deploy the matching frontend. Safe to run once.

-- ---------- 1. Hostel + "chat only" on every post type ----------
-- show_phone = false means the number is never given out; people use the in-app chat instead.
-- Existing posts keep working: they are backfilled with show_phone = true, new rows default to false.
alter table public.items     add column hostel text check (char_length(hostel) <= 10), add column show_phone boolean not null default true;
alter table public.needs     add column hostel text check (char_length(hostel) <= 10), add column show_phone boolean not null default true;
alter table public.lostfound add column hostel text check (char_length(hostel) <= 10), add column show_phone boolean not null default true;
alter table public.items     alter column show_phone set default false;
alter table public.needs     alter column show_phone set default false;
alter table public.lostfound alter column show_phone set default false;

-- A number is only required when the poster chose to show it.
alter table public.items     alter column phone drop not null;
alter table public.needs     alter column phone drop not null;
alter table public.lostfound alter column phone drop not null;
alter table public.items     add constraint items_phone_if_shown     check (not show_phone or phone is not null);
alter table public.needs     add constraint needs_phone_if_shown     check (not show_phone or phone is not null);
alter table public.lostfound add constraint lostfound_phone_if_shown check (not show_phone or phone is not null);

-- The phone column stays locked (006). These two new columns are public.
grant select (hostel, show_phone) on public.items to anon, authenticated;
grant select (hostel, show_phone) on public.needs to anon, authenticated;
grant select (hostel, show_phone) on public.lostfound to anon, authenticated;

alter table public.profiles add column hostel text check (char_length(hostel) <= 10);

-- reveal_contact: honours "chat only". Nobody (except the owner) can pull a hidden number.
create or replace function public.reveal_contact(p_kind text, p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); ph text; owner uuid; ttl text; sp boolean;
begin
  if uid is null then raise exception 'Please log in'; end if;
  if p_kind = 'item' then select phone, owner_id, title, show_phone into ph, owner, ttl, sp from public.items where id = p_id;
  elsif p_kind = 'need' then select phone, owner_id, title, show_phone into ph, owner, ttl, sp from public.needs where id = p_id;
  elsif p_kind = 'lost' then select phone, owner_id, title, show_phone into ph, owner, ttl, sp from public.lostfound where id = p_id and not resolved;
  else raise exception 'Bad kind'; end if;
  if owner is null then raise exception 'Not found'; end if;
  if owner = uid then return ph; end if;
  if not sp or ph is null then raise exception 'This person prefers chat. Use the Message button.'; end if;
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

-- ---------- 2. In-app chat ----------
create table public.chats (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  kind         text not null check (kind in ('item','need','lost')),
  target_id    uuid not null,
  title        text not null,                       -- snapshot of the post title
  starter_id   uuid not null references auth.users(id) on delete cascade,
  owner_id     uuid not null references auth.users(id) on delete cascade,
  starter_name text not null,
  owner_name   text not null,
  last_at      timestamptz not null default now(),
  last_by      uuid,
  last_text    text,
  starter_seen timestamptz not null default now(),
  owner_seen   timestamptz not null default now(),
  unique (kind, target_id, starter_id),
  check (starter_id <> owner_id)
);
create index chats_starter_idx on public.chats (starter_id, last_at desc);
create index chats_owner_idx   on public.chats (owner_id, last_at desc);

create table public.messages (
  id         bigint generated always as identity primary key,
  chat_id    uuid not null references public.chats(id) on delete cascade,
  sender_id  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index messages_chat_idx on public.messages (chat_id, id);

create table public.chat_blocks (
  blocker_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.chat_reports (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  chat_id     uuid,
  reason      text not null check (char_length(reason) between 1 and 300),
  transcript  jsonb not null default '[]'
);

alter table public.chats        enable row level security;
alter table public.messages     enable row level security;
alter table public.chat_blocks  enable row level security;
alter table public.chat_reports enable row level security;

-- No direct writes to chats or reports from the API; only the functions below (and the message trigger) change them.
revoke all on public.chats, public.messages, public.chat_blocks, public.chat_reports from anon, authenticated;
grant select on public.chats to authenticated;
grant select, insert on public.messages to authenticated;          -- no edit, no delete
grant select, insert, delete on public.chat_blocks to authenticated;
grant select on public.chat_reports to authenticated;               -- RLS below: admins only

create policy "see own chats" on public.chats for select to authenticated
  using ((select auth.uid()) in (starter_id, owner_id));

create policy "see own blocks" on public.chat_blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy "block someone" on public.chat_blocks for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy "unblock someone" on public.chat_blocks for delete to authenticated using (blocker_id = (select auth.uid()));

create policy "admins read reports" on public.chat_reports for select to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

-- Can the caller write in this chat? (member, and nobody blocked the other)
create or replace function public.can_message(p_chat uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.chats c
    where c.id = p_chat and auth.uid() in (c.starter_id, c.owner_id)
      and not exists (select 1 from public.chat_blocks b
        where (b.blocker_id = c.starter_id and b.blocked_id = c.owner_id) or (b.blocker_id = c.owner_id and b.blocked_id = c.starter_id)))
$$;
revoke all on function public.can_message(uuid) from public, anon;
grant execute on function public.can_message(uuid) to authenticated;

create policy "read messages of own chats" on public.messages for select to authenticated
  using (exists (select 1 from public.chats c where c.id = chat_id and (select auth.uid()) in (c.starter_id, c.owner_id)));
create policy "send in own chats" on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and public.can_message(chat_id));

-- Spam brakes: 20 messages a minute, 500 per chat.
create or replace function public.messages_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.messages where sender_id = new.sender_id and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Limit: slow down a little'; end if;
  if (select count(*) from public.messages where chat_id = new.chat_id) >= 500 then
    raise exception 'Limit: this chat is full'; end if;
  return new;
end $$;
create trigger messages_guard_t before insert on public.messages for each row execute function public.messages_guard();

-- Keep the inbox row fresh (last message, unread state).
create or replace function public.messages_after() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.chats set last_at = new.created_at, last_by = new.sender_id, last_text = left(new.body, 80),
    starter_seen = case when starter_id = new.sender_id then new.created_at else starter_seen end,
    owner_seen   = case when owner_id   = new.sender_id then new.created_at else owner_seen end
  where id = new.chat_id;
  return new;
end $$;
create trigger messages_after_t after insert on public.messages for each row execute function public.messages_after();
revoke execute on function public.messages_guard() from public, anon, authenticated;
revoke execute on function public.messages_after() from public, anon, authenticated;

-- Start (or reopen) a chat about a post. The post owner is looked up here, never trusted from the client.
create or replace function public.start_chat(p_kind text, p_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); owner uuid; ttl text; oname text; sname text; cid uuid;
begin
  if uid is null then raise exception 'Please log in'; end if;
  if p_kind = 'item' then select owner_id, title, seller_name into owner, ttl, oname from public.items where id = p_id;
  elsif p_kind = 'need' then select owner_id, title, by_name into owner, ttl, oname from public.needs where id = p_id;
  elsif p_kind = 'lost' then select owner_id, title, by_name into owner, ttl, oname from public.lostfound where id = p_id and not resolved;
  else raise exception 'Bad kind'; end if;
  if owner is null then raise exception 'Not found'; end if;
  if owner = uid then raise exception 'This is your own post'; end if;
  select id into cid from public.chats where kind = p_kind and target_id = p_id and starter_id = uid;
  if cid is not null then return cid; end if;
  if exists (select 1 from public.chat_blocks where blocker_id = owner and blocked_id = uid) then raise exception 'Not available'; end if;
  if (select count(*) from public.chats where starter_id = uid and created_at > now() - interval '1 day') >= 15 then
    raise exception 'Daily limit reached (15 new chats). Try again tomorrow.'; end if;
  select name into sname from public.profiles where id = uid;
  insert into public.chats (kind, target_id, title, starter_id, owner_id, starter_name, owner_name)
    values (p_kind, p_id, ttl, uid, owner, coalesce(sname, 'A student'), oname) returning id into cid;
  return cid;
end $$;
revoke all on function public.start_chat(text, uuid) from public, anon;
grant execute on function public.start_chat(text, uuid) to authenticated;

create or replace function public.mark_chat_seen(p_chat uuid) returns void
language sql security definer set search_path = public as $$
  update public.chats set
    starter_seen = case when starter_id = auth.uid() then now() else starter_seen end,
    owner_seen   = case when owner_id   = auth.uid() then now() else owner_seen end
  where id = p_chat and auth.uid() in (starter_id, owner_id)
$$;
revoke all on function public.mark_chat_seen(uuid) from public, anon;
grant execute on function public.mark_chat_seen(uuid) to authenticated;

-- Number of chats with something new for me (RLS applies, so only my chats are counted).
create or replace function public.my_unread_chats() returns int
language sql stable set search_path = public as $$
  select count(*)::int from public.chats
  where last_by is not null and last_by <> auth.uid() and (
    (starter_id = auth.uid() and last_at > starter_seen) or (owner_id = auth.uid() and last_at > owner_seen))
$$;
revoke all on function public.my_unread_chats() from public, anon;
grant execute on function public.my_unread_chats() to authenticated;

-- Report a chat: saves the reason and the last 30 messages so an admin can review without reading every chat.
create or replace function public.report_chat(p_chat uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Please log in'; end if;
  if not exists (select 1 from public.chats where id = p_chat and uid in (starter_id, owner_id)) then raise exception 'Not found'; end if;
  if (select count(*) from public.chat_reports where reporter_id = uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Limit: too many reports today'; end if;
  insert into public.chat_reports (reporter_id, chat_id, reason, transcript)
  select uid, p_chat, left(p_reason, 300), coalesce(jsonb_agg(jsonb_build_object('from', m.sender_id, 'at', m.created_at, 'text', m.body) order by m.id), '[]')
  from (select * from public.messages where chat_id = p_chat order by id desc limit 30) m;
end $$;
revoke all on function public.report_chat(uuid, text) from public, anon;
grant execute on function public.report_chat(uuid, text) to authenticated;

-- Housekeeping: chats quiet for 30 days (and their messages) are deleted; reports after 90 days.
create or replace function public.purge_old_chats() returns void language sql security definer set search_path = public as $$
  delete from public.chats where last_at < now() - interval '30 days';
  delete from public.chat_reports where created_at < now() - interval '90 days';
$$;
revoke all on function public.purge_old_chats() from public, anon, authenticated;
do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('purge-old-chats', '30 3 * * *', 'select public.purge_old_chats()');
exception when others then
  raise notice 'pg_cron is not enabled. Turn it on in Database > Extensions, or run select public.purge_old_chats(); now and then.';
end $$;

-- ---------- 3. Mess menu and important numbers (admins edit, everyone reads) ----------
create table public.mess_menu (
  hostel     text not null check (char_length(hostel) <= 10),   -- a hostel id from src/config.js, or 'all'
  day        smallint not null check (day between 0 and 6),     -- 0 = Sunday ... 6 = Saturday
  meal       text not null check (meal in ('breakfast','lunch','snacks','dinner')),
  items      text not null check (char_length(items) between 1 and 300),
  updated_at timestamptz not null default now(),
  primary key (hostel, day, meal)
);
create table public.contacts (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  hostel     text not null default 'all' check (char_length(hostel) <= 10),
  name       text not null check (char_length(name) between 2 and 60),
  role       text check (char_length(role) <= 60),
  phone      text not null check (phone ~ '^\+?[0-9]{6,14}$'),
  sort       int not null default 0
);
alter table public.mess_menu enable row level security;
alter table public.contacts  enable row level security;
create policy "everyone sees menu" on public.mess_menu for select to anon, authenticated using (true);
create policy "admins add menu"    on public.mess_menu for insert to authenticated with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy "admins edit menu"   on public.mess_menu for update to authenticated using (exists (select 1 from public.admins a where a.user_id = (select auth.uid()))) with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy "admins remove menu" on public.mess_menu for delete to authenticated using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy "everyone sees contacts" on public.contacts for select to anon, authenticated using (true);
create policy "admins add contacts"    on public.contacts for insert to authenticated with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy "admins remove contacts" on public.contacts for delete to authenticated using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
revoke insert, update, delete on public.mess_menu, public.contacts from anon;
