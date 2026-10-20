-- Let a product be saved with no price yet. The shop then shows "Ask for price".
-- Safe to run again. Run this in the Supabase SQL editor before using this version.

do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'products'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%price_kobo%'
  loop
    execute format('alter table public.products drop constraint %I', constraint_name);
  end loop;
end $$;

alter table public.products alter column price_kobo drop not null;

alter table public.products drop constraint if exists products_price_kobo_check;
alter table public.products
  add constraint products_price_kobo_check check (price_kobo is null or price_kobo >= 0);
