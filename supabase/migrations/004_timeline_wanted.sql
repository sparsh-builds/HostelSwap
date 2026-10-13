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
