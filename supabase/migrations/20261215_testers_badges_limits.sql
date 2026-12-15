-- 1. Badges: the founders (xbigx, abeo) keep the orange founder seal; everyone
--    else with a username is a tester (green). New usernames get it too.
update public.profiles set badge = 'founder' where username in ('xbigx', 'abeo');
update public.profiles set badge = 'tester'
 where username is not null and username not in ('xbigx', 'abeo') and badge is distinct from 'founder';

create or replace function public.badge_new_tester() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.username is not null and new.badge is null then new.badge := 'tester'; end if;
  return new;
end $$;
drop trigger if exists profiles_badge_tester on public.profiles;
create trigger profiles_badge_tester before insert or update of username on public.profiles
  for each row execute function public.badge_new_tester();

-- 2. Room keys are 6 characters from now on. Testers gets a short one now.
create or replace function public.gen_room_code() returns text
language plpgsql as $$
declare alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; new_code text := ''; i int;
begin
  for i in 1..6 loop
    new_code := new_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return new_code;
end $$;
do $$
declare c text;
begin
  loop
    c := public.gen_room_code();
    begin
      update public.rooms set code = c where id = public.testers_room();
      exit;
    exception when unique_violation then null;
    end;
  end loop;
end $$;

-- 3. Bugs and feature ideas share the bug desk.
alter table public.mylo_bugs add column if not exists kind text not null default 'bug';
alter table public.mylo_bugs drop constraint if exists mylo_bugs_kind;
alter table public.mylo_bugs add constraint mylo_bugs_kind check (kind in ('bug', 'feature'));
-- Everyone in the room can see what was logged there (the Bugs and Ideas tabs).
drop policy if exists mylo_bugs_room on public.mylo_bugs;
create policy mylo_bugs_room on public.mylo_bugs for select
  using (exists (select 1 from public.room_members m where m.room_id = mylo_bugs.chat_id and m.user_id = auth.uid() and m.archived_at is null));
create or replace view public.mylo_bugs_board with (security_invoker = true) as
  select b.id, b.created_at, b.kind, b.title, b.status, b.chat_id, b.reporter,
         coalesce(p.display_name, p.username) as reporter_name, p.username as reporter_username
    from public.mylo_bugs b left join public.profiles p on p.id = b.reporter;
grant select on public.mylo_bugs_board to authenticated;

-- 4. Mylo's daily allowance per person, so nobody can run up the AI bill.
create table if not exists public.mylo_usage (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  kind text not null,
  n int not null default 0,
  primary key (user_id, day, kind)
);
alter table public.mylo_usage enable row level security;
create or replace function public.mylo_take(p_user uuid, p_kind text, p_cap int) returns boolean
language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Africa/Lagos')::date; got int;
begin
  insert into mylo_usage (user_id, day, kind, n) values (p_user, d, p_kind, 1)
  on conflict (user_id, day, kind) do update set n = mylo_usage.n + 1 where mylo_usage.n < p_cap
  returning n into got;
  return got is not null;
end $$;
revoke all on function public.mylo_take(uuid, text, int) from public, anon, authenticated;
grant execute on function public.mylo_take(uuid, text, int) to service_role;

-- 5. Mylo welcomes everyone who joins a room's chat, and says what the room is for.
create or replace function public.mylo_welcome() returns trigger
language plpgsql security definer set search_path = public as $$
declare g record; sp record; who text; msg text;
begin
  if new.role = 'owner' then return new; end if;
  select id, kind, parent_room_id, created_by into g from rooms where id = new.room_id;
  if g.kind is distinct from 'group' then return new; end if;
  select id, title, blurb, created_by into sp from rooms where id = g.parent_room_id;
  select split_part(coalesce(display_name, username, 'friend'), ' ', 1) into who from profiles where id = new.user_id;
  if sp.title = 'Testers' then
    msg := 'Welcome ' || who || '! You''re a Mylo tester now, so you get the green badge and first go at everything. '
        || 'Found something broken? Start your message with #bug and tell me what happened and on which screen. '
        || 'Got an idea? Start it with #feature. And if you just want me, say @mylo.';
  else
    msg := 'Welcome ' || who || '! This is ' || coalesce(sp.title, 'the room')
        || case when coalesce(sp.blurb, '') <> '' then ': ' || sp.blurb else '.' end
        || ' Say hi, share a goal or start a game. Need me? Just say @mylo.';
  end if;
  insert into messages (room_id, from_id, kind, body, payload)
    values (g.id, coalesce(sp.created_by, g.created_by), 'text', msg, '{"as":"mylo"}'::jsonb);
  return new;
end $$;
drop trigger if exists room_members_mylo_welcome on public.room_members;
create trigger room_members_mylo_welcome after insert on public.room_members
  for each row execute function public.mylo_welcome();

-- 6. Today in Testers: how it works, from Mylo.
insert into public.messages (room_id, from_id, kind, body, payload)
select g.id, s.created_by, 'text',
  'How this room works: start a message with #bug to report something broken (say what happened and on which screen), '
  || 'or #feature to suggest something. I check each one, log it for the team, and reply here when a bug is fixed. '
  || 'Anything else, just say @mylo.',
  '{"as":"mylo"}'::jsonb
  from public.rooms s join public.rooms g on g.parent_room_id = s.id and g.kind = 'group'
 where s.id = public.testers_room();

-- 7. The board is read per room (space), not per chat.
create or replace view public.mylo_bugs_board with (security_invoker = true) as
  select b.id, b.created_at, b.kind, b.title, b.status, b.chat_id, b.reporter,
         coalesce(p.display_name, p.username) as reporter_name, p.username as reporter_username,
         coalesce(g.parent_room_id, g.id) as space_id
    from public.mylo_bugs b left join public.profiles p on p.id = b.reporter left join public.rooms g on g.id = b.chat_id;
grant select on public.mylo_bugs_board to authenticated;

-- 8. The CRM's bug desk: admins read and change every logged bug and idea.
drop policy if exists mylo_bugs_admin on public.mylo_bugs;
create policy mylo_bugs_admin on public.mylo_bugs for all using (public.is_app_admin()) with check (public.is_app_admin());
grant update on public.mylo_bugs to authenticated;
-- Profiles with a Mylo look and no photo use their Mylo as their picture.
update public.profiles set avatar_url = 'mylo' where avatar_url is null and look is not null;

-- 9. Setting a Mylo look with no photo makes the Mylo your picture.
create or replace function public.mylo_default_picture() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.look is not null and new.avatar_url is null then new.avatar_url := 'mylo'; end if;
  return new;
end $$;
drop trigger if exists profiles_mylo_picture on public.profiles;
create trigger profiles_mylo_picture before insert or update of look on public.profiles for each row execute function public.mylo_default_picture();
