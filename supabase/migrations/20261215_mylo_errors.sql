-- Why Mylo's model calls failed, written by the mylo function. Admins only.
create table if not exists public.mylo_errors (id bigserial primary key, at timestamptz not null default now(), what text, detail text);
alter table public.mylo_errors enable row level security;
drop policy if exists mylo_errors_admin on public.mylo_errors;
create policy mylo_errors_admin on public.mylo_errors for select using (public.is_app_admin());
