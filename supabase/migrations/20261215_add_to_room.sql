-- An owner or admin adds someone straight into their room by username search.
-- The person joins the room and its group chat, any pending request is closed,
-- and they get a push. Never a blocked person either way.
create or replace function public.add_to_room(p_room uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); r public.rooms;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  perform public._rate_limit_check('add_to_room:' || uid::text, uid::text, 60, 900);
  select * into r from public.rooms where id = p_room;
  if r.id is null then raise exception 'room not found'; end if;
  if r.kind = 'group' and r.parent_room_id is not null then select * into r from public.rooms where id = r.parent_room_id; end if;
  if not exists (select 1 from public.room_members where room_id = r.id and user_id = uid and role in ('owner','admin') and archived_at is null)
    then raise exception 'only admins can add people'; end if;
  if p_user = uid then raise exception 'you are already in this room'; end if;
  if not exists (select 1 from public.profiles where id = p_user and disabled_at is null) then raise exception 'no one goes by that username'; end if;
  if public.is_blocked(uid, p_user) then raise exception 'you can not add this person'; end if;
  insert into public.room_members (room_id, user_id, role) values (r.id, p_user, 'member')
    on conflict (room_id, user_id) do update set archived_at = null;
  if r.kind = 'space' and r.group_room_id is not null then
    insert into public.room_members (room_id, user_id, role) values (r.group_room_id, p_user, 'member')
      on conflict (room_id, user_id) do update set archived_at = null;
  end if;
  update public.join_requests set status = 'approved', decided_at = now() where room_id = r.id and user_id = p_user and status = 'pending';
  perform public.push_send(array[p_user], coalesce(nullif(r.title, ''), 'A room'),
    public.display_name_of(uid) || ' added you to the room. Tap to say hi.', '/chats/' || coalesce(r.group_room_id, r.id)::text, 'room-added-' || r.id::text);
end $$;
revoke all on function public.add_to_room(uuid, uuid) from public, anon;
grant execute on function public.add_to_room(uuid, uuid) to authenticated;
notify pgrst, 'reload schema';
