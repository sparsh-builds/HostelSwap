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
