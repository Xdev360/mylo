-- Push notifications that reach a phone when Mylo is closed (13 Dec 2026).
--
-- Keys: the VAPID key pair is made by the push edge function the first time
-- it runs and kept in push_config, which no app user can read (RLS on, no
-- policies). The hook secret that lets the database call the function is made
-- here, in the database. Nobody types or copies either one.

create table if not exists public.push_config (
  id int primary key default 1 check (id = 1),
  vapid_public text,
  vapid_private jsonb,
  hook_secret text not null default encode(extensions.gen_random_bytes(32), 'hex'),
  created_at timestamptz not null default now()
);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;
insert into public.push_config (id) values (1) on conflict do nothing;

create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  tz text not null default 'Africa/Lagos',
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists push_subs_own on public.push_subscriptions;
create policy push_subs_own on public.push_subscriptions for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.push_subscriptions to authenticated;

create or replace function public.push_public_key() returns text
language sql stable security definer set search_path = public as $$ select vapid_public from push_config where id = 1 $$;
grant execute on function public.push_public_key() to anon, authenticated;

-- Hands a notification to the edge function, which sends it to every phone of those people.
create or replace function public.push_send(p_users uuid[], p_title text, p_body text, p_url text, p_tag text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  if p_users is null or cardinality(p_users) = 0 then return; end if;
  if not exists (select 1 from push_subscriptions where user_id = any(p_users)) then return; end if;
  select hook_secret into s from push_config where id = 1;
  perform net.http_post(
    url := 'https://bjenyxrxbfgphnbncnwv.supabase.co/functions/v1/push',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object('action', 'send', 'secret', s, 'users', to_jsonb(p_users), 'title', p_title, 'body', left(coalesce(p_body, ''), 180), 'url', p_url, 'tag', p_tag)
  );
end $$;
revoke all on function public.push_send(uuid[], text, text, text, text) from public, anon, authenticated;

create or replace function public.display_name_of(p uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(trim(display_name), ''), username, 'Someone') from profiles where id = p
$$;

--  A new chat message 
create or replace function public.push_on_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare r rooms%rowtype; space rooms%rowtype; who uuid[]; url text; title text; body text; me text;
begin
  if new.payload ? 'msg_kind' then return new; end if;            -- reads, deletes, settings
  select * into r from rooms where id = new.room_id;
  if not found then return new; end if;
  if r.parent_room_id is not null then select * into space from rooms where id = r.parent_room_id; end if;
  me := display_name_of(new.from_id);

  if new.kind = 'game' then
    -- Only the other player, and only when it is now their move or the game is new.
    who := array_remove(array[nullif(new.payload->>'host_id','')::uuid, nullif(new.payload->>'guest_id','')::uuid], new.from_id);
    title := me; body := case when new.payload ? 'over' then 'The game is over. See who won.' else 'Your move in ' || coalesce(new.payload->>'game', 'the game') end;
  else
    select array_agg(distinct m.user_id) into who from room_members m
     where m.archived_at is null and m.user_id <> new.from_id
       and (m.room_id = new.room_id or (r.kind = 'group' and m.room_id = r.parent_room_id));
    -- Not to anyone who muted this chat.
    select array_agg(u) into who from unnest(who) u
     where coalesce((select x.payload->>'value' from messages x
                      where x.from_id = u and x.payload->>'msg_kind' = 'chatpref' and x.payload->>'key' = 'mute'
                        and x.payload->>'chat' in (new.room_id::text, coalesce(r.parent_room_id::text, ''))
                      order by x.created_at desc limit 1), '') <> '1';
    title := case when r.kind = 'dm' then me else coalesce(space.title, r.title, 'Mylo') end;
    body := case new.kind
      when 'sticker' then 'sent a sticker' when 'cheer' then 'cheered' when 'poll' then 'started a poll: ' || coalesce(new.body, '')
      else coalesce(nullif(new.body, ''), 'sent something') end;
    if r.kind <> 'dm' then body := me || ': ' || body; end if;
  end if;
  url := '/chats/' || coalesce(case when r.kind = 'group' then r.parent_room_id end, r.id)::text;
  perform push_send(who, title, body, url, 'room-' || coalesce(case when r.kind = 'group' then r.parent_room_id end, r.id)::text);
  return new;
exception when others then return new;   -- a notification never blocks a message
end $$;
drop trigger if exists push_on_message on public.messages;
create trigger push_on_message after insert on public.messages for each row execute function public.push_on_message();

--  Friends 
create or replace function public.push_on_friend() returns trigger
language plpgsql security definer set search_path = public as $$
declare other uuid;
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    other := case when new.requested_by = new.a then new.b else new.a end;
    perform push_send(array[other], display_name_of(new.requested_by), 'wants to be your friend on Mylo', '/friends', 'friend-' || new.requested_by);
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'accepted' then
    other := case when new.requested_by = new.a then new.b else new.a end;
    perform push_send(array[new.requested_by], display_name_of(other), 'accepted your friend request', '/friends', 'friend-' || other);
  end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists push_on_friend on public.friendships;
create trigger push_on_friend after insert or update on public.friendships for each row execute function public.push_on_friend();

--  Vibe: a like or a comment on your post, a like on your story 
create or replace function public.push_on_vibe() returns trigger
language plpgsql security definer set search_path = public as $$
declare author uuid; who uuid; what text; url text; tag text;
begin
  if tg_table_name = 'vibe_reactions' then
    select p.author into author from vibe_posts p where p.id = new.post_id; who := new.user_id; what := 'liked your post'; url := '/feed/' || new.post_id; tag := 'vibe-' || new.post_id;
  elsif tg_table_name = 'vibe_comments' then
    select p.author into author from vibe_posts p where p.id = new.post_id; who := new.author; what := 'commented: ' || left(new.text, 120); url := '/feed/' || new.post_id; tag := 'vibe-' || new.post_id;
  elsif tg_table_name = 'story_views' then
    if not new.liked or (tg_op = 'UPDATE' and old.liked) then return new; end if;
    select s.author into author from stories s where s.id = new.story_id; who := new.user_id; what := 'liked your story'; url := '/feed'; tag := 'story-' || new.story_id;
  end if;
  if author is null or author = who then return new; end if;
  perform push_send(array[author], display_name_of(who), what, url, tag);
  return new;
exception when others then return new;
end $$;
drop trigger if exists push_on_reaction on public.vibe_reactions;
create trigger push_on_reaction after insert on public.vibe_reactions for each row execute function public.push_on_vibe();
drop trigger if exists push_on_comment on public.vibe_comments;
create trigger push_on_comment after insert on public.vibe_comments for each row execute function public.push_on_vibe();
drop trigger if exists push_on_story_like on public.story_views;
create trigger push_on_story_like after insert or update on public.story_views for each row execute function public.push_on_vibe();

--  Reminders: a task or routine whose time has come, every minute 
create or replace function public.push_due() returns void
language plpgsql security definer set search_path = public as $$
declare s record; it record; local timestamp; d text; hm text; wd int;
begin
  for s in select distinct on (user_id) user_id, tz from push_subscriptions order by user_id, created_at desc loop
    local := now() at time zone s.tz;
    d := to_char(local, 'YYYY-MM-DD'); hm := to_char(local, 'HH24:MI'); wd := (extract(isodow from local)::int - 1);
    for it in
      select a.id, a.item, a.meta from app_items a
       where a.user_id = s.user_id and not a.deleted
         and coalesce(a.meta->>'time', a.item->>'time') = hm
         and coalesce((a.item->>'done')::boolean, false) = false
         and (
           (coalesce(a.meta->>'repeat', 'once') = 'once' and coalesce(a.meta->>'date', a.item->>'date') = d)
           or (a.meta->>'repeat' = 'daily' and not coalesce(a.meta->'log', '[]'::jsonb) ? d)
           or (a.meta->>'repeat' = 'days' and coalesce(a.meta->'days', '[]'::jsonb) @> to_jsonb(wd) and not coalesce(a.meta->'log', '[]'::jsonb) ? d)
         )
    loop
      perform push_send(array[s.user_id], coalesce(it.meta->>'title', it.item->>'title', 'Mylo'), 'It''s time. Tap to open Today.', '/today', 'task-' || it.id);
    end loop;
  end loop;
end $$;
revoke all on function public.push_due() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'mylo-push-due';
select cron.schedule('mylo-push-due', '* * * * *', 'select public.push_due()');

-- Which pushes each phone wants (Settings > Notifications), checked by the function.
alter table public.push_subscriptions add column if not exists prefs jsonb not null default '{}'::jsonb;
