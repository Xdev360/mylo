-- Old Mylo integrations the launch app does not use (all tables were empty).
select cron.unschedule('mylo-telegram-reminders');
select cron.unschedule('mylo-whatsapp-reminders');
delete from cron.job_run_details where start_time < now() - interval '2 days';
select cron.schedule('mylo-clean-cron-logs', '17 3 * * *', $$delete from cron.job_run_details where start_time < now() - interval '3 days'$$);
drop function if exists public.my_telegram_status, public.my_whatsapp_status, public.my_notion_status, public.my_google_calendar_status;
drop table if exists public.telegram_reminder_log, public.telegram_link_codes, public.telegram_accounts, public.whatsapp_reminder_log, public.whatsapp_link_codes, public.whatsapp_accounts, public.mylo_reminders, public.notion_accounts, public.google_calendar_events, public.google_calendar_accounts;
