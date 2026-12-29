-- Mylo: the app store's codes, and asking before joining a shared plan.
-- Safe to re-run.

-- ── Codes that open apps ──────────────────────────────────────────────────
-- Only the server reads the codes. A person sees only what they unlocked.
create table if not exists public.app_codes (
  code text primary key check (code = upper(code) and code ~ '^[A-Z0-9]{4,20}$'),
  apps text[] not null check (cardinality(apps) > 0),
  note text, max_uses int check (max_uses is null or max_uses > 0), uses int not null default 0,
  expires_at timestamptz, active boolean not null default true, created_at timestamptz not null default now()
);
create table if not exists public.app_unlocks (
  user_id uuid not null references auth.users(id) on delete cascade,
  app text not null, code text, at timestamptz not null default now(), primary key (user_id, app)
);
create table if not exists public.app_code_tries (user_id uuid not null references auth.users(id) on delete cascade, at timestamptz not null default now());
create index if not exists app_code_tries_who on public.app_code_tries (user_id, at);
alter table public.app_codes enable row level security;
alter table public.app_unlocks enable row level security;
alter table public.app_code_tries enable row level security;
revoke all on public.app_codes, public.app_unlocks, public.app_code_tries from anon, authenticated;

create or replace function public.my_app_unlocks() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(app), '{}') from app_unlocks where user_id = auth.uid()
$$;

-- Ten wrong tries an hour, so nobody can guess their way in.
create or replace function public.redeem_app_code(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c app_codes%rowtype; me uuid := auth.uid(); v text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')); fresh int;
begin
  if me is null then return jsonb_build_object('ok', false, 'why', 'signin'); end if;
  if (select count(*) from app_code_tries where user_id = me and at > now() - interval '1 hour') >= 10 then return jsonb_build_object('ok', false, 'why', 'slow'); end if;
  select * into c from app_codes where code = v for update;
  if not found or not c.active then insert into app_code_tries (user_id) values (me); return jsonb_build_object('ok', false, 'why', 'wrong'); end if;
  if c.expires_at is not null and c.expires_at < now() then return jsonb_build_object('ok', false, 'why', 'over'); end if;
  if not exists (select 1 from unnest(c.apps) a where not exists (select 1 from app_unlocks u where u.user_id = me and u.app = a)) then
    return jsonb_build_object('ok', true, 'apps', to_jsonb(c.apps), 'had', true);
  end if;
  if c.max_uses is not null and c.uses >= c.max_uses then return jsonb_build_object('ok', false, 'why', 'gone'); end if;
  insert into app_unlocks (user_id, app, code) select me, a, c.code from unnest(c.apps) a on conflict do nothing;
  get diagnostics fresh = row_count;
  if fresh > 0 then update app_codes set uses = uses + 1 where code = c.code; end if;
  return jsonb_build_object('ok', true, 'apps', to_jsonb(c.apps), 'had', false);
end $$;

-- The founder's desk.
create or replace function public.admin_app_codes() returns setof public.app_codes
language plpgsql stable security definer set search_path = public as $$
begin if not public.is_app_admin() then raise exception 'not authorized'; end if; return query select * from app_codes order by created_at desc; end $$;
create or replace function public.admin_make_app_code(p_code text, p_apps text[], p_max int default null, p_days int default null, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'not authorized'; end if;
  insert into app_codes (code, apps, max_uses, expires_at, note)
  values (upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), p_apps, p_max, case when p_days is null then null else now() + make_interval(days => p_days) end, nullif(trim(p_note), ''));
end $$;
create or replace function public.admin_set_app_code(p_code text, p_active boolean) returns void
language plpgsql security definer set search_path = public as $$
begin if not public.is_app_admin() then raise exception 'not authorized'; end if; update app_codes set active = p_active where code = p_code; end $$;

revoke all on function public.my_app_unlocks(), public.redeem_app_code(text), public.admin_app_codes(), public.admin_make_app_code(text, text[], int, int, text), public.admin_set_app_code(text, boolean) from public, anon;
grant execute on function public.my_app_unlocks(), public.redeem_app_code(text), public.admin_app_codes(), public.admin_make_app_code(text, text[], int, int, text), public.admin_set_app_code(text, boolean) to authenticated;

-- Everyone already here keeps what they already had.
insert into public.app_unlocks (user_id, app, code)
select u.id, a, 'EARLY' from auth.users u cross join unnest(array['journal', 'milestones', 'stride']) a
 where u.created_at < '2026-12-31' on conflict do nothing;

-- ── Shared plans: tell people when someone asks, and when they are let in ──
create or replace function public.push_on_sub() returns trigger
language plpgsql security definer set search_path = public as $$
declare act text := new.payload->>'act'; pid text := new.payload->>'id'; boss uuid; plan text; who uuid;
begin
  if new.payload->>'msg_kind' is distinct from 'sub' or act not in ('ask', 'ok') then return new; end if;
  select m.from_id, m.payload->'plan'->>'name' into boss, plan from messages m
   where m.room_id = new.room_id and m.payload->>'msg_kind' = 'sub' and m.payload->>'act' = 'new' and m.payload->>'id' = pid order by m.created_at limit 1;
  if boss is null then return new; end if;
  if act = 'ask' and new.from_id <> boss then
    perform push_send(array[boss], display_name_of(new.from_id), 'wants to join ' || coalesce(plan, 'your plan') || '. Tap to answer', '/apps/soon/resub?plan=' || pid, 'sub-' || pid);
  elsif act = 'ok' and new.from_id = boss then
    who := nullif(new.payload->>'who', '')::uuid;
    if exists (select 1 from room_members rm where rm.room_id = new.room_id and rm.user_id = who and rm.archived_at is null) then
      perform push_send(array[who], coalesce(plan, 'Shared plan'), 'You''re in. See where to pay', '/apps/soon/resub?plan=' || pid, 'sub-' || pid);
    end if;
  end if;
  return new;
exception when others then return new;   -- a notification never blocks the request
end $$;
drop trigger if exists push_on_sub on public.messages;
create trigger push_on_sub after insert on public.messages for each row when (new.payload->>'msg_kind' = 'sub') execute function public.push_on_sub();
notify pgrst, 'reload schema';
select (select count(*) from app_unlocks) as kept, (select count(*) from pg_trigger where tgname = 'push_on_sub') as trig;
