-- A private chat with a friend, outside any room. open_dm without a room
-- now needs the two people to be friends and not blocked.
do $do$
declare d text;
begin
  select pg_get_functiondef('public.open_dm(uuid,uuid)'::regprocedure) into d;
  if d not like '%not friends%' then
    d := replace(d, 'if space_id is not null then',
      'if space_id is null and (not public.are_friends(uid, p_other_id) or public.is_blocked(uid, p_other_id)) then raise exception ''not friends''; end if;
  if space_id is not null then');
    execute d;
  end if;
end $do$;
select pg_get_functiondef('public.open_dm(uuid,uuid)'::regprocedure) like '%not friends%' as patched;
