-- The bug desk. Mylo logs bugs people report in the Testers room. Each one is
-- mirrored to a GitHub issue (label mylo-bug) when a GITHUB_TOKEN secret exists.
-- When the issue is closed, the mylo function marks the report fixed and this
-- trigger has Mylo reply to the original message in the chat.
create table if not exists public.mylo_bugs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  reporter uuid references public.profiles(id) on delete set null,
  chat_id uuid references public.rooms(id) on delete set null,
  message_id uuid,
  title text not null,
  detail text,
  report text,
  status text not null default 'new' check (status in ('new', 'fixing', 'fixed', 'wontfix')),
  note text,
  issue_number int,
  fixed_at timestamptz
);
alter table public.mylo_bugs enable row level security;
drop policy if exists mylo_bugs_own on public.mylo_bugs;
create policy mylo_bugs_own on public.mylo_bugs for select using (reporter = auth.uid());
grant select on public.mylo_bugs to authenticated;

create or replace function public.bug_fixed_reply() returns trigger
language plpgsql security definer set search_path = public as $$
declare m record; who text; owner uuid;
begin
  if new.status <> 'fixed' or old.status = 'fixed' or new.chat_id is null then return new; end if;
  select id, from_id, body into m from messages where id = new.message_id;
  select coalesce(display_name, username) into who from profiles where id = new.reporter;
  select coalesce(p.created_by, r.created_by) into owner
    from rooms r left join rooms p on p.id = r.parent_room_id where r.id = new.chat_id;
  insert into messages (room_id, from_id, kind, body, payload) values (
    new.chat_id, owner, 'text',
    'Fixed: ' || new.title || '.' || case when coalesce(new.note, '') <> '' then ' ' || new.note else '' end
      || ' Thanks ' || coalesce(split_part(who, ' ', 1), 'friend') || ', refresh the app and tell me if it still happens.',
    case when m.id is null then '{"as":"mylo"}'::jsonb
      else jsonb_build_object('as', 'mylo', 'reply', jsonb_build_object('id', m.id, 'from_id', m.from_id, 'text', left(coalesce(m.body, ''), 140))) end
  );
  if new.reporter is not null then
    perform push_send(array[new.reporter], 'Your bug is fixed', new.title, '/rooms', 'bug-' || new.id);
  end if;
  return new;
end $$;
drop trigger if exists mylo_bugs_fixed on public.mylo_bugs;
create trigger mylo_bugs_fixed after update of status on public.mylo_bugs for each row execute function public.bug_fixed_reply();

-- Every 10 minutes, ask the mylo function to sync closed issues.
create or replace function public.bugs_sync() returns void
language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  if not exists (select 1 from mylo_bugs where status in ('new', 'fixing')) then return; end if;
  select hook_secret into s from push_config where id = 1;
  perform net.http_post(
    url := 'https://bjenyxrxbfgphnbncnwv.supabase.co/functions/v1/mylo',
    -- The public anon key only gets past the gateway; the hook secret is what the function checks.
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJqZW55eHJ4YmZncGhuYm5jbnd2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ3ODg2MjksImV4cCI6MjEwMDM2NDYyOX0.hDr4ehJO_tZo7VXYh3Njfm6Ig0rDlYBDtDWasOecfmM'),
    body := jsonb_build_object('mode', 'sync_bugs', 'secret', s)
  );
end $$;
revoke all on function public.bugs_sync() from public, anon, authenticated;
select cron.unschedule('mylo-bugs-sync') where exists (select 1 from cron.job where jobname = 'mylo-bugs-sync');
select cron.schedule('mylo-bugs-sync', '*/10 * * * *', 'select public.bugs_sync()');
