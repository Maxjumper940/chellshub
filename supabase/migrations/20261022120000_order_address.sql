-- Save the customer's delivery address on each order.
-- Safe to run again. Run this in the Supabase SQL editor before using this version.
-- Until it runs, the website still saves orders and puts the address in the delivery notes.

alter table public.orders add column if not exists address text not null default '';
alter table public.orders add column if not exists city text not null default '';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_address_length'
      and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_address_length
      check (char_length(address) <= 200 and char_length(city) <= 80);
  end if;
end $$;

-- Same as create_shop_order, with the address. Only the service role may call this.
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
begin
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
