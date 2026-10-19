-- ChellsHub storage. Paste this whole file into the Supabase SQL editor and run it.
-- It is safe to run again. The app talks to these tables with the service role key.
-- Visitors do not get a database key.

create table if not exists public.products (
  id uuid primary key,
  name text not null,
  price_kobo bigint not null check (price_kobo >= 0),
  image_file text not null,
  is_sample boolean not null default false,
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create table if not exists public.app_meta (
  key text primary key,
  value text not null
);

create table if not exists public.orders (
  id uuid primary key,
  code text not null unique,
  customer_name text not null,
  phone text not null,
  notes text not null default '',
  status text not null check (status in ('pending', 'confirmed', 'done')),
  total_kobo bigint not null check (total_kobo >= 0),
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create table if not exists public.order_items (
  id uuid primary key,
  order_id uuid not null references public.orders (id),
  product_id uuid,
  product_name text not null,
  unit_price_kobo bigint not null check (unit_price_kobo >= 0),
  quantity integer not null check (quantity between 1 and 99),
  position integer not null check (position >= 0)
);

create table if not exists public.login_attempts (
  attempt_key text primary key,
  failure_count integer not null check (failure_count >= 0),
  reset_at timestamptz not null
);

create index if not exists products_created_at_idx on public.products (created_at desc);
create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists order_items_order_id_idx on public.order_items (order_id);

alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.app_meta enable row level security;
alter table public.login_attempts enable row level security;

revoke all on table public.products from anon, authenticated;
revoke all on table public.orders from anon, authenticated;
revoke all on table public.order_items from anon, authenticated;
revoke all on table public.app_meta from anon, authenticated;
revoke all on table public.login_attempts from anon, authenticated;

-- One order and its lines are saved together. Only the service role may call this.
create or replace function public.create_shop_order(
  p_id uuid,
  p_code text,
  p_customer_name text,
  p_phone text,
  p_notes text,
  p_total_kobo bigint,
  p_items jsonb
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  stamp timestamptz := now();
begin
  insert into public.orders (
    id, code, customer_name, phone, notes, status, total_kobo, created_at, updated_at
  ) values (
    p_id, p_code, p_customer_name, p_phone, p_notes, 'pending', p_total_kobo, stamp, stamp
  );

  insert into public.order_items (
    id, order_id, product_id, product_name, unit_price_kobo, quantity, position
  )
  select
    item.id,
    p_id,
    item.product_id,
    item.product_name,
    item.unit_price_kobo,
    item.quantity,
    item.position
  from jsonb_to_recordset(p_items) as item(
    id uuid,
    product_id uuid,
    product_name text,
    unit_price_kobo bigint,
    quantity integer,
    position integer
  );
end;
$$;

revoke all on function public.create_shop_order(uuid, text, text, text, text, bigint, jsonb) from public;
revoke all on function public.create_shop_order(uuid, text, text, text, text, bigint, jsonb) from anon, authenticated;
grant execute on function public.create_shop_order(uuid, text, text, text, text, bigint, jsonb) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-photos',
  'product-photos',
  true,
  4194304,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
)
on conflict (id) do update
set
  public = true,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "product photos are public to read" on storage.objects;
create policy "product photos are public to read"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'product-photos');
