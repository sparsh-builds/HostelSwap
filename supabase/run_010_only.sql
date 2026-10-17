-- 010 Mess meal timings, editable from the admin dashboard (no code change needed). Safe to run once.
create table if not exists public.mess_times (
  meal   text primary key check (meal in ('breakfast','lunch','snacks','dinner')),
  from_t text not null check (from_t ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  to_t   text not null check (to_t   ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  check (from_t < to_t)
);
alter table public.mess_times enable row level security;
drop policy if exists "everyone sees times" on public.mess_times;
drop policy if exists "admins add times"    on public.mess_times;
drop policy if exists "admins edit times"   on public.mess_times;
create policy "everyone sees times" on public.mess_times for select to anon, authenticated using (true);
create policy "admins add times"    on public.mess_times for insert to authenticated with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy "admins edit times"   on public.mess_times for update to authenticated using (exists (select 1 from public.admins a where a.user_id = (select auth.uid()))) with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
revoke insert, update, delete on public.mess_times from anon;
