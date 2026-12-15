-- Someone who joins a chat sees its messages from the moment they joined, as
-- in WhatsApp. The chat's shared theme (a chatpref row) still reaches them.
create or replace function public.can_read_message(p_room uuid, p_at timestamptz, p_kind text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from room_members rm
     where rm.room_id = p_room and rm.user_id = (select auth.uid())
       and (p_kind = 'chatpref' or rm.joined_at is null or p_at >= rm.joined_at - interval '2 minutes')
  );
$$;
grant execute on function public.can_read_message(uuid, timestamptz, text) to authenticated;
drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages for select
  using (public.can_read_message(room_id, created_at, payload->>'msg_kind'));
select 'ok' as done;
