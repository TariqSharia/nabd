-- Nabd: first schema. Workouts, the exercises in them, and their sets.
-- Rule: every row belongs to one user; nobody can read or change another user's rows.

-- Supabase gives anon/authenticated broad default access in public: take it all away first,
-- then grant only what the app needs (lesson from Namliyeh).
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated, public;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated, public;

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- One workout = one day's session ("Lower body - 22 October").
create table public.workouts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  performed_on  date not null default current_date,
  type          text not null check (char_length(type) between 1 and 80),
  -- Her original text is always kept, so nothing is lost if the parser misreads a line.
  original_text text not null default '' check (char_length(original_text) <= 20000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, user_id) -- target for the composite foreign key below
);
create index workouts_user_date on public.workouts (user_id, performed_on desc);
create index workouts_user_type_date on public.workouts (user_id, type, performed_on desc);
create trigger workouts_touch before update on public.workouts
  for each row execute function public.touch_updated_at();

-- One line of her note ("Hip thrusts - 18 KGs with 8 reps 3 sets with 8 pulses").
create table public.exercise_entries (
  id          uuid primary key default gen_random_uuid(),
  workout_id  uuid not null,
  user_id     uuid not null default auth.uid(),
  position    smallint not null check (position >= 0),
  name        text not null check (char_length(name) between 1 and 120),
  side        text check (side in ('R', 'L', 'both')),
  note        text check (char_length(note) <= 500),
  copied_from text check (char_length(copied_from) <= 120), -- "same as R" -> 'R'
  raw_line    text not null default '' check (char_length(raw_line) <= 1000),
  -- Composite key: an entry can only hang under a workout of the SAME user.
  foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete cascade,
  unique (id, user_id),
  unique (workout_id, position)
);
create index exercise_entries_user on public.exercise_entries (user_id);

-- One set. "3 sets" is stored as 3 rows, so charts and bests are simple sums and maxes.
create table public.sets (
  id           uuid primary key default gen_random_uuid(),
  entry_id     uuid not null,
  user_id      uuid not null default auth.uid(),
  position     smallint not null check (position >= 0),
  weight_kg    numeric(6,2) check (weight_kg >= 0),   -- null = bodyweight ("no weights")
  reps         smallint check (reps > 0),
  pulses       smallint check (pulses > 0),
  duration_min numeric(6,2) check (duration_min > 0),
  distance_km  numeric(7,3) check (distance_km > 0),
  steps        integer check (steps > 0),
  level        numeric(5,1) check (level >= 0),
  incline      numeric(5,1),
  speed        numeric(5,1) check (speed >= 0),
  foreign key (entry_id, user_id) references public.exercise_entries (id, user_id) on delete cascade,
  unique (entry_id, position),
  -- A set must say something: reps, time, distance or steps.
  check (reps is not null or duration_min is not null or distance_km is not null or steps is not null)
);
create index sets_user on public.sets (user_id);

-- Row level security: each user sees and changes only their own rows.
alter table public.workouts enable row level security;
alter table public.exercise_entries enable row level security;
alter table public.sets enable row level security;

create policy own_rows on public.workouts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.exercise_entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.sets for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.workouts, public.exercise_entries, public.sets to authenticated;

-- Save a whole workout in ONE transaction. The phone makes the workout id, so sending the same
-- workout again after a lost connection updates it instead of making a duplicate.
-- Runs as the caller (security invoker), so the policies above still apply.
create or replace function public.save_workout(p jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  w_id uuid := (p->>'id')::uuid;
  e jsonb; s jsonb;
  e_id uuid;
  e_pos int := 0; s_pos int;
begin
  if w_id is null then raise exception 'workout id is required'; end if;

  insert into public.workouts (id, performed_on, type, original_text)
  values (w_id, coalesce((p->>'performed_on')::date, current_date), p->>'type', coalesce(p->>'original_text', ''))
  on conflict (id) do update
    set performed_on = excluded.performed_on, type = excluded.type, original_text = excluded.original_text
    where public.workouts.user_id = (select auth.uid());
  if not found then raise exception 'workout not found'; end if;

  delete from public.exercise_entries where workout_id = w_id; -- sets go with them (cascade)

  for e in select * from jsonb_array_elements(coalesce(p->'entries', '[]'::jsonb)) loop
    insert into public.exercise_entries (workout_id, position, name, side, note, copied_from, raw_line)
    values (w_id, e_pos, e->>'name', e->>'side', e->>'note', e->>'copied_from', coalesce(e->>'raw_line', ''))
    returning id into e_id;
    e_pos := e_pos + 1;
    s_pos := 0;
    for s in select * from jsonb_array_elements(coalesce(e->'sets', '[]'::jsonb)) loop
      insert into public.sets (entry_id, position, weight_kg, reps, pulses, duration_min, distance_km, steps, level, incline, speed)
      values (e_id, s_pos, (s->>'weight_kg')::numeric, (s->>'reps')::smallint, (s->>'pulses')::smallint,
              (s->>'duration_min')::numeric, (s->>'distance_km')::numeric, (s->>'steps')::int,
              (s->>'level')::numeric, (s->>'incline')::numeric, (s->>'speed')::numeric);
      s_pos := s_pos + 1;
    end loop;
  end loop;
  return w_id;
end $$;

revoke all on function public.save_workout(jsonb) from public, anon;
grant execute on function public.save_workout(jsonb) to authenticated;
revoke all on function public.touch_updated_at() from public, anon, authenticated;
