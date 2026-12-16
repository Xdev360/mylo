-- Scheduled games and reminders in a chat: everyone in the room gets a
-- notification 10 minutes before and when it starts (once each).
create table if not exists public.event_pings (
  msg_id uuid not null references public.messages(id) on delete cascade,
  stage text not null,
  sent_at timestamptz not null default now(),
  primary key (msg_id, stage)
);
alter table public.event_pings enable row level security;

create or replace function public.push_events_due() returns void
language plpgsql security definer set search_path = public as $$
declare e record; r rooms%rowtype; space rooms%rowtype; who uuid[]; v_at timestamptz; v_stage text; name text; url text;
begin
  for e in
    select m.id, m.room_id, m.from_id, m.payload->'event' as ev from messages m
     where m.payload ? 'event' and not (m.payload ? 'msg_kind')
       and (m.payload->'event'->>'at')::timestamptz between now() - interval '5 minutes' and now() + interval '11 minutes'
       and m.created_at > now() - interval '60 days'
  loop
    v_at := (e.ev->>'at')::timestamptz;
    v_stage := case when v_at <= now() then 'now' when v_at <= now() + interval '10 minutes' then 'soon' else null end;
    continue when v_stage is null;
    continue when exists (select 1 from event_pings p where p.msg_id = e.id and p.stage = v_stage);
    -- Deleted by its host: no reminder.
    continue when exists (select 1 from messages d where d.room_id = e.room_id and d.payload->>'msg_kind' = 'msgdel' and d.payload->>'ref' = e.id::text and d.from_id = e.from_id);
    insert into event_pings (msg_id, stage) values (e.id, v_stage) on conflict do nothing;
    select * into r from rooms where id = e.room_id;
    if r.parent_room_id is not null then select * into space from rooms where id = r.parent_room_id; else space := null; end if;
    select array_agg(distinct m.user_id) into who from room_members m
     where m.archived_at is null and (m.room_id = e.room_id or (r.kind = 'group' and m.room_id = r.parent_room_id));
    continue when who is null;
    name := case when e.ev->>'game' = 'reminder' then coalesce(nullif(e.ev->>'title', ''), 'Reminder')
                 when e.ev->>'game' in ('any', '') then 'Game night'
                 else initcap(case e.ev->>'game' when 'rush' then 'Colour Rush' else e.ev->>'game' end) end;
    url := '/chats/' || coalesce(case when r.kind = 'group' then r.parent_room_id end, r.id)::text
           || case when e.ev->>'game' not in ('reminder') and v_stage = 'now' then '?play=' || case when e.ev->>'game' in ('any', '') then 'chance' else e.ev->>'game' end else '' end;
    perform push_send(who, coalesce(space.title, r.title, 'Mylo'),
      case when v_stage = 'soon' then name || ' starts in 10 minutes. Get ready.' else name || ' is starting now. Tap to join.' end,
      url, 'event-' || e.id || '-' || v_stage);
  end loop;
end $$;
revoke all on function public.push_events_due() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'mylo-events-due';
select cron.schedule('mylo-events-due', '* * * * *', 'select public.push_events_due()');
select 'ok' as done;
