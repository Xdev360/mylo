-- Launch: stop turning every new account into a tester.
-- badge_new_tester (15 Dec) had no end date, so anyone who signed up after
-- launch would still have been handed the tester badge, and with it every
-- screen that is not out yet. People who already have a badge keep it.
create or replace function public.badge_new_tester() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.username is not null and new.badge is null
     and now() < timestamptz '2026-12-28 12:15:00+01' then
    new.badge := 'tester';
  end if;
  return new;
end $$;
