-- Product descriptions and customer reviews. Paste this whole file into the Supabase SQL editor and run it.
-- It is safe to run again. Run it after the earlier migrations.
-- The app uses the service role key. Visitors do not get a database key.
--
-- Until it runs, the shop still works: products show no description, the reviews section says
-- reviews are not open yet, and saving a product with a description asks for this update.

alter table public.products add column if not exists description text not null default '';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'products_description_length'
      and conrelid = 'public.products'::regclass
  ) then
    alter table public.products
      add constraint products_description_length check (char_length(description) <= 1000);
  end if;
end $$;

-- A review waits as 'pending' until the owner approves it. Only 'approved' reviews show in the shop.
-- Deleting a product deletes its reviews.
create table if not exists public.reviews (
  id uuid primary key,
  product_id uuid not null references public.products (id) on delete cascade,
  author_name text not null check (char_length(author_name) between 1 and 80),
  rating integer not null check (rating between 1 and 5),
  body text not null check (char_length(body) between 1 and 600),
  status text not null check (status in ('pending', 'approved')),
  created_at timestamptz not null,
  approved_at timestamptz
);

create index if not exists reviews_product_status_idx on public.reviews (product_id, status, created_at desc);
create index if not exists reviews_status_idx on public.reviews (status, created_at desc);

alter table public.reviews enable row level security;
revoke all on table public.reviews from anon, authenticated;
