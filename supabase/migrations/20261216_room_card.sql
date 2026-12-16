-- The room invite card: what a room link shows on WhatsApp, iMessage and in
-- Mylo chats. Only for someone holding the room's code (the invite itself).
create or replace function public.room_card_by_code(p_code text)
returns table (title text, avatar_url text, category text, member_count int, faces jsonb, discoverable boolean)
language sql security definer set search_path = public stable as $$
  select r.title, r.avatar_url, r.category,
    (select count(*)::int from room_members m where m.room_id = r.id and m.archived_at is null),
    coalesce((select jsonb_agg(jsonb_build_object('name', coalesce(nullif(p.display_name, ''), p.username), 'photo', p.avatar_url))
       from (select p2.* from room_members m join profiles p2 on p2.id = m.user_id
             where m.room_id = r.id and m.archived_at is null order by m.joined_at limit 5) p), '[]'::jsonb),
    r.discoverable
  from rooms r
  where upper(trim(r.code)) = upper(trim(coalesce(p_code, '')))
    and length(trim(coalesce(p_code, ''))) between 4 and 12
    and r.parent_room_id is null and r.group_room_id is null
  limit 1;
$$;
revoke all on function public.room_card_by_code(text) from public;
grant execute on function public.room_card_by_code(text) to anon, authenticated;
select 'ok' as done;
