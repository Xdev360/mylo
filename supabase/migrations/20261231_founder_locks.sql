-- Mylo, 29 Dec: apps that are not out yet are for the founders only. Sets who
-- can use each app; nobody's entries are touched. Safe to re-run.
insert into public.app_releases (app, state) values
  ('milestones', 'soon'), ('journal', 'soon'), ('lift', 'soon'), ('comics', 'soon'), ('resub', 'soon'), ('photo', 'soon'),
  ('visits', 'soon'), ('widgets', 'soon'), ('stride', 'phone'), ('focus', 'phone'), ('wake', 'phone')
on conflict (app) do update set state = excluded.state, changed_at = now();
select app, state from public.app_releases order by app;
