-- Delete account, as the app already offers it: the request is kept for 30
-- days, signing back in cancels it, and after that the account goes for good.
create table if not exists public.account_deletions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reason text,
  requested_at timestamptz not null default now()
);
alter table public.account_deletions enable row level security;
-- No policies: only the functions below, and the service role, touch it.

create or replace function public.request_account_deletion(reason text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into account_deletions (user_id, reason) values (auth.uid(), left(reason, 200))
  on conflict (user_id) do update set reason = excluded.reason, requested_at = now();
end $$;

create or replace function public.cancel_account_deletion() returns void
language sql security definer set search_path = public as $$
  delete from account_deletions where user_id = auth.uid();
$$;

revoke all on function public.request_account_deletion(text) from public, anon;
revoke all on function public.cancel_account_deletion() from public, anon;
grant execute on function public.request_account_deletion(text) to authenticated;
grant execute on function public.cancel_account_deletion() to authenticated;

-- The accounts whose 30 days are up. Deleting them is left to a person for
-- now: check the list, then delete each one in Authentication > Users.
create or replace view public.account_deletions_due with (security_invoker = true) as
  select user_id, requested_at from public.account_deletions where requested_at < now() - interval '30 days';
revoke all on public.account_deletions_due from anon, authenticated;
