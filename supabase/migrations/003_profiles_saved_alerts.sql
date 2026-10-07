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
