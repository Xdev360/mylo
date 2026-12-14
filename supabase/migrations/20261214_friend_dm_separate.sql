-- A friend chat (no room) is always its own chat, never the private chat
-- that lives under a room of two.
do $do$
declare d text;
begin
  select pg_get_functiondef('public.open_dm(uuid,uuid)'::regprocedure) into d;
  d := replace(d, 'and (space_id is null or r0.parent_room_id = space_id or r0.parent_room_id is null)',
    'and ((space_id is null and r0.parent_room_id is null) or (space_id is not null and (r0.parent_room_id = space_id or r0.parent_room_id is null)))');
  execute d;
end $do$;
select pg_get_functiondef('public.open_dm(uuid,uuid)'::regprocedure) like '%space_id is null and r0.parent_room_id is null%' as patched;
