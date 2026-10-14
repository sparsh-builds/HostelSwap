-- 008 More categories: Study, Calculator, Drafter, Lab, Cycle, Clothes, Other. Safe to run once; old listings are untouched.
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.items'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%cat%in%' loop
    execute format('alter table public.items drop constraint %I', c);
  end loop;
end $$;
alter table public.items add constraint items_cat_check
  check (cat in ('Cooler','Books','Study','Calculator','Drafter','Lab','Electronics','Bedding','Kitchen','Cycle','Clothes','Daily','Other'));
