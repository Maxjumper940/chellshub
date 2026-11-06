-- ChellsHub online payments. Paste this whole file into the Supabase SQL editor and run it.
-- Safe to run again. Run it after 20261022120000_order_address.sql.
-- The app uses the service role key. Visitors do not get a database key.
--
-- Orders already in the shop stay "offline": payment was arranged with the shop.
-- A Flutterwave or Paystack checkout uses create_customer_order and starts as awaiting_payment.
-- It becomes paid only after the server verifies the reference, provider, currency, and amount.

alter table public.orders add column if not exists customer_email text not null default '';
alter table public.orders add column if not exists payment_status text not null default 'offline';
alter table public.orders add column if not exists payment_provider text not null default '';
alter table public.orders add column if not exists payment_reference text not null default '';
alter table public.orders add column if not exists paid_at timestamptz;
alter table public.orders add column if not exists receipt_sent_at timestamptz;

alter table public.orders drop constraint if exists orders_payment_status_known;
alter table public.orders
  add constraint orders_payment_status_known
  check (payment_status in ('offline', 'awaiting_payment', 'paid'));

alter table public.orders drop constraint if exists orders_payment_provider_known;
alter table public.orders
  add constraint orders_payment_provider_known
  check (payment_provider in ('', 'paystack', 'flutterwave'));

create unique index if not exists orders_payment_reference_idx
  on public.orders (payment_reference)
  where payment_reference <> '';

create index if not exists orders_customer_email_idx on public.orders (customer_email);

-- A customer checkout. Payment is confirmed later, after Flutterwave or Paystack says it succeeded.
create or replace function public.create_customer_order(
  p_id uuid,
  p_code text,
  p_customer_name text,
  p_phone text,
  p_address text,
  p_city text,
  p_notes text,
  p_customer_email text,
  p_payment_provider text,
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
  if p_customer_email <> lower(p_customer_email) or position('@' in p_customer_email) < 2 then
    raise exception 'customer email is not valid';
  end if;
  if p_payment_provider not in ('paystack', 'flutterwave') then
    raise exception 'payment provider is not valid';
  end if;

  insert into public.orders (
    id, code, customer_name, phone, address, city, notes, customer_email, status, payment_status,
    payment_provider, payment_reference, total_kobo, created_at, updated_at
  ) values (
    p_id, p_code, p_customer_name, p_phone, p_address, p_city, p_notes, p_customer_email, 'pending', 'awaiting_payment',
    p_payment_provider, p_code, p_total_kobo, stamp, stamp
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

revoke all on function public.create_customer_order(uuid, text, text, text, text, text, text, text, text, bigint, jsonb) from public;
revoke all on function public.create_customer_order(uuid, text, text, text, text, text, text, text, text, bigint, jsonb) from anon, authenticated;
grant execute on function public.create_customer_order(uuid, text, text, text, text, text, text, text, text, bigint, jsonb) to service_role;
