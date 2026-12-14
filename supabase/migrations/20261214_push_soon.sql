-- Reminders 15 minutes before anything with a time (tasks, goals, systems),
-- as a real phone notification, as well as the one at the time itself.
create or replace function public.push_due() returns void
language plpgsql security definer set search_path = public as $$
declare s record; it record; local timestamp; soon timestamp; pass int; at_ts timestamp; d text; hm text; wd int; kind text; title text; ttl text; body text; tg text;
begin
  for s in select distinct on (user_id) user_id, tz from push_subscriptions order by user_id, created_at desc loop
    local := now() at time zone s.tz;
    for pass in 0..1 loop
      -- pass 0: things due now; pass 1: things due in 15 minutes
      at_ts := local + make_interval(mins => case when pass = 1 then 15 else 0 end);
      d := to_char(at_ts, 'YYYY-MM-DD'); hm := to_char(at_ts, 'HH24:MI'); wd := (extract(isodow from at_ts)::int - 1);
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
        title := coalesce(it.meta->>'title', it.item->>'title', 'Mylo');
        kind := coalesce(it.item->>'kind', 'task');
        if pass = 1 then
          ttl := title || ' starts in 15 minutes';
          body := case kind when 'goal' then 'Your goal starts at ' when 'system' then 'Your system starts at ' else 'Starts at ' end
                  || to_char(at_ts, 'FMHH12:MI') || lower(to_char(at_ts, 'am')) || '. Tap to get ready.';
          tg := 'task-soon-' || it.id;
        else
          ttl := title; body := 'It''s time. Tap to open Today.'; tg := 'task-' || it.id;
        end if;
        perform push_send(array[s.user_id], ttl, body, '/today', tg);
      end loop;
    end loop;
  end loop;
end $$;
revoke all on function public.push_due() from public, anon, authenticated;
