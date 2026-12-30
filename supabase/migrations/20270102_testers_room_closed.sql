-- Testing ended at launch. New sign-ups no longer join the Testers room, and
-- nobody but the founders can be added to it or its chats,
-- whichever way they come (sign-up, invite link, code or an admin adding them).
drop trigger if exists profiles_join_testers on public.profiles;
drop function if exists public.join_testers();

create or replace function public.testers_only() returns trigger
language plpgsql security definer set search_path = public as $$
declare sp uuid := public.testers_room();
begin
  if sp is not null
     and (new.room_id = sp or exists (select 1 from rooms r where r.id = new.room_id and r.parent_room_id = sp))
     and not exists (select 1 from profiles p where p.id = new.user_id and p.badge = 'founder') then
    raise exception 'The Testers room is closed. Testing is over.';
  end if;
  return new;
end $$;
revoke all on function public.testers_only() from public, anon, authenticated;
drop trigger if exists room_members_testers_only on public.room_members;
create trigger room_members_testers_only before insert on public.room_members for each row execute function public.testers_only();
