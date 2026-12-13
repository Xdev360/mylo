-- Friends, Vibe posts, stories, blocks, bio and profile visibility, all on the
-- account (13 Dec 2026). Until now these lived on one device only.

alter table public.profiles add column if not exists bio text check (bio is null or length(bio) <= 160);
alter table public.profiles add column if not exists visibility text not null default 'friends';
alter table public.profiles drop constraint if exists profiles_visibility_check;
alter table public.profiles add constraint profiles_visibility_check check (visibility in ('anyone', 'friends', 'rooms', 'nobody'));
alter table public.app_state add column if not exists prefs jsonb not null default '{}'::jsonb;

-- ── Friends ────────────────────────────────────────────────────────────────
create table if not exists public.friendships (
  a uuid not null references public.profiles(id) on delete cascade,
  b uuid not null references public.profiles(id) on delete cascade,
  requested_by uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (a, b),
  check (a < b)
);
alter table public.friendships enable row level security;
drop policy if exists friendships_read on public.friendships;
create policy friendships_read on public.friendships for select using (auth.uid() in (a, b));

create table if not exists public.blocks (
  blocker uuid not null references public.profiles(id) on delete cascade,
  blocked uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);
alter table public.blocks enable row level security;
drop policy if exists blocks_own on public.blocks;
create policy blocks_own on public.blocks for all using (blocker = auth.uid()) with check (blocker = auth.uid());

create or replace function public.are_friends(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships where a = least(x, y) and b = greatest(x, y) and status = 'accepted');
$$;
create or replace function public.is_blocked(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocks where (blocker = x and blocked = y) or (blocker = y and blocked = x));
$$;
create or replace function public.share_room(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from room_members m1 join room_members m2 on m1.room_id = m2.room_id
                 where m1.user_id = x and m2.user_id = y and m1.archived_at is null and m2.archived_at is null);
$$;
-- Who may see someone's posts and stories: themselves, friends, and people in a room with them; never across a block.
create or replace function public.can_see(viewer uuid, author uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select viewer = author or (viewer is not null and not is_blocked(viewer, author) and (are_friends(viewer, author) or share_room(viewer, author)));
$$;

create or replace function public.friend_request(p_username text) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); other uuid; row friendships%rowtype;
begin
  if me is null then raise exception 'Sign in first'; end if;
  select id into other from profiles where lower(username) = lower(trim(leading '@' from p_username));
  if other is null then return 'missing'; end if;
  if other = me then return 'self'; end if;
  if is_blocked(me, other) then return 'blocked'; end if;
  select * into row from friendships where a = least(me, other) and b = greatest(me, other);
  if found then
    if row.status = 'accepted' then return 'friends'; end if;
    if row.requested_by <> me then
      update friendships set status = 'accepted', accepted_at = now() where a = row.a and b = row.b;
      return 'friends';
    end if;
    return 'pending';
  end if;
  insert into friendships (a, b, requested_by) values (least(me, other), greatest(me, other), me);
  return 'pending';
end $$;

create or replace function public.friend_respond(p_other uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if p_accept then
    update friendships set status = 'accepted', accepted_at = now()
     where a = least(me, p_other) and b = greatest(me, p_other) and requested_by = p_other and status = 'pending';
  else
    delete from friendships where a = least(me, p_other) and b = greatest(me, p_other);
  end if;
end $$;

create or replace function public.friend_remove(p_other uuid) returns void
language sql security definer set search_path = public as $$
  delete from friendships where a = least(auth.uid(), p_other) and b = greatest(auth.uid(), p_other);
$$;

create or replace function public.set_block(p_other uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_on then
    insert into blocks (blocker, blocked) values (auth.uid(), p_other) on conflict do nothing;
    delete from friendships where a = least(auth.uid(), p_other) and b = greatest(auth.uid(), p_other);
  else
    delete from blocks where blocker = auth.uid() and blocked = p_other;
  end if;
end $$;

create or replace function public.my_friends()
returns table (id uuid, username text, display_name text, avatar_url text, look jsonb, status text, incoming boolean, since timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.display_name, p.avatar_url, p.look, f.status, (f.status = 'pending' and f.requested_by <> auth.uid()), coalesce(f.accepted_at, f.created_at)
    from friendships f join profiles p on p.id = case when f.a = auth.uid() then f.b else f.a end
   where auth.uid() in (f.a, f.b)
   order by coalesce(f.accepted_at, f.created_at) desc;
$$;

-- ── Vibe ───────────────────────────────────────────────────────────────────
create table if not exists public.vibe_posts (
  id uuid primary key default gen_random_uuid(),
  author uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('thought', 'quote', 'photo')),
  text text not null default '' check (length(text) <= 500),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists vibe_posts_author on public.vibe_posts (author, created_at desc);
alter table public.vibe_posts enable row level security;
drop policy if exists vibe_posts_read on public.vibe_posts;
drop policy if exists vibe_posts_write on public.vibe_posts;
drop policy if exists vibe_posts_edit on public.vibe_posts;
drop policy if exists vibe_posts_delete on public.vibe_posts;
create policy vibe_posts_read on public.vibe_posts for select using (public.can_see(auth.uid(), author));
create policy vibe_posts_write on public.vibe_posts for insert with check (author = auth.uid());
create policy vibe_posts_edit on public.vibe_posts for update using (author = auth.uid()) with check (author = auth.uid());
create policy vibe_posts_delete on public.vibe_posts for delete using (author = auth.uid());

create table if not exists public.vibe_reactions (
  post_id uuid not null references public.vibe_posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  reaction text not null default 'love',
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.vibe_reactions enable row level security;
drop policy if exists vibe_reactions_read on public.vibe_reactions;
drop policy if exists vibe_reactions_own on public.vibe_reactions;
create policy vibe_reactions_read on public.vibe_reactions for select using (exists (select 1 from vibe_posts p where p.id = post_id and public.can_see(auth.uid(), p.author)));
create policy vibe_reactions_own on public.vibe_reactions for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from vibe_posts p where p.id = post_id and public.can_see(auth.uid(), p.author)));

create table if not exists public.vibe_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.vibe_posts(id) on delete cascade,
  author uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  text text not null check (length(text) between 1 and 500),
  created_at timestamptz not null default now()
);
alter table public.vibe_comments enable row level security;
drop policy if exists vibe_comments_read on public.vibe_comments;
drop policy if exists vibe_comments_write on public.vibe_comments;
drop policy if exists vibe_comments_delete on public.vibe_comments;
create policy vibe_comments_read on public.vibe_comments for select using (exists (select 1 from vibe_posts p where p.id = post_id and public.can_see(auth.uid(), p.author)));
create policy vibe_comments_write on public.vibe_comments for insert with check (author = auth.uid() and exists (select 1 from vibe_posts p where p.id = post_id and public.can_see(auth.uid(), p.author)));
create policy vibe_comments_delete on public.vibe_comments for delete using (author = auth.uid() or exists (select 1 from vibe_posts p where p.id = post_id and p.author = auth.uid()));

-- ── Stories: gone after a day ─────────────────────────────────────────────
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  author uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('text', 'photo', 'post')),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
alter table public.stories enable row level security;
drop policy if exists stories_read on public.stories;
drop policy if exists stories_write on public.stories;
drop policy if exists stories_delete on public.stories;
create policy stories_read on public.stories for select using (expires_at > now() and public.can_see(auth.uid(), author));
create policy stories_write on public.stories for insert with check (author = auth.uid());
create policy stories_delete on public.stories for delete using (author = auth.uid());

