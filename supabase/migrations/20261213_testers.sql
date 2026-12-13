-- Everyone who joins before launch (28 Dec 2026, Lagos) is a Mylo tester.
create or replace function public.mark_tester() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.badge is null and now() < timestamptz '2026-12-29 00:00:00+01' then
    new.badge := 'tester';
  end if;
  return new;
end $$;
drop trigger if exists profiles_mark_tester on public.profiles;
create trigger profiles_mark_tester before insert on public.profiles
  for each row execute function public.mark_tester();
update public.profiles set badge = 'tester' where badge is null;
