-- Free Supabase projects pause after 7 days without activity. A daily GitHub Action calls
-- this function so the project stays awake even in weeks nobody logs a workout.
-- It reads nothing and returns true; anon may call it, and only it.
create or replace function public.keepalive() returns boolean
language sql stable security invoker set search_path = '' as $$ select true $$;

revoke all on function public.keepalive() from public;
grant execute on function public.keepalive() to anon, authenticated;
