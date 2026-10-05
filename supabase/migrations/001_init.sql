-- HostelSwap schema. Supabase Dashboard -> SQL Editor mein poora paste karke Run karo.
create extension if not exists pg_trgm;   -- title search ko tez karne ke liye

create table public.items (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title       text not null check (char_length(title) between 2 and 60),
  cat         text not null check (cat in ('Cooler','Books','Bedding','Kitchen','Electronics','Daily')),
  type        text not null check (type in ('free','sell')),
  price       int  not null default 0 check (price between 0 and 100000),
  orig        int  not null default 0 check (orig >= 0),
  cond        text check (char_length(cond) <= 60),
  seller_name text not null check (char_length(seller_name) between 2 and 40),
  phone       text not null check (phone ~ '^[0-9]{10}$'),
  photos      text[] not null default '{}' check (cardinality(photos) between 1 and 4),
  docs        text[] not null default '{}' check (cardinality(docs) <= 2)
);

-- INDEXES: bina inke 1000 users par table scan hoga aur site dheemi
create index items_created_idx on public.items (created_at desc);
create index items_owner_idx   on public.items (owner_id, created_at desc);
create index items_type_idx    on public.items (type, created_at desc);
create index items_title_trgm  on public.items using gin (title gin_trgm_ops);

-- RLS: kaun kya kar sakta hai, database khud enforce karta hai
alter table public.items enable row level security;
create policy "sab dekh sakte hain" on public.items for select to anon, authenticated using (true);
create policy "login wala apne naam se daale" on public.items for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "sirf owner hataye" on public.items for delete to authenticated using (owner_id = (select auth.uid()));
-- Sirf college email: insert policy mein  and (auth.jwt()->>'email') like '%@tumhare-college.edu'  jodo

-- PRIVACY: phone column logout users ko nahi milta
revoke select on public.items from anon;
grant select (id,created_at,owner_id,title,cat,type,price,orig,cond,seller_name,photos,docs) on public.items to anon;

-- SPAM: ek user ke max 10 listings
create function public.enforce_listing_limit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.items where owner_id = new.owner_id) >= 10 then
    raise exception 'Limit: max 10 listings';
  end if;
  return new;
end $$;
create trigger listing_limit before insert on public.items for each row execute function public.enforce_listing_limit();

-- STORAGE: public bucket, sirf jpeg, 1MB max, upload/delete sirf apne folder (uid/) mein
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos','photos', true, 1048576, array['image/jpeg']) on conflict (id) do nothing;
create policy "apne folder mein upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "apne folder se delete" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
