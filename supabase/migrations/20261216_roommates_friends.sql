-- One time, at the owner's ask: everyone who shares a room today becomes
-- friends (accepted). Blocked pairs, closed and banned accounts are left out.
-- Later joins do not add friends automatically; Vibe already shows posts
-- from anyone you share a room with (can_see), and tells them when you post.
insert into public.friendships (a, b, requested_by, status, accepted_at)
select distinct least(m1.user_id, m2.user_id), greatest(m1.user_id, m2.user_id), least(m1.user_id, m2.user_id), 'accepted', now()
  from public.room_members m1
  join public.room_members m2 on m2.room_id = m1.room_id and m2.user_id <> m1.user_id
  join public.profiles p1 on p1.id = m1.user_id and p1.disabled_at is null and p1.banned_at is null
  join public.profiles p2 on p2.id = m2.user_id and p2.disabled_at is null and p2.banned_at is null
 where m1.archived_at is null and m2.archived_at is null
   and not public.is_blocked(m1.user_id, m2.user_id)
on conflict (a, b) do update set status = 'accepted', accepted_at = coalesce(public.friendships.accepted_at, now());

-- The Vibe post notification says who posted by name again.
create or replace function public.push_on_vibe_post() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_who uuid[]; v_name text;
begin
  select coalesce(nullif(trim(display_name), ''), username, 'Someone') into v_name from profiles where id = new.author;
  select array_agg(p.id) into v_who from (
    select id from profiles where id <> new.author and can_see(id, new.author) limit 300
  ) p;
  if v_who is null then return new; end if;
  begin
    perform push_send(v_who, v_name || ' posted on Vibe',
      case new.kind when 'photo' then coalesce(nullif(left(new.text, 120), ''), 'New photo') else left(coalesce(new.text, ''), 140) end,
      '/feed/' || new.id, 'vibe-' || new.author);
  exception when others then null;
  end;
  return new;
end $$;
select (select count(*) from public.friendships where status = 'accepted') as friendships;
