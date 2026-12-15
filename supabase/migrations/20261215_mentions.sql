-- Tag someone with @username in a room's chat and they get a notification
-- that they were called in that room.
create or replace function public.notify_mentions() returns trigger
language plpgsql security definer set search_path = public as $$
declare who uuid[]; sp uuid; title text; sender text;
begin
  if new.kind <> 'text' or new.body is null or position('@' in new.body) = 0 or coalesce(new.payload->>'msg_kind', '') <> '' then return new; end if;
  select array_agg(distinct p.id) into who
    from regexp_matches(lower(new.body), '@([a-z0-9_.]+)', 'g') as m(h)
    join profiles p on lower(p.username) = rtrim(m.h[1], '.')
    join room_members rm on rm.room_id = new.room_id and rm.user_id = p.id and rm.archived_at is null
   where p.id <> new.from_id;
  if who is null then return new; end if;
  select coalesce(r.parent_room_id, r.id) into sp from rooms r where r.id = new.room_id;
  select title into title from rooms where id = sp;
  select case when new.payload->>'as' = 'mylo' then 'Mylo' else coalesce(display_name, username, 'Someone') end into sender from profiles where id = new.from_id;
  perform push_send(who, sender || ' tagged you in ' || coalesce(title, 'a chat'), left(new.body, 140), '/chats/' || sp, 'tag-' || new.id);
  return new;
end $$;
drop trigger if exists messages_notify_mentions on public.messages;
create trigger messages_notify_mentions after insert on public.messages for each row execute function public.notify_mentions();
select 'ok' as done;
