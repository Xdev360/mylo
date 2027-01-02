-- 1. Tables: Mylo Cards, Scrabble and hide and seek by link, for anyone.
-- 2. Reposts that are kept for whoever made them, not only the post's author.
-- 3. Messages from Oladele with room to breathe, and a note when you go quiet.
-- Safe to re-run.

-- ── 1. Tables ────────────────────────────────────────────────────────────
-- A seat is { id, name, look, in, signed }. The secret that lets a seat play
-- is kept beside them and never sent to anyone else.
create table if not exists public.game_tables (
  token      text primary key,
  game       text not null check (game in ('rush', 'scrabble', 'hide')),
  max_seats  int  not null check (max_seats between 2 and 6),
  ask        boolean not null default true,
  seats      jsonb not null default '[]',
  keys       jsonb not null default '{}',
  next_seat  int not null default 1,
  state      jsonb,
  v          int not null default 0,
  round      int not null default 0,
  ip         text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index if not exists game_tables_ip on public.game_tables (ip, created_at);
create index if not exists game_tables_end on public.game_tables (expires_at);
alter table public.game_tables enable row level security;
revoke all on public.game_tables from anon, authenticated;

-- Which seat a key belongs to, or null.
create or replace function public.table_seat(t public.game_tables, p_key text) returns text language sql immutable as $$
  select k.key from jsonb_each_text(t.keys) k where p_key is not null and k.value = p_key limit 1;
$$;

create or replace function public.table_open(p_game text, p_max int, p_ask boolean, p_name text, p_look jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare h json := nullif(current_setting('request.headers', true), '')::json; who text; t text; k text;
begin
  if p_game not in ('rush', 'scrabble', 'hide') then raise exception 'No such game'; end if;
  who := md5('mylo' || coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1), 'none'));
  delete from game_tables where expires_at < now();
  perform pg_advisory_xact_lock(hashtext('table' || who));
  if (select count(*) from game_tables where ip = who and created_at > now() - interval '1 hour') >= 120 then raise exception 'Too many games from here. Try again in an hour'; end if;
  if (select count(*) from game_tables) >= 20000 then raise exception 'Every table is taken. Try again later'; end if;
  t := p_game || '-' || translate(encode(gen_random_bytes(12), 'base64'), '+/=', 'xy'); k := encode(gen_random_bytes(18), 'hex');
  insert into game_tables (token, game, max_seats, ask, seats, keys, ip) values
    (t, p_game, case p_game when 'scrabble' then 2 when 'rush' then least(greatest(p_max, 2), 4) else least(greatest(p_max, 2), 6) end, coalesce(p_ask, true),
     jsonb_build_array(jsonb_build_object('id', 's0', 'name', play_name(p_name), 'look', play_look(p_look), 'in', true, 'signed', auth.uid() is not null)),
     jsonb_build_object('s0', k), who);
  return jsonb_build_object('token', t, 'key', k);
end $$;

-- The table as one seat sees it. The cards only go to people who are in, and
-- only when something changed since p_v.
create or replace function public.table_see(p_token text, p_key text default null, p_v int default -1) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('game', t.game, 'max', t.max_seats, 'ask', t.ask, 'v', t.v, 'round', t.round, 'me', m.id,
    'seats', case when m.id is null then (select coalesce(jsonb_agg(s), '[]') from jsonb_array_elements(t.seats) s where (s->>'in')::boolean) else t.seats end,
    'state', case when m.id is not null and t.v <> p_v and exists (select 1 from jsonb_array_elements(t.seats) s where s->>'id' = m.id and (s->>'in')::boolean) then t.state end)
  from game_tables t left join lateral (select table_seat(t, p_key) as id) m on true
  where t.token = p_token and t.expires_at > now();
$$;

