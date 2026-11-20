-- Index the composite foreign keys (Supabase performance advisor). They replace the
-- user-only indexes: queries reach entries and sets through their parent, not by user alone.
drop index public.exercise_entries_user;
drop index public.sets_user;
create index exercise_entries_workout_user on public.exercise_entries (workout_id, user_id);
create index sets_entry_user on public.sets (entry_id, user_id);
