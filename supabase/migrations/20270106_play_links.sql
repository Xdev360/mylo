-- A game of chess by link, for anyone. Nobody needs an account for the first
-- round: the link opens the game, and a secret handed to each side is what
-- lets that side move. A second round needs both people signed in.
-- Nobody can read or write the table directly. Gone a day after the last game
-- starts. Safe to re-run.
create table if not exists public.play_links (
  token      text primary key,
  host_key   text not null,
  guest_key  text,
  host_user  uuid references public.profiles(id) on delete set null,
  guest_user uuid references public.profiles(id) on delete set null,
  host_name  text not null,
  guest_name text,
  host_look  jsonb not null default '{}',
  guest_look jsonb,
  round      int not null default 1,
  line       jsonb not null default '[]',
  ended      boolean not null default false,
  again_h    boolean not null default false,
  again_g    boolean not null default false,
  ip         text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index if not exists play_links_ip on public.play_links (ip, created_at);
create index if not exists play_links_end on public.play_links (expires_at);
alter table public.play_links enable row level security;
revoke all on public.play_links from anon, authenticated;

create or replace function public.play_name(p text) returns text language sql immutable as $$
  select coalesce(nullif(trim(left(regexp_replace(coalesce(p, ''), '[^[:alnum:] _.''-]', '', 'g'), 18)), ''), 'A friend');
$$;
create or replace function public.play_look(p jsonb) returns jsonb language sql immutable as $$
  select case when p is not null and jsonb_typeof(p) = 'object' and pg_column_size(p) < 2000 then p else '{}'::jsonb end;
$$;

create or replace function public.play_open(p_name text, p_look jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare h json := nullif(current_setting('request.headers', true), '')::json; who text; t text; k text;
begin
  who := md5('mylo' || coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1), 'none'));
  delete from play_links where expires_at < now();
  perform pg_advisory_xact_lock(hashtext('play' || who));
  if (select count(*) from play_links where ip = who and created_at > now() - interval '1 hour') >= 120 then raise exception 'Too many games from here. Try again in an hour'; end if;
  if (select count(*) from play_links) >= 20000 then raise exception 'Every table is taken. Try again later'; end if;
  t := translate(encode(gen_random_bytes(12), 'base64'), '+/=', 'xy'); k := encode(gen_random_bytes(18), 'hex');
  insert into play_links (token, host_key, host_user, host_name, host_look, ip) values (t, k, auth.uid(), play_name(p_name), play_look(p_look), who);
  return jsonb_build_object('token', t, 'key', k);
end $$;

-- What a side sees. Keys and accounts are never in it.
create or replace function public.play_see(p_token text, p_key text default null) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('seat', case when p_key = g.host_key then 'host' when p_key = g.guest_key then 'guest' end,
    'host', jsonb_build_object('name', g.host_name, 'look', g.host_look, 'again', g.again_h),
    'guest', case when g.guest_key is null then null else jsonb_build_object('name', g.guest_name, 'look', g.guest_look, 'again', g.again_g) end,
    'round', g.round, 'ended', g.ended,
    'line', case when p_key in (g.host_key, g.guest_key) then g.line else '[]'::jsonb end)
  from play_links g where g.token = p_token and g.expires_at > now();
$$;

create or replace function public.play_join(p_token text, p_name text, p_look jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare k text := encode(gen_random_bytes(18), 'hex');
begin
  update play_links set guest_key = k, guest_user = auth.uid(), guest_name = play_name(p_name), guest_look = play_look(p_look)
   where token = p_token and guest_key is null and expires_at > now();
  if not found then return null; end if;
  return jsonb_build_object('key', k);
end $$;

-- One move. White is the host in odd rounds. p_n is how many moves were there
-- before it, so a move sent twice, or out of turn, does nothing.
create or replace function public.play_move(p_token text, p_key text, p_round int, p_n int, p_from int, p_to int, p_promo text default null, p_over boolean default false) returns boolean
language plpgsql security definer set search_path = public as $$
declare g play_links%rowtype; white boolean;
begin
  if p_from not between 0 and 63 or p_to not between 0 and 63 or p_from = p_to or (p_promo is not null and p_promo not in ('Q','R','B','N')) then return false; end if;
  select * into g from play_links where token = p_token and expires_at > now() for update;
  if g.token is null or p_key is null or g.ended or g.round <> p_round then return false; end if;
  if p_key = g.host_key then white := g.round % 2 = 1; elsif p_key = g.guest_key then white := g.round % 2 = 0; else return false; end if;
  if jsonb_array_length(g.line) <> p_n or p_n >= 600 or (p_n % 2 = 0) <> white then return false; end if;
  update play_links set ended = coalesce(p_over, false),
    line = g.line || jsonb_build_array(case when p_promo is null then jsonb_build_array(p_from, p_to) else jsonb_build_array(p_from, p_to, p_promo) end)
   where token = p_token;
  return true;
end $$;

-- Another round. Each side has to be signed in, and it starts when both asked.
create or replace function public.play_again(p_token text, p_key text, p_name text default null, p_look jsonb default null) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); g play_links%rowtype; h boolean;
begin
  if me is null then return 'signin'; end if;
  select * into g from play_links where token = p_token and expires_at > now() for update;
  if g.token is null then return 'gone'; end if;
  if p_key is null or (p_key <> g.host_key and p_key is distinct from g.guest_key) then return 'gone'; end if;
  if not g.ended then return 'playing'; end if;
  h := p_key = g.host_key;
  update play_links set again_h = again_h or h, again_g = again_g or not h,
    host_user = case when h then me else host_user end, guest_user = case when h then guest_user else me end,
    host_name = case when h and p_name is not null then play_name(p_name) else host_name end, guest_name = case when not h and p_name is not null then play_name(p_name) else guest_name end,
    host_look = case when h and p_look is not null then play_look(p_look) else host_look end, guest_look = case when not h and p_look is not null then play_look(p_look) else guest_look end
   where token = p_token returning * into g;
  if g.again_h and g.again_g then
    update play_links set round = round + 1, line = '[]', ended = false, again_h = false, again_g = false, expires_at = now() + interval '24 hours' where token = p_token;
    return 'started';
  end if;
  return 'waiting';
end $$;
revoke all on function public.play_open(text, jsonb), public.play_see(text, text), public.play_join(text, text, jsonb), public.play_move(text, text, int, int, int, int, text, boolean), public.play_again(text, text, text, jsonb), public.play_name(text), public.play_look(jsonb) from public;
grant execute on function public.play_open(text, jsonb), public.play_see(text, text), public.play_join(text, text, jsonb), public.play_move(text, text, int, int, int, int, text, boolean), public.play_again(text, text, text, jsonb) to anon, authenticated;
