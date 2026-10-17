-- 011 Guests: Lost & Found works without sign up. Safe to run more than once.
-- BEFORE running: Supabase Dashboard > Authentication > Sign In / Providers > turn ON "Allow anonymous sign-ins".
-- A guest is a real (anonymous) account with no email. Supabase treats it like a logged-in user, so the rules below
-- fence it in: a guest may use Lost & Found and chat about Lost & Found posts, and nothing else.

create or replace function public.is_guest() returns boolean language sql stable as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
$$;
grant execute on function public.is_guest() to anon, authenticated;

-- RESTRICTIVE policies are ANDed with the existing ones, so the old rules stay as they are.
do $$ declare t text; begin
  foreach t in array array['items','needs','notes','events','saved','profiles'] loop
    execute format('drop policy if exists "guests cannot add" on public.%I', t);
    execute format('create policy "guests cannot add" on public.%I as restrictive for insert to authenticated with check (not public.is_guest())', t);
  end loop;
  foreach t in array array['items','profiles'] loop
    execute format('drop policy if exists "guests cannot edit" on public.%I', t);
    execute format('create policy "guests cannot edit" on public.%I as restrictive for update to authenticated using (not public.is_guest())', t);
  end loop;
end $$;

-- Guests may upload at most 3 photos in total (for a Lost & Found post), and no PDFs or avatars.
drop policy if exists "guests: 3 photos only" on storage.objects;
create policy "guests: 3 photos only" on storage.objects as restrictive for insert to authenticated
  with check (not public.is_guest() or (bucket_id = 'photos' and public.my_file_count('photos') < 3));

-- Guests can start chats only about Lost & Found posts.
create or replace function public.start_chat(p_kind text, p_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); owner uuid; ttl text; oname text; sname text; cid uuid;
begin
  if uid is null then raise exception 'Please log in'; end if;
  if public.is_guest() and p_kind <> 'lost' then raise exception 'Create an account to message about this'; end if;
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

-- Guest accounts older than 30 days are deleted (their posts are hidden after 30 days anyway).
create or replace function public.purge_old_guests() returns void language sql security definer set search_path = public, auth as $$
  delete from auth.users where is_anonymous and created_at < now() - interval '30 days';
$$;
revoke all on function public.purge_old_guests() from public, anon, authenticated;
do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('purge-old-guests', '45 3 * * *', 'select public.purge_old_guests()');
exception when others then
  raise notice 'pg_cron is not enabled. Turn it on in Database > Extensions, or run select public.purge_old_guests(); now and then.';
end $$;
