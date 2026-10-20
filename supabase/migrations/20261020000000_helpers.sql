-- ChellsHub helpers. Paste this whole file into the Supabase SQL editor and run it.
-- It is safe to run again. The app talks to this table with the service role key.
-- Visitors do not get a database key.
--
-- A helper may open the sections named in helpers_sections_known.
-- Those names match src/lib/sections.ts. To add a section later, add it there
-- and replace this check so the new name is allowed.

create table if not exists public.helpers (
  id uuid primary key,
  email text not null,
  name text not null default '',
  sections text[] not null default '{}',
  paused boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists helpers_email_key on public.helpers (email);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'helpers_email_shape'
      and conrelid = 'public.helpers'::regclass
  ) then
    alter table public.helpers
      add constraint helpers_email_shape
      check (
        email = lower(email)
        and char_length(email) between 3 and 254
        and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'helpers_name_length'
      and conrelid = 'public.helpers'::regclass
  ) then
    alter table public.helpers
      add constraint helpers_name_length
      check (char_length(name) <= 80);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'helpers_sections_known'
      and conrelid = 'public.helpers'::regclass
  ) then
    alter table public.helpers
      add constraint helpers_sections_known
      check (sections <@ array['products', 'orders']::text[]);
  end if;
end $$;

alter table public.helpers enable row level security;

revoke all on table public.helpers from anon, authenticated;

grant all on table public.helpers to service_role;
