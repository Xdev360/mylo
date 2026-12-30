-- A real private chat from the founder for everyone: once to each person
-- already here, and to each new account the moment it has picked its username.
-- It is an ordinary message from his own account, so a reply lands in his chats.
create table if not exists public.founder_hellos (
  user_id uuid primary key references auth.users(id) on delete cascade,
  room_id uuid, sent_at timestamptz not null default now()
);
alter table public.founder_hellos enable row level security;
revoke all on public.founder_hellos from anon, authenticated;

create or replace function public.founder_hello(p_user uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare boss uuid; who record; dm uuid; first text; txt text;
begin
  select id into boss from profiles where username = 'xbigx';
  select id, username, display_name, badge into who from profiles where id = p_user and disabled_at is null and banned_at is null;
  if boss is null or who.id is null or who.id = boss or who.badge = 'founder' or is_blocked(boss, p_user) then return false; end if;
  insert into founder_hellos (user_id) values (p_user) on conflict do nothing;
  if not found then return false; end if;                       -- never twice

  -- The chat the two already have, else a new one.
  select r.id into dm from rooms r
   where r.kind = 'dm' and (select count(*) from room_members m where m.room_id = r.id) = 2
     and exists (select 1 from room_members m where m.room_id = r.id and m.user_id = boss)
     and exists (select 1 from room_members m where m.room_id = r.id and m.user_id = p_user)
   order by (r.parent_room_id is null) desc, r.created_at desc limit 1;
  if dm is null then
    loop
      begin
        insert into rooms (code, created_by, kind, title, parent_room_id) values (gen_room_code(), boss, 'dm', null, null) returning id into dm;
        exit;
      exception when unique_violation then null;
      end;
    end loop;
    insert into room_members (room_id, user_id, role) values (dm, boss, 'member'), (dm, p_user, 'member');
    insert into shared_notes (room_id, body) values (dm, '') on conflict do nothing;
  end if;

  first := initcap(split_part(coalesce(nullif(trim(who.display_name), ''), who.username, 'there'), ' ', 1));
  first := coalesce(nullif(regexp_replace(first, '[^[:alpha:]''-]', '', 'g'), ''), 'there');
  if who.badge = 'tester' then      -- testers know him already: only a thank you
    txt := 'Hi ' || first || ', thank you for testing the app with us. You helped build Mylo, and I really appreciate you.';
  else
    txt := 'Hi ' || first || ', I''m Oladele, the founder of Mylo. Thank you for joining us. I''m really happy you''re here.'
      || E'\n\n' || 'If anything is not working, or you have an idea, just text me here. I''ll reply within 3 hours.'
      || E'\n\n' || 'So tell me, what''s the one thing you want to get done this week?';
  end if;
  insert into messages (room_id, from_id, kind, body, payload) values (dm, boss, 'text', txt, '{}'::jsonb);
  update founder_hellos set room_id = dm where user_id = p_user;
  return true;
end $$;
revoke all on function public.founder_hello(uuid) from public, anon, authenticated;

create or replace function public.founder_hello_new() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.username_set and new.username is not null then
    begin perform founder_hello(new.id); exception when others then null; end;   -- never holds up a sign up
  end if;
  return null;
end $$;
revoke all on function public.founder_hello_new() from public, anon, authenticated;
drop trigger if exists profiles_founder_hello on public.profiles;
create trigger profiles_founder_hello after insert or update of username_set on public.profiles
  for each row execute function public.founder_hello_new();

-- Everyone already here (sent 30 Dec 2026, 21 people): select founder_hello(id) from profiles;
