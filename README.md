# Nabd · نبض

Workout notes that turn into sets. Type your workout the way you would in a phone note, and Nabd reads the exercises, weights, reps, sets, pulses and cardio out of it. Arabic and English, right-to-left, installable on iPhone and Android from the browser.

```
Hip thrusts - 20 KGs with 10 reps 3 sets with 6 pulses
  → 20 kg × 10 · +6 pulses × 3 sets

Abductions - 10 reps at 9 KGs and 15 reps at 20 KGs and 6 pulses twice
  → 9 kg × 10 · 20 kg × 15 +6 pulses, repeated twice

Kick backs L - same as R
  → copies the sets of "Kick backs R"

Treadmill 2.4 KM incline 5 speed 5.5 25 mins
  → 2.4 km · 25 min · incline 5 · speed 5.5
```

**Status:** early. Used daily by its first user. Phase 1 below is built; the rest is planned.

## Features

- [x] Log a workout as free text; each line is shown as sets while you type
- [x] "Start from last Lower body": copy the previous workout of the same name and change only the numbers
- [x] Date defaults to today and can be changed (for a forgotten workout)
- [x] Bring in old notes: paste a whole phone note; every dated line starts a workout; already-saved ones are skipped
- [x] History by month; tap a workout to edit or delete it
- [x] Download everything as CSV (opens in Excel, Arabic included)
- [x] Works with a bad connection: a workout is kept on the phone and sent when online, never twice
- [x] Sign in with Google or a 6-digit email code
- [x] Arabic and English, right-to-left layout, follows the phone's light or dark mode
- [ ] Progress: last result next to each exercise, personal bests, charts, weekly summary
- [ ] Starter plan, weekly goal and reminders for beginners training at home
- [ ] Training together (opt-in): see only whether your partner trained this week
- [ ] Body weight and measurements; meals (later)

## How it works

**Reading the notes** ([`src/lib/parser.ts`](src/lib/parser.ts)). Every number in a note carries a unit word after it (`KGs`, `reps`, `sets`/`rounds`/`twice`, `pulses`, `km`, `mins`, `steps`) or a label before it (`level`, `incline`, `speed`). The parser turns each line into tokens, then groups them into sets: a second weight or a second rep count starts a new set, a set count multiplies the current set, a weight carries forward to the following sets, and a final "twice" with several sets repeats the whole sequence. "Same as R" or "same as triceps" copies the sets of another line, even one written later. Words it cannot read stay as the line's note, lines without numbers become notes, and the original text is always saved, so nothing typed is lost. Arabic words and Arabic digits work too.

**Keeping each person's data private** ([`supabase/migrations`](supabase/migrations)). Postgres row level security: every table has a `user_id`, and one policy per table allows a signed-in user to read and change only rows where `user_id = auth.uid()`. Entries and sets point to their parent through a composite foreign key `(parent_id, user_id)`, so a row can never be attached to someone else's workout. Default grants are revoked first; visitors who are not signed in can read nothing. These rules are tested in [`tests/db`](tests/db) against a real Postgres (PGlite).

**Saving safely.** The phone creates the workout id. A workout goes into a small queue on the phone, then to one database function, `save_workout`, which replaces the workout and its sets in a single transaction. Sending it again after a lost connection updates the same workout instead of creating a copy.

## Stack

React 19 + TypeScript + Vite, installable PWA (vite-plugin-pwa) · Supabase (Postgres 17, Auth) · Cloudflare Pages · Vitest and node:test with PGlite · GitHub Actions (CI, keep-alive, encrypted nightly backup).

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # parser, translations, database rules
npm run build
```

The app points to its Supabase project by default (`src/lib/supabase.ts`); the URL and publishable key are public by design. To use your own project, apply `supabase/migrations` in order and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` (see `.env.example`).

## Privacy

See [`public/privacy.html`](public/privacy.html). No trackers, no analytics, no ads.

## Credits

Product designed and directed by Tariq Sharia; code written with AI assistance and reviewed by him.

## License

MIT
