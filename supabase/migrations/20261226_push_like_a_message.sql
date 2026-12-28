-- Notifications read like any phone message: the person's name on top (with the
-- room after it in a group), then only what they said.
-- Group games push only the player whose turn it is (and call the room in
-- when a lobby opens), instead of the host on every move.
create or replace function public.push_on_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare r rooms%rowtype; space rooms%rowtype; who uuid[]; url text; title text; body text; me text;
begin
  if new.payload ? 'msg_kind' then return new; end if;            -- reads, deletes, settings
  select * into r from rooms where id = new.room_id;
  if not found then return new; end if;
  if r.parent_room_id is not null then select * into space from rooms where id = r.parent_room_id; end if;
  me := display_name_of(new.from_id);

  if new.kind = 'game' and coalesce(new.payload->'state'->>'party', '') = 'true' then
    -- Group games: a new lobby calls the room in; after that only whoever's turn it is.
    if coalesce(new.payload->'state'->>'started', 'false') = 'false' and jsonb_array_length(coalesce(new.payload->'state'->'seats', '[]')) = 1 then
      select array_agg(distinct m.user_id) into who from room_members m
       where m.archived_at is null and m.user_id <> new.from_id
         and (m.room_id = new.room_id or (r.kind = 'group' and m.room_id = r.parent_room_id));
      title := coalesce(space.title, r.title, 'Mylo'); body := me || ' started ' || case new.payload->>'game' when 'rush' then 'Mylo Cards' else 'rock, paper, scissors' end || '. Tap to join';
    elsif nullif(new.payload->'state'->>'turn', '') is not null and (new.payload->'state'->>'turn')::uuid <> new.from_id then
      who := array[(new.payload->'state'->>'turn')::uuid];
      title := coalesce(space.title, r.title, 'Mylo'); body := 'Your turn in ' || case new.payload->>'game' when 'rush' then 'Mylo Cards' else 'the game' end;
    else
      return new;
    end if;
  elsif new.kind = 'game' then
    -- Only the other player, and only when it is now their move or the game is new.
    who := array_remove(array[nullif(new.payload->>'host_id','')::uuid, nullif(new.payload->>'guest_id','')::uuid], new.from_id);
    title := me; body := case when new.payload ? 'over' then 'The game is over. See who won.' else 'Your move in ' || case new.payload->>'game' when 'rush' then 'Mylo Cards' else coalesce(new.payload->>'game', 'the game') end end;
  else
    select array_agg(distinct m.user_id) into who from room_members m
     where m.archived_at is null and m.user_id <> new.from_id
       and (m.room_id = new.room_id or (r.kind = 'group' and m.room_id = r.parent_room_id));
    -- Not to anyone who muted this chat.
    select array_agg(u) into who from unnest(who) u
     where coalesce((select x.payload->>'value' from messages x
                      where x.from_id = u and x.payload->>'msg_kind' = 'chatpref' and x.payload->>'key' = 'mute'
                        and x.payload->>'chat' in (new.room_id::text, coalesce(r.parent_room_id::text, ''))
                      order by x.created_at desc limit 1), '') <> '1';
    title := case when r.kind = 'dm' then me else me || ' in ' || coalesce(space.title, r.title, 'Mylo') end;
    body := case new.kind
      when 'sticker' then 'sent a sticker' when 'cheer' then 'cheered' when 'poll' then 'started a poll: ' || coalesce(new.body, '')
      else coalesce(nullif(new.body, ''), 'sent something') end;
  end if;
  url := '/chats/' || coalesce(case when r.kind = 'group' then r.parent_room_id end, r.id)::text;
  perform push_send(who, title, body, url, 'room-' || coalesce(case when r.kind = 'group' then r.parent_room_id end, r.id)::text);
  return new;
exception when others then return new;   -- a notification never blocks a message
end $$;
drop trigger if exists push_on_message on public.messages;
drop trigger if exists push_on_message on public.messages;
create trigger push_on_message after insert on public.messages for each row execute function public.push_on_message();
select 'ok' as done;
