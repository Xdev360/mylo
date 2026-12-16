-- Vibe: new posts arrive live (realtime), and the people who can see them
-- get a notification.
do $$ begin
  begin alter publication supabase_realtime add table public.vibe_posts; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.vibe_reactions; exception when duplicate_object then null; end;
end $$;

create or replace function public.push_on_vibe_post() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_who uuid[]; v_handle text;
begin
  select coalesce('@' || username, display_name, 'Someone') into v_handle from profiles where id = new.author;
  select array_agg(p.id) into v_who from (
    select id from profiles where id <> new.author and can_see(id, new.author) limit 300
  ) p;
  if v_who is null then return new; end if;
  begin
    perform push_send(v_who, v_handle || ' posted on Vibe',
      case new.kind when 'photo' then coalesce(nullif(left(new.text, 120), ''), 'New photo') else left(coalesce(new.text, ''), 140) end,
      '/feed/' || new.id, 'vibe-' || new.author);
  exception when others then null;
  end;
  return new;
end $$;
drop trigger if exists push_on_vibe_post on public.vibe_posts;
create trigger push_on_vibe_post after insert on public.vibe_posts for each row execute function public.push_on_vibe_post();
select 'ok' as done;
