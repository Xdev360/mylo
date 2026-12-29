-- Mylo: who can use which app, changed from the founder's desk without a new
-- version, and "tell me when it's out". Safe to re-run. Run after 20261229.
create table if not exists public.app_releases (
  app text primary key check (app ~ '^[a-z]{3,20}$'),
  state text not null default 'soon' check (state in ('hidden', 'soon', 'phone', 'code', 'open')), changed_at timestamptz not null default now()
);
create table if not exists public.app_reminders (
  user_id uuid not null references auth.users(id) on delete cascade, app text not null, at timestamptz not null default now(), told_at timestamptz, primary key (user_id, app)
);
alter table public.app_releases enable row level security;
alter table public.app_reminders enable row level security;
revoke all on public.app_releases, public.app_reminders from anon, authenticated;
insert into public.app_releases (app, state) values
  ('milestones', 'code'), ('journal', 'code'), ('games', 'code'), ('challenges', 'code'),
  ('lift', 'soon'), ('comics', 'soon'), ('resub', 'soon'), ('photo', 'soon'), ('stride', 'phone'), ('focus', 'phone'), ('wake', 'phone')
on conflict (app) do nothing;

-- Everything the Store needs in one answer. `early` marks the first accounts:
-- they keep what they had without waiting for Ember.
create or replace function public.my_app_state() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'apps', coalesce((select jsonb_agg(app) from app_unlocks where user_id = auth.uid()), '[]'),
    'early', coalesce((select jsonb_agg(app) from app_unlocks where user_id = auth.uid() and code = 'EARLY'), '[]'),
    'remind', coalesce((select jsonb_agg(app) from app_reminders where user_id = auth.uid() and told_at is null), '[]'),
    'releases', (select coalesce(jsonb_object_agg(app, state), '{}') from app_releases),
    'top', coalesce((select jsonb_agg(app order by n desc) from (select app, count(*) n from app_unlocks where at > now() - interval '7 days' and code is distinct from 'EARLY' group by app having count(*) >= 5 order by n desc limit 5) t), '[]'))
$$;
create or replace function public.remind_me_app(p_app text, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if not exists (select 1 from app_releases where app = p_app and state <> 'hidden') then return; end if;
  if p_on then insert into app_reminders (user_id, app) values (auth.uid(), p_app) on conflict (user_id, app) do update set at = now(), told_at = null;
  else delete from app_reminders where user_id = auth.uid() and app = p_app; end if;
end $$;

create or replace function public.admin_app_releases() returns table (app text, state text, waiting bigint, has_it bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'not authorized'; end if;
  return query select r.app, r.state, (select count(*) from app_reminders m where m.app = r.app and m.told_at is null), (select count(*) from app_unlocks u where u.app = r.app) from app_releases r order by r.app;
end $$;
-- Change one app. With p_tell, everyone who asked hears about it, once.
create or replace function public.admin_set_app_release(p_app text, p_state text, p_tell boolean default false, p_title text default null) returns int
language plpgsql security definer set search_path = public as $$
declare who uuid[];
begin
  if not public.is_app_admin() then raise exception 'not authorized'; end if;
  insert into app_releases (app, state) values (p_app, p_state) on conflict (app) do update set state = excluded.state, changed_at = now();
  if not p_tell or p_state not in ('code', 'open') then return 0; end if;
  with t as (update app_reminders set told_at = now() where app = p_app and told_at is null returning user_id) select array_agg(user_id) into who from t;
  if who is null then return 0; end if;
  begin perform push_send(who, coalesce(nullif(trim(p_title), ''), initcap(p_app)) || ' is out', case when p_state = 'open' then 'It is on your Apps screen now' else 'The code is in our new post' end, '/store/' || p_app, 'app-' || p_app); exception when others then null; end;
  return cardinality(who);
end $$;
revoke all on function public.my_app_state(), public.remind_me_app(text, boolean), public.admin_app_releases(), public.admin_set_app_release(text, text, boolean, text) from public, anon;
grant execute on function public.my_app_state(), public.remind_me_app(text, boolean), public.admin_app_releases(), public.admin_set_app_release(text, text, boolean, text) to authenticated;
notify pgrst, 'reload schema';
select app, state from public.app_releases order by app;
