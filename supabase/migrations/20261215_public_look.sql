-- Your Mylo and your cover are part of your face in the app, like a profile
-- picture: anyone who isn't blocked sees them. Bio and the rest still follow
-- "who can see my profile".
create or replace function public.public_profile(p_username text)
returns table(id uuid, username text, display_name text, avatar_url text, badge text, look jsonb, bio text, visible boolean, friend text, cover jsonb)
language sql stable security definer set search_path to 'public' as $$
  with t as (select * from profiles where lower(username) = lower(trim(leading '@' from p_username)) limit 1),
  v as (
    select t.*,
      coalesce(t.id = auth.uid() or (not public.is_blocked(auth.uid(), t.id) and (
        t.visibility = 'anyone'
        or (t.visibility = 'friends' and (public.are_friends(auth.uid(), t.id) or public.share_room(auth.uid(), t.id)))
        or (t.visibility = 'rooms' and public.share_room(auth.uid(), t.id)))), false) as ok,
      coalesce(t.id = auth.uid() or not public.is_blocked(auth.uid(), t.id), true) as seen
    from t
  )
  select v.id, v.username, v.display_name, v.avatar_url, v.badge,
         case when v.seen then v.look end,
         case when v.ok then v.bio end,
         v.ok,
         (select case when f.status = 'accepted' then 'friends' when f.requested_by = auth.uid() then 'sent' else 'incoming' end
            from friendships f where f.a = least(auth.uid(), v.id) and f.b = greatest(auth.uid(), v.id)),
         case when v.seen then v.cover end
    from v;
$$;
