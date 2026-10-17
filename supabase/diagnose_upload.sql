-- HostelSwap: why can a new user not post? Safe to run: it only reads, and the test post/photo are rolled back.
-- Run PART A first and look at each result tab. Then change the email in PART B to the account that fails and run it.
-- If PART B stops with a red error, that error text is the answer: send it to me.

-- ===== PART A: what the database looks like right now (read only) =====
select 'storage policies on photos' as check, policyname, cmd, with_check
from pg_policies where schemaname = 'storage' and tablename = 'objects' order by policyname;

select 'photos bucket' as check, id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'photos';

select 'functions the app calls' as check, p.proname,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated_can_run
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('my_file_count','reveal_contact','paths_ok') order by 2;

select 'items rules' as check, conname, pg_get_constraintdef(oid) as rule
from pg_constraint where conrelid = 'public.items'::regclass and contype = 'c' order by 2;

select 'which migrations are in' as check,
       (to_regclass('public.lostfound') is not null) as m007_lost_found,
       exists (select 1 from pg_constraint where conname = 'items_cat_check' and pg_get_constraintdef(oid) like '%Calculator%') as m008_categories,
       (to_regclass('public.chats') is not null) as m009_chat_hostels;

-- ===== PART B: act like the failing account (everything is rolled back at the end) =====
begin;
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'PUT-THE-FAILING-USERS-EMAIL-HERE'), 'role', 'authenticated')::text, true);
set local role authenticated;

select auth.uid() as acting_as;                                  -- must show a uuid, not empty
select public.my_file_count('photos') as photos_already_uploaded; -- must show a number

insert into storage.objects (bucket_id, name) values ('photos', auth.uid()::text || '/diag-test.jpg');   -- the photo upload step

insert into public.items (title, cat, type, price, seller_name, phone, photos)                           -- the "Publish" step
values ('diag test', 'Other', 'free', 0, 'Diag', '9999999999', array[auth.uid()::text || '/diag-test.jpg']);

select 'both steps worked for this user' as result;
rollback;
