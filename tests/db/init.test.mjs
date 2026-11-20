// Runs the real migration in PGlite with a small fake of Supabase's auth schema,
// then checks that users cannot see or touch each other's data.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const W1 = '11111111-1111-1111-1111-111111111111';

async function setup() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    insert into auth.users values ('${A}'), ('${B}');
  `);
  for (const f of readdirSync(new URL('../../supabase/migrations/', import.meta.url)).sort())
    await db.exec(readFileSync(new URL('../../supabase/migrations/' + f, import.meta.url), 'utf8'));
  return db;
}

async function as(db, user, sql, params = []) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${user}', false);`);
  try { return await db.query(sql, params); } finally { await db.exec('reset role;'); }
}

const workout = {
  id: W1, performed_on: '2026-10-22', type: 'Lower body',
  original_text: 'Hip thrusts - 20 KGs with 10 reps 3 sets with 6 pulses',
  entries: [{ name: 'Hip thrusts', raw_line: 'Hip thrusts - 20 KGs with 10 reps 3 sets with 6 pulses',
    sets: [1, 2, 3].map(() => ({ weight_kg: 20, reps: 10, pulses: 6 })) }],
};

test('owner saves a workout and reads it back', async () => {
  const db = await setup();
  await as(db, A, 'select public.save_workout($1)', [workout]);
  const r = await as(db, A, 'select count(*)::int n from public.sets');
  assert.equal(r.rows[0].n, 3);
});

test('saving the same workout again replaces it (no duplicates)', async () => {
  const db = await setup();
  await as(db, A, 'select public.save_workout($1)', [workout]);
  await as(db, A, 'select public.save_workout($1)', [{ ...workout, entries: [{ ...workout.entries[0], sets: [{ weight_kg: 20, reps: 10 }] }] }]);
  const r = await as(db, A, 'select count(*)::int n, max(weight_kg)::int w from public.sets');
  assert.deepEqual(r.rows[0], { n: 1, w: 20 });
  const w = await as(db, A, 'select count(*)::int n from public.workouts');
  assert.equal(w.rows[0].n, 1);
});

test('another user sees nothing and cannot overwrite', async () => {
  const db = await setup();
  await as(db, A, 'select public.save_workout($1)', [workout]);
  for (const t of ['workouts', 'exercise_entries', 'sets']) {
    const r = await as(db, B, `select count(*)::int n from public.${t}`);
    assert.equal(r.rows[0].n, 0, t);
  }
  await assert.rejects(as(db, B, 'select public.save_workout($1)', [{ ...workout, type: 'hacked' }]));
  const r = await as(db, A, 'select type from public.workouts');
  assert.equal(r.rows[0].type, 'Lower body');
});

test('cannot attach an entry to another user\'s workout', async () => {
  const db = await setup();
  await as(db, A, 'select public.save_workout($1)', [workout]);
  await assert.rejects(as(db, B,
    `insert into public.exercise_entries (workout_id, position, name) values ($1, 9, 'x')`, [W1]));
});

test('anonymous visitors get nothing', async () => {
  const db = await setup();
  await db.exec(`set role anon;`);
  await assert.rejects(db.query('select * from public.workouts'));
  await assert.rejects(db.query(`select public.save_workout('{}'::jsonb)`));
  await db.exec('reset role;');
});

test('a set must contain something', async () => {
  const db = await setup();
  await assert.rejects(as(db, A, 'select public.save_workout($1)',
    [{ ...workout, entries: [{ name: 'x', sets: [{ weight_kg: 5 }] }] }]));
});

test('anonymous visitors may call keepalive() and still read nothing', async () => {
  const db = await setup();
  await db.exec(`set role anon;`);
  const r = await db.query('select public.keepalive() as ok');
  assert.equal(r.rows[0].ok, true);
  await assert.rejects(db.query('select * from public.sets'));
  await db.exec('reset role;');
});
