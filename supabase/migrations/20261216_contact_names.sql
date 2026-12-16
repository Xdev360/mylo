-- Names you save people as (only you see them), like phone contacts.
create table if not exists public.contact_names (
  owner uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  target uuid not null references public.profiles(id) on delete cascade,
  name text not null check (length(name) between 1 and 40),
  updated_at timestamptz not null default now(),
  primary key (owner, target)
);
alter table public.contact_names enable row level security;
drop policy if exists contact_names_own on public.contact_names;
create policy contact_names_own on public.contact_names for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
grant select, insert, update, delete on public.contact_names to authenticated;
select 'ok' as done;
