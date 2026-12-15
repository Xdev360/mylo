-- Mylo's room messages get room to breathe: short paragraphs, blank lines between.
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
    msg := 'Welcome ' || who || '! You''re a Mylo tester now, so you get the green badge and first go at everything.'
        || E'\n\n' || 'Found something broken? Start your message with #bug, then tell me what happened and on which screen.'
        || E'\n\n' || 'Got an idea? Start it with #feature.'
        || E'\n\n' || 'And if you just want me, say @mylo.';
  else
    msg := 'Welcome ' || who || '! This is ' || coalesce(sp.title, 'the room')
        || case when coalesce(sp.blurb, '') <> '' then ': ' || sp.blurb else '.' end
        || E'\n\n' || 'Say hi, share a goal or start a game.'
        || E'\n\n' || 'Need me? Just say @mylo.';
  end if;
  insert into messages (room_id, from_id, kind, body, payload)
    values (g.id, coalesce(sp.created_by, g.created_by), 'text', msg, '{"as":"mylo"}'::jsonb);
  return new;
end $$;

-- The messages Mylo already posted in Testers, spaced out the same way.
update public.messages set body =
  'Welcome to the Testers group! You''re one of the first people using Mylo, so you get to break things before anyone else.'
  || E'\n\n' || 'Found a bug, something odd, or an idea? Drop it here, with a screenshot if you can.'
  || E'\n\n' || 'Every message gets read.'
 where payload->>'as' = 'mylo' and body like 'Welcome to the Testers group!%';
update public.messages set body =
  'How this room works:'
  || E'\n\n' || '#bug  Start a message with it to report something broken. Say what happened and on which screen.'
  || E'\n\n' || '#feature  Start a message with it to suggest something.'
  || E'\n\n' || 'I check each one, log it for the team, and reply here when a bug is fixed. Anything else, just say @mylo.'
 where payload->>'as' = 'mylo' and body like 'How this room works:%';

-- Everyone in Testers just got a badge: Mylo says so.
insert into public.messages (room_id, from_id, kind, body, payload)
select g.id, s.created_by, 'text',
  'Big news, everyone!'
  || E'\n\n' || 'You all have a badge now. Look next to your name: that green seal means you''re an official Mylo tester.'
  || E'\n\n' || 'Our founders wear the orange one.'
  || E'\n\n' || 'Thank you for testing with us. Every bug you find makes Mylo better for everyone who comes after you.',
  '{"as":"mylo"}'::jsonb
  from public.rooms s join public.rooms g on g.parent_room_id = s.id and g.kind = 'group'
 where s.id = public.testers_room();
select left(body, 60) as body from public.messages where payload->>'as' = 'mylo' order by created_at desc limit 4;
