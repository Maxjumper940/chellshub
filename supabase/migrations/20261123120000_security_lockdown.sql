-- Extra lock on shop data. Safe to run again.
-- Customers do not have database accounts. The website uses the service role key on the server.
-- anon and authenticated, and the public role, cannot read orders, reviews, helpers, or login attempts.
-- Product photos stay publicly readable. They are the catalogue, not customer records.
-- The order functions refuse a price that does not match the product still on the shelf.

revoke all on table public.products from public, anon, authenticated;
revoke all on table public.app_meta from public, anon, authenticated;
revoke all on table public.orders from public, anon, authenticated;
revoke all on table public.order_items from public, anon, authenticated;
revoke all on table public.login_attempts from public, anon, authenticated;
revoke all on table public.helpers from public, anon, authenticated;
revoke all on table public.categories from public, anon, authenticated;
revoke all on table public.reviews from public, anon, authenticated;

grant all on table public.products to service_role;
grant all on table public.app_meta to service_role;
grant all on table public.orders to service_role;
grant all on table public.order_items to service_role;
grant all on table public.login_attempts to service_role;
grant all on table public.helpers to service_role;
grant all on table public.categories to service_role;
grant all on table public.reviews to service_role;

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
  line_total bigint;
begin
  if exists (
    select 1
    from jsonb_to_recordset(p_items) as item(
      id uuid,
      product_id uuid,
      product_name text,
      unit_price_kobo bigint,
      quantity integer,
      position integer
    )
    join public.products as product on product.id = item.product_id
    where product.price_kobo is distinct from item.unit_price_kobo
  ) then
    raise exception 'order price does not match the shop';
  end if;

  select coalesce(sum(item.unit_price_kobo * item.quantity), 0)
  into line_total
  from jsonb_to_recordset(p_items) as item(
    id uuid,
    product_id uuid,
    product_name text,
    unit_price_kobo bigint,
    quantity integer,
    position integer
  );

  if p_total_kobo is distinct from line_total then
    raise exception 'order total does not match the lines';
  end if;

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

create or replace function public.create_shop_order_v2(
  p_id uuid,
  p_code text,
  p_customer_name text,
  p_phone text,
  p_address text,
  p_city text,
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
  line_total bigint;
begin
  if exists (
    select 1
    from jsonb_to_recordset(p_items) as item(
      id uuid,
      product_id uuid,
      product_name text,
      unit_price_kobo bigint,
      quantity integer,
      position integer
    )
    join public.products as product on product.id = item.product_id
    where product.price_kobo is distinct from item.unit_price_kobo
  ) then
    raise exception 'order price does not match the shop';
  end if;

  select coalesce(sum(item.unit_price_kobo * item.quantity), 0)
  into line_total
  from jsonb_to_recordset(p_items) as item(
    id uuid,
    product_id uuid,
    product_name text,
    unit_price_kobo bigint,
    quantity integer,
    position integer
  );

  if p_total_kobo is distinct from line_total then
    raise exception 'order total does not match the lines';
  end if;

  insert into public.orders (
    id, code, customer_name, phone, address, city, notes, status, total_kobo, created_at, updated_at
  ) values (
    p_id, p_code, p_customer_name, p_phone, p_address, p_city, p_notes, 'pending', p_total_kobo, stamp, stamp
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

revoke all on function public.create_shop_order_v2(uuid, text, text, text, text, text, text, bigint, jsonb) from public;
revoke all on function public.create_shop_order_v2(uuid, text, text, text, text, text, text, bigint, jsonb) from anon, authenticated;
grant execute on function public.create_shop_order_v2(uuid, text, text, text, text, text, text, bigint, jsonb) to service_role;

-- Sample drawings are SVG. New uploads are still checked as JPG, PNG, WEBP, or GIF.
-- Keep the size cap. Do not add extra types here.
update storage.buckets
set
  public = true,
  file_size_limit = 4194304,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
where id = 'product-photos';
