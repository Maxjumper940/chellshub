-- ChellsHub product categories. Paste this whole file into the Supabase SQL editor and run it.
-- It is safe to run again. Run it after 20261019120000_init.sql and 20261020000000_helpers.sql.
-- The app uses the service role key. Visitors do not get a database key.
--
-- Deleting a category does not delete its products. Their category becomes empty,
-- and the shop shows them as Uncategorised.

create table if not exists public.categories (
  id uuid primary key,
  name text not null,
  slug text not null,
  position integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists categories_slug_key on public.categories (slug);
create index if not exists categories_position_idx on public.categories (position, name);

alter table public.products add column if not exists category_id uuid references public.categories (id) on delete set null;

create index if not exists products_category_id_idx on public.products (category_id);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'categories_name_length'
      and conrelid = 'public.categories'::regclass
  ) then
    alter table public.categories
      add constraint categories_name_length
      check (char_length(btrim(name)) between 1 and 40);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'categories_slug_shape'
      and conrelid = 'public.categories'::regclass
  ) then
    alter table public.categories
      add constraint categories_slug_shape
      check (
        char_length(slug) between 1 and 48
        and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
      );
  end if;
end $$;

alter table public.categories enable row level security;

revoke all on table public.categories from anon, authenticated;

grant all on table public.categories to service_role;
