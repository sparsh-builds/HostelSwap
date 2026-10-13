-- Wanted board: From-Until date range (exam ke din ke liye). SQL Editor mein Run karo.
alter table public.needs add column needed_from date;
alter table public.needs add constraint needs_dates_ok check (needed_from is null or needed_by is null or needed_from <= needed_by);
grant select (needed_from) on public.needs to anon;
