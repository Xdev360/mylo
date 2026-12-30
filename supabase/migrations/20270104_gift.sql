-- The founder's gift box: one for everyone already here, and one for each new
-- account once it has picked its username. "no" is the person's place in the
-- order people joined, so the first 100 can be told so. Kept in letters, where
-- opening it is saved once for all of a person's phones.
create or replace function public.give_gift(p_user uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare who record; pos int;
begin
  select p.id, p.badge, u.created_at into who from profiles p join auth.users u on u.id = p.id
   where p.id = p_user and p.username_set and p.disabled_at is null and p.banned_at is null;
  if who.id is null then return false; end if;
  select count(*) into pos from auth.users u where (u.created_at, u.id) <= (who.created_at, who.id);
  insert into letters (slug, user_id, role, no) values ('welcome-gift', p_user, case when who.badge = 'tester' then 'tester' else 'friend' end, pos)
    on conflict (slug, user_id) do nothing;
  return found;
end $$;
revoke all on function public.give_gift(uuid) from public, anon, authenticated;

create or replace function public.give_gift_new() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.username_set and new.username is not null then
    begin perform give_gift(new.id); exception when others then null; end;   -- never holds up a sign up
  end if;
  return null;
end $$;
revoke all on function public.give_gift_new() from public, anon, authenticated;
drop trigger if exists profiles_gift on public.profiles;
create trigger profiles_gift after insert or update of username_set on public.profiles
  for each row execute function public.give_gift_new();

-- Everyone already here: select count(*) filter (where give_gift(id)) from profiles;
