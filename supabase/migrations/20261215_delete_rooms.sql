-- Deleting a room takes its group chat with it. Private chats that were
-- started from the room stay, they just stop pointing at it.
create or replace function public.admin_delete_room(p_room_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare ids uuid[];
begin
  if not public.is_app_admin() then raise exception 'not authorized'; end if;
  select array_agg(id) into ids from rooms where id = p_room_id or (parent_room_id = p_room_id and kind = 'group');
  update rooms set parent_room_id = null where parent_room_id = p_room_id and not (id = any(ids));
  delete from messages where room_id = any(ids);
  delete from goals where room_id = any(ids);
  delete from categories where room_id = any(ids);
  delete from shared_notes where room_id = any(ids);
  delete from join_requests where room_id = any(ids);
  delete from room_members where room_id = any(ids);
  delete from rooms where id = any(ids) and id <> p_room_id;
  delete from rooms where id = p_room_id;
  return true;
end $$;

-- 15 Dec 2026, asked by the founder: only Testers stays.
do $$
declare r uuid;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', (select id from profiles where username = 'xbigx'), 'role', 'authenticated')::text, true);
  for r in select id from rooms where kind = 'space' and title in ('Locked In', 'The Abeski') loop
    perform public.admin_delete_room(r);
  end loop;
end $$;
select title, kind from public.rooms where kind = 'space';