create table if not exists public.story_views (
  story_id uuid not null references public.stories(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  liked boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (story_id, user_id)
);
alter table public.story_views enable row level security;
drop policy if exists story_views_read on public.story_views;
drop policy if exists story_views_own on public.story_views;
create policy story_views_read on public.story_views for select using (user_id = auth.uid() or exists (select 1 from stories s where s.id = story_id and s.author = auth.uid()));
create policy story_views_own on public.story_views for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- People's names and faces for posts, stories and friends, only for people you may see.
create or replace function public.people(p_ids uuid[])
returns table (id uuid, username text, display_name text, avatar_url text, look jsonb)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.display_name, p.avatar_url, p.look from profiles p
   where p.id = any(p_ids) and (p.id = auth.uid() or exists (select 1 from friendships f where auth.uid() in (f.a, f.b) and p.id in (f.a, f.b)) or public.share_room(auth.uid(), p.id));
$$;

-- ── Profiles: visibility is now kept, so public_profile honours it ────────
drop function if exists public.public_profile(text);
create function public.public_profile(p_username text)
returns table (id uuid, username text, display_name text, avatar_url text, badge text, look jsonb, bio text, visible boolean, friend text)
language sql stable security definer set search_path = public as $$
  with t as (select * from profiles where lower(username) = lower(trim(leading '@' from p_username)) limit 1),
  v as (
    select t.*, coalesce(
      t.id = auth.uid() or (not public.is_blocked(auth.uid(), t.id) and (
        t.visibility = 'anyone'
        or (t.visibility = 'friends' and (public.are_friends(auth.uid(), t.id) or public.share_room(auth.uid(), t.id)))
        or (t.visibility = 'rooms' and public.share_room(auth.uid(), t.id)))), false) as ok from t
  )
  select v.id, v.username, v.display_name, v.avatar_url, v.badge,
         case when v.ok then v.look end, case when v.ok then v.bio end, v.ok,
         (select case when f.status = 'accepted' then 'friends' when f.requested_by = auth.uid() then 'sent' else 'incoming' end
            from friendships f where f.a = least(auth.uid(), v.id) and f.b = greatest(auth.uid(), v.id))
    from v;
$$;

grant execute on function public.public_profile(text), public.friend_request(text), public.friend_respond(uuid, boolean),
  public.friend_remove(uuid), public.set_block(uuid, boolean), public.my_friends(), public.people(uuid[]),
  public.are_friends(uuid, uuid), public.is_blocked(uuid, uuid), public.share_room(uuid, uuid), public.can_see(uuid, uuid) to authenticated;
grant execute on function public.public_profile(text) to anon;
grant select, insert, update, delete on public.vibe_posts, public.vibe_reactions, public.vibe_comments, public.stories, public.story_views, public.blocks to authenticated;
grant select on public.friendships to authenticated;

-- ── Photos for posts and stories ──────────────────────────────────────────
insert into storage.buckets (id, name, public) values ('vibe', 'vibe', true) on conflict (id) do nothing;
drop policy if exists "vibe upload own" on storage.objects;
drop policy if exists "vibe delete own" on storage.objects;
create policy "vibe upload own" on storage.objects for insert to authenticated with check (bucket_id = 'vibe' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "vibe delete own" on storage.objects for delete to authenticated using (bucket_id = 'vibe' and (storage.foldername(name))[1] = auth.uid()::text);
