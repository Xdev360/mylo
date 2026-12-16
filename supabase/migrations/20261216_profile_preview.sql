-- Profile preview: the mini profile people see when a profile link is shared
-- (share screen, a link sent in a chat, and the picture other apps show).
-- `card` is a small snapshot the owner's app keeps up to date: streak (only
-- when they show it), level and XP. Bio and proof photos follow the same
-- visibility rule as the full profile; the snapshot, name, photo, look and
-- cover show to anyone with the link, as the profile header already does.
alter table public.profiles add column if not exists card jsonb;
grant update (card) on public.profiles to authenticated;

create or replace function public.profile_preview(p_username text)
returns table(id uuid, username text, display_name text, avatar_url text, badge text, look jsonb, bio text,
              visible boolean, friend text, cover jsonb, card jsonb, verified boolean, proofs jsonb)
language sql stable security definer set search_path to 'public' as $$
  with t as (
    select * from profiles
     where lower(username) = lower(trim(leading '@' from p_username))
       and disabled_at is null and banned_at is null
     limit 1),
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
         case when v.seen then v.cover end,
         case when v.seen then v.card end,
         coalesce((to_jsonb(v) ->> 'is_verified')::boolean, false),
         case when v.ok then (
           select coalesce(jsonb_agg(jsonb_build_object('title', p.title, 'photo', p.photo_url, 'day', p.day) order by p.created_at desc), '[]'::jsonb)
             from (select * from proofs where user_id = v.id order by created_at desc limit 3) p
         ) else '[]'::jsonb end
    from v;
$$;
revoke all on function public.profile_preview(text) from public;
grant execute on function public.profile_preview(text) to anon, authenticated;
select 'ok' as done;
