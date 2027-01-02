-- Mylo Reads: what you thought of a book, what the club is saying, and how far
-- along you are. Shared lines are ordinary Vibe posts and live in vibe_posts.
-- Seen by the same people who can see your posts (can_see). Safe to re-run.
create table if not exists public.reads_notes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  kind       text not null check (kind in ('review','talk')),
  book       text not null check (char_length(book) between 1 and 80),
  stars      int check (stars between 1 and 5),
  body       text not null check (char_length(body) between 1 and 240),
  created_at timestamptz not null default now()
);
create index if not exists reads_notes_book on public.reads_notes (kind, book, created_at desc);
create unique index if not exists reads_one_review on public.reads_notes (user_id, book) where kind = 'review';
create table if not exists public.reads_progress (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  book       text not null check (char_length(book) between 1 and 80),
  title      text not null default '' check (char_length(title) <= 200),
  page       int  not null default 0 check (page between 0 and 20000),
  pages      int  not null default 0 check (pages between 0 and 20000),
  done       boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, book)
);
create index if not exists reads_progress_book on public.reads_progress (book, updated_at desc);

alter table public.reads_notes enable row level security;
alter table public.reads_progress enable row level security;
revoke all on public.reads_notes, public.reads_progress from anon, authenticated;
grant select, delete on public.reads_notes to authenticated;
grant select, insert, update, delete on public.reads_progress to authenticated;
drop policy if exists reads_notes_read on public.reads_notes;
create policy reads_notes_read on public.reads_notes for select using (public.can_see((select auth.uid()), user_id));
drop policy if exists reads_notes_drop on public.reads_notes;
create policy reads_notes_drop on public.reads_notes for delete using (user_id = (select auth.uid()));
drop policy if exists reads_progress_read on public.reads_progress;
create policy reads_progress_read on public.reads_progress for select using (public.can_see((select auth.uid()), user_id));
drop policy if exists reads_progress_add on public.reads_progress;
create policy reads_progress_add on public.reads_progress for insert with check (user_id = (select auth.uid()));
drop policy if exists reads_progress_move on public.reads_progress;
create policy reads_progress_move on public.reads_progress for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists reads_progress_drop on public.reads_progress;
create policy reads_progress_drop on public.reads_progress for delete using (user_id = (select auth.uid()));

create or replace function public.reads_note(p_kind text, p_book text, p_body text, p_stars int default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); out_id uuid;
begin
  if me is null then raise exception 'Sign in first'; end if;
  perform pg_advisory_xact_lock(hashtext('reads' || me::text));
  if (select count(*) from reads_notes where user_id = me and created_at > now() - interval '1 hour') >= 40 then raise exception 'Slow down a little'; end if;
  if p_kind = 'review' then
    insert into reads_notes (user_id, kind, book, stars, body) values (me, 'review', p_book, p_stars, trim(p_body))
      on conflict (user_id, book) where kind = 'review' do update set stars = excluded.stars, body = excluded.body, created_at = now() returning id into out_id;
  else
    insert into reads_notes (user_id, kind, book, body) values (me, 'talk', p_book, trim(p_body)) returning id into out_id;
  end if;
  return out_id;
end $$;

create or replace function public.reads_notes_of(p_kind text, p_book text)
returns table (id uuid, user_id uuid, username text, display_name text, look jsonb, stars int, body text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select n.id, n.user_id, p.username, p.display_name, p.look::jsonb, n.stars, n.body, n.created_at
    from reads_notes n join profiles p on p.id = n.user_id
   where n.kind = p_kind and n.book = p_book and p.disabled_at is null and p.banned_at is null and can_see(auth.uid(), n.user_id)
   order by n.created_at desc limit 80;
$$;

create or replace function public.reads_crowd(p_book text)
returns table (user_id uuid, username text, display_name text, look jsonb, page int, pages int, done boolean)
language sql stable security definer set search_path = public as $$
  select r.user_id, p.username, p.display_name, p.look::jsonb, r.page, r.pages, r.done
    from reads_progress r join profiles p on p.id = r.user_id
   where r.book = p_book and p.disabled_at is null and p.banned_at is null and can_see(auth.uid(), r.user_id)
   order by r.updated_at desc limit 40;
$$;
revoke all on function public.reads_note(text, text, text, int), public.reads_notes_of(text, text), public.reads_crowd(text) from public, anon;
grant execute on function public.reads_note(text, text, text, int), public.reads_notes_of(text, text), public.reads_crowd(text) to authenticated;
