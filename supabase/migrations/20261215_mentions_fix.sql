-- Tagging failed with "column reference title is ambiguous": the variable and
-- the rooms column shared a name, so every message with an @ errored. Names
-- now differ, and membership is checked on the room or its parent space.
create or replace function public.notify_mentions() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_who uuid[]; v_sp uuid; v_title text; v_sender text;
begin
  if new.kind <> 'text' or new.body is null or position('@' in new.body) = 0 or coalesce(new.payload->>'msg_kind', '') <> '' then return new; end if;
  select coalesce(r.parent_room_id, r.id) into v_sp from rooms r where r.id = new.room_id;
  select array_agg(distinct p.id) into v_who
    from regexp_matches(lower(new.body), '@([a-z0-9_.]+)', 'g') as m(h)
    join profiles p on lower(p.username) = rtrim(m.h[1], '.')
   where p.id <> new.from_id
     and exists (select 1 from room_members rm where rm.user_id = p.id and rm.room_id in (new.room_id, v_sp) and rm.archived_at is null);
  if v_who is null then return new; end if;
  select r.title into v_title from rooms r where r.id = v_sp;
  select case when new.payload->>'as' = 'mylo' then 'Mylo' else coalesce(pr.display_name, pr.username, 'Someone') end into v_sender from profiles pr where pr.id = new.from_id;
  begin
    perform push_send(v_who, v_sender || ' tagged you in ' || coalesce(v_title, 'a chat'), left(new.body, 140), '/chats/' || v_sp, 'tag-' || new.id);
  exception when others then null; -- a failed push never blocks the message
  end;
  return new;
end $$;
select 'ok' as done;