create or replace function public.table_knock(p_token text, p_name text, p_look jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare t game_tables%rowtype; id text; k text := encode(gen_random_bytes(18), 'hex'); ins int;
begin
  select * into t from game_tables where token = p_token and expires_at > now() for update;
  if t.token is null then return jsonb_build_object('no', 'gone'); end if;
  select count(*) into ins from jsonb_array_elements(t.seats) s where (s->>'in')::boolean;
  if t.round > 0 and t.game <> 'hide' then return jsonb_build_object('no', 'started'); end if;
  if ins >= t.max_seats then return jsonb_build_object('no', 'full'); end if;
  if jsonb_array_length(t.seats) >= 12 then return jsonb_build_object('no', 'busy'); end if;
  id := 's' || t.next_seat;
  update game_tables set next_seat = next_seat + 1, keys = keys || jsonb_build_object(id, k),
    seats = seats || jsonb_build_array(jsonb_build_object('id', id, 'name', play_name(p_name), 'look', play_look(p_look), 'in', not t.ask, 'signed', auth.uid() is not null))
   where token = p_token;
  return jsonb_build_object('key', k);
end $$;

-- The host answers a knock, or takes someone away before the game starts.
create or replace function public.table_let(p_token text, p_key text, p_seat text, p_yes boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare t game_tables%rowtype; ins int;
begin
  select * into t from game_tables where token = p_token and expires_at > now() for update;
  if t.token is null or table_seat(t, p_key) is distinct from 's0' or p_seat = 's0' then return false; end if;
  select count(*) into ins from jsonb_array_elements(t.seats) s where (s->>'in')::boolean;
  if p_yes and ins >= t.max_seats then return false; end if;
  if p_yes then
    update game_tables set seats = (select jsonb_agg(case when s->>'id' = p_seat then s || '{"in": true}' else s end order by o) from jsonb_array_elements(t.seats) with ordinality x(s, o)) where token = p_token;
  else
    update game_tables set keys = keys - p_seat, seats = (select coalesce(jsonb_agg(s order by o), '[]') from jsonb_array_elements(t.seats) with ordinality x(s, o) where s->>'id' <> p_seat) where token = p_token;
  end if;
  return true;
end $$;

-- A move: the whole table, if nobody moved since p_v. The host deals the first
-- round. Every round after that needs whoever deals it to be signed in.
create or replace function public.table_put(p_token text, p_key text, p_v int, p_state jsonb, p_round int) returns boolean
language plpgsql security definer set search_path = public as $$
declare t game_tables%rowtype; me text;
begin
  if p_state is null or jsonb_typeof(p_state) <> 'object' or pg_column_size(p_state) > 60000 then return false; end if;
  select * into t from game_tables where token = p_token and expires_at > now() for update;
  if t.token is null or t.v <> p_v then return false; end if;
  me := table_seat(t, p_key);
  if me is null or not exists (select 1 from jsonb_array_elements(t.seats) s where s->>'id' = me and (s->>'in')::boolean) then return false; end if;
  if t.round = 0 and (me <> 's0' or p_round <> 1) then return false; end if;
  if p_round < t.round or p_round > t.round + 1 then return false; end if;
  if t.round > 0 and p_round > t.round and auth.uid() is null then return false; end if;
  update game_tables set state = p_state, v = v + 1, round = p_round, expires_at = now() + interval '24 hours' where token = p_token;
  return true;
end $$;

-- Back from signing in: the seat is theirs for the next rounds.
create or replace function public.table_sign(p_token text, p_key text, p_name text default null, p_look jsonb default null) returns boolean
language plpgsql security definer set search_path = public as $$
declare t game_tables%rowtype; me text;
begin
  if auth.uid() is null then return false; end if;
  select * into t from game_tables where token = p_token and expires_at > now() for update;
  if t.token is null then return false; end if;
  me := table_seat(t, p_key); if me is null then return false; end if;
  update game_tables set seats = (select jsonb_agg(case when s->>'id' = me then s || jsonb_build_object('signed', true) || case when p_name is null then '{}' else jsonb_build_object('name', play_name(p_name)) end || case when p_look is null then '{}' else jsonb_build_object('look', play_look(p_look)) end else s end order by o) from jsonb_array_elements(t.seats) with ordinality x(s, o)) where token = p_token;
  return true;
end $$;
revoke all on function public.table_seat(public.game_tables, text), public.table_open(text, int, boolean, text, jsonb), public.table_see(text, text, int), public.table_knock(text, text, jsonb), public.table_let(text, text, text, boolean), public.table_put(text, text, int, jsonb, int), public.table_sign(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.table_open(text, int, boolean, text, jsonb), public.table_see(text, text, int), public.table_knock(text, text, jsonb), public.table_let(text, text, text, boolean), public.table_put(text, text, int, jsonb, int), public.table_sign(text, text, text, jsonb) to anon, authenticated;

-- ── 2. Reposts ───────────────────────────────────────────────────────────
create table if not exists public.vibe_reposts (
  post_id uuid not null references public.vibe_posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.vibe_reposts enable row level security;
revoke all on public.vibe_reposts from anon, authenticated;
grant select, insert, delete on public.vibe_reposts to authenticated;
drop policy if exists vibe_reposts_read on public.vibe_reposts;
create policy vibe_reposts_read on public.vibe_reposts for select using (public.can_see((select auth.uid()), user_id) and exists (select 1 from public.vibe_posts p where p.id = post_id));
drop policy if exists vibe_reposts_add on public.vibe_reposts;
create policy vibe_reposts_add on public.vibe_reposts for insert with check (user_id = (select auth.uid()) and exists (select 1 from public.vibe_posts p where p.id = post_id));
drop policy if exists vibe_reposts_drop on public.vibe_reposts;
create policy vibe_reposts_drop on public.vibe_reposts for delete using (user_id = (select auth.uid()));

-- ── 3. Messages from Oladele ─────────────────────────────────────────────
-- Several short messages go out together and buzz the phone once: the rest
-- carry "quiet". Bold marks are not read out in a notification.
do $do$
declare f text := pg_get_functiondef('public.push_on_message()'::regprocedure);
begin
  f := replace(f, 'if new.payload ? ''msg_kind'' then', 'if new.payload ? ''msg_kind'' or new.payload ? ''quiet'' then');
  f := replace(f, 'coalesce(nullif(new.body, '''')', 'coalesce(nullif(replace(replace(new.body, ''**'', ''''), E''\n'', '' ''), '''')');
  execute f;
end $do$;

create or replace function public.founder_first_name(p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(regexp_replace(initcap(split_part(coalesce(nullif(trim(display_name), ''), username, 'there'), ' ', 1)), '[^[:alpha:]''-]', '', 'g'), ''), 'there') from profiles where id = p_user;
$$;
create or replace function public.founder_say(p_room uuid, p_boss uuid, p_lines text[], p_last jsonb default '{}') returns void
language plpgsql security definer set search_path = public as $$
declare i int; n int := array_length(p_lines, 1);
begin
  for i in 1..n loop
    insert into messages (room_id, from_id, kind, body, payload, created_at)
      values (p_room, p_boss, 'text', p_lines[i], case when i > 1 then '{"quiet": true}'::jsonb else '{}'::jsonb end || case when i = n then p_last else '{}'::jsonb end, now() + i * interval '20 milliseconds');
  end loop;
end $$;

-- The hello, in three short messages. Once to each person, as before.
create or replace function public.founder_hello(p_user uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare boss uuid; who record; dm uuid; first text;
begin
  select id into boss from profiles where username = 'xbigx';
  select id, badge into who from profiles where id = p_user and disabled_at is null and banned_at is null;
  if boss is null or who.id is null or who.id = boss or who.badge = 'founder' or is_blocked(boss, p_user) then return false; end if;
  insert into founder_hellos (user_id) values (p_user) on conflict do nothing;
  if not found then return false; end if;                       -- never twice
  select r.id into dm from rooms r
   where r.kind = 'dm' and (select count(*) from room_members m where m.room_id = r.id) = 2
     and exists (select 1 from room_members m where m.room_id = r.id and m.user_id = boss)
     and exists (select 1 from room_members m where m.room_id = r.id and m.user_id = p_user)
   order by (r.parent_room_id is null) desc, r.created_at desc limit 1;
  if dm is null then
    loop
      begin
        insert into rooms (code, created_by, kind, title, parent_room_id) values (gen_room_code(), boss, 'dm', null, null) returning id into dm;
        exit;
      exception when unique_violation then null;
      end;
    end loop;
    insert into room_members (room_id, user_id, role) values (dm, boss, 'member'), (dm, p_user, 'member');
    insert into shared_notes (room_id, body) values (dm, '') on conflict do nothing;
  end if;
  first := founder_first_name(p_user);
  if who.badge = 'tester' then
    perform founder_say(dm, boss, array['**Hi ' || first || ', thank you**' || E'\n' || 'You tested Mylo before anyone else did. You helped build it, and I really appreciate you.']);
  else
    perform founder_say(dm, boss, array[
      '**Hi ' || first || ', I''m Oladele**' || E'\n' || 'I made Mylo, and I''m really happy you''re here.',
      '**If something breaks**' || E'\n' || 'Text me right here. I read every message and reply within a few hours.',
      '**So tell me**' || E'\n' || 'What''s the one thing you want to get done this week?']);
  end if;
  update founder_hellos set room_id = dm where user_id = p_user;
  return true;
end $$;

-- Who has been around. The app says so once a day; nothing else is kept.
create table if not exists public.last_here (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  at      timestamptz not null default now(),
  step    int not null default 0,        -- how many quiet notes this time away (3 at most)
  sent_at timestamptz,
  stopped boolean not null default false -- "Stop these messages"
);
alter table public.last_here enable row level security;
revoke all on public.last_here from anon, authenticated;
-- Nobody is called away on the first day: everyone's week starts now.
insert into public.last_here (user_id) select id from public.profiles on conflict do nothing;

create or replace function public.i_am_here() returns void
language sql security definer set search_path = public as $$
  insert into last_here (user_id) select auth.uid() where auth.uid() is not null and exists (select 1 from profiles where id = auth.uid())
    on conflict (user_id) do update set at = now(), step = 0, sent_at = null;
$$;
create or replace function public.founder_stop() returns void
language sql security definer set search_path = public as $$
  update last_here set stopped = true where user_id = auth.uid();
$$;

-- A week away: one note. Another week: a second. Then a last one, and quiet.
-- Any reply stops the rest until they have been back. "Stop" stops for good.
create or replace function public.founder_checkins(p_most int default 100) returns int
language plpgsql security definer set search_path = public as $$
declare boss uuid; x record; first text; n int := 0;
begin
  select id into boss from profiles where username = 'xbigx'; if boss is null then return 0; end if;
  for x in
    select l.user_id, l.step, h.room_id, l.sent_at from last_here l
      join founder_hellos h on h.user_id = l.user_id and h.room_id is not null
      join profiles p on p.id = l.user_id
     where not l.stopped and l.step < 3 and p.disabled_at is null and p.banned_at is null and p.id <> boss and coalesce(p.badge, '') <> 'founder'
       and l.at < now() - interval '7 days' and (l.sent_at is null or l.sent_at < now() - interval '7 days')
       and not is_blocked(boss, l.user_id)
       and exists (select 1 from room_members m where m.room_id = h.room_id and m.user_id = l.user_id)
     order by l.at limit p_most for update of l skip locked
  loop
    if exists (select 1 from messages m where m.room_id = x.room_id and m.created_at > coalesce(x.sent_at, now() - interval '7 days') and m.from_id = x.user_id and not (m.payload ? 'msg_kind')) then
      update last_here set step = 3 where user_id = x.user_id; continue;       -- they wrote: a person answers, not this
    end if;
    first := founder_first_name(x.user_id);
    if x.step = 0 then
      perform founder_say(x.room_id, boss, array[
        '**' || first || ', it''s been a week**' || E'\n' || 'No pressure. I just noticed it''s quiet on your side.',
        '**Was it something in the app?**' || E'\n' || 'If a feature is annoying you or missing, tell me here. I''ll look at it myself.'],
        '{"quick": ["Life got busy", "It confused me", "Something broke", "I''m back"], "stop": true}');
    elsif x.step = 1 then
      perform founder_say(x.room_id, boss, array['**Your Mylo fell asleep**' || E'\n' || 'One tiny thing wakes him up. Even a glass of water counts.'], '{"quick": ["I''m back", "Not now"], "stop": true}');
    else
      perform founder_say(x.room_id, boss, array['**Last one from me**' || E'\n' || 'I won''t keep texting you. Your goals and your streak badge are safe.', 'Whenever you''re ready, the door is open.'], '{"stop": true}');
    end if;
    update last_here set step = x.step + 1, sent_at = now() where user_id = x.user_id; n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.founder_first_name(uuid), public.founder_say(uuid, uuid, text[], jsonb), public.founder_hello(uuid), public.founder_checkins(int) from public, anon, authenticated;
revoke all on function public.i_am_here(), public.founder_stop() from public, anon;
grant execute on function public.i_am_here(), public.founder_stop() to authenticated;
-- Every day at ten in the morning, Lagos time.
select cron.schedule('mylo-founder-checkins', '0 9 * * *', 'select public.founder_checkins()');
