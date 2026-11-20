// Everything that talks to the database goes through this file.
// Saving: a workout is first put in a small queue on the phone, then sent with save_workout.
// The phone makes the workout id, so sending the same workout twice never creates a duplicate.
import { supabase } from './supabase'
import { parseLines, type ParsedEntry, type ParsedSet } from './parser'

export interface SetRow extends ParsedSet {
  position: number
}
export interface EntryRow {
  id: string
  position: number
  name: string
  side: 'R' | 'L' | 'both' | null
  note: string | null
  copied_from: string | null
  raw_line: string
  sets: SetRow[]
}
export interface WorkoutRow {
  id: string
  performed_on: string
  type: string
  original_text: string
  updated_at: string
  exercise_entries?: EntryRow[]
}

export interface WorkoutPayload {
  id: string
  performed_on: string
  type: string
  original_text: string
  entries: Array<{
    name: string
    side: 'R' | 'L' | 'both' | null
    note: string | null
    copied_from: string | null
    raw_line: string
    sets: ParsedSet[]
  }>
}

export function buildPayload(id: string, performedOn: string, type: string, text: string): WorkoutPayload {
  const entries = parseLines(text)
    .filter((l): l is ParsedEntry => l.kind === 'exercise')
    .map((e) => ({
      name: e.name.slice(0, 120),
      side: e.side,
      note: e.note?.slice(0, 500) ?? null,
      copied_from: e.copiedFrom?.slice(0, 120) ?? null,
      raw_line: e.raw.slice(0, 1000),
      sets: e.sets,
    }))
  return { id, performed_on: performedOn, type: type.trim().slice(0, 80), original_text: text, entries }
}

// ---------- queue on the phone ----------

const QUEUE_KEY = 'nabd-queue'

function readQueue(): WorkoutPayload[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]')
  } catch {
    return []
  }
}
function writeQueue(q: WorkoutPayload[]) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(q))
  window.dispatchEvent(new Event('nabd-queue'))
}

export function pendingWorkouts(): WorkoutPayload[] {
  return readQueue()
}

let flushing: Promise<void> | null = null

/** Sends queued workouts in order. Stops at the first network failure and keeps the rest. */
export function flushQueue(): Promise<void> {
  if (flushing) return flushing
  flushing = (async () => {
    for (const item of readQueue()) {
      const { error } = await supabase.rpc('save_workout', { p: item })
      if (error) {
        // Keep the workout on network, sign-in or server trouble and try again later.
        // Only a definite data error (bad value, broken rule) is dropped, otherwise one bad
        // workout would block every later one. Its text is still in the phone's last draft.
        if (!isDataError(error)) break
        console.error('save_workout rejected', error)
        rejected.push(item)
      }
      writeQueue(readQueue().filter((q) => q.id !== item.id))
    }
  })().finally(() => {
    flushing = null
  })
  return flushing
}

/** Workouts the server refused this session (shown to the user so nothing disappears silently). */
export const rejected: WorkoutPayload[] = []

function isDataError(error: { code?: string }): boolean {
  return !!error.code && /^(P0001|22|23)/.test(error.code)
}

/** Returns true when the workout reached the server, false when it waits in the queue. */
export async function saveWorkout(payload: WorkoutPayload): Promise<boolean> {
  writeQueue([...readQueue().filter((q) => q.id !== payload.id), payload])
  await flushQueue()
  if (rejected.some((r) => r.id === payload.id)) throw new Error('The server refused this workout. Check the numbers and try again.')
  return !readQueue().some((q) => q.id === payload.id)
}

// ---------- reading ----------

const DETAIL = 'id, performed_on, type, original_text, updated_at, exercise_entries(id, position, name, side, note, copied_from, raw_line, sets(position, weight_kg, reps, pulses, duration_min, distance_km, steps, level, incline, speed))'

export async function listWorkouts(limit = 200): Promise<WorkoutRow[]> {
  const { data, error } = await supabase
    .from('workouts')
    .select('id, performed_on, type, original_text, updated_at, exercise_entries(count)')
    .order('performed_on', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data as unknown as WorkoutRow[]
}

export async function getWorkout(id: string): Promise<WorkoutRow | null> {
  const { data, error } = await supabase.from('workouts').select(DETAIL).eq('id', id).maybeSingle()
  if (error) throw error
  return data as WorkoutRow | null
}

export async function lastOfType(type: string, before?: string): Promise<WorkoutRow | null> {
  let q = supabase.from('workouts').select('id, performed_on, type, original_text, updated_at').eq('type', type.trim())
  if (before) q = q.neq('id', before)
  const { data, error } = await q.order('performed_on', { ascending: false }).limit(1).maybeSingle()
  if (error) throw error
  return data as WorkoutRow | null
}

/** Workout names used before, most recent first. */
export async function knownTypes(): Promise<string[]> {
  const { data, error } = await supabase.from('workouts').select('type, performed_on').order('performed_on', { ascending: false }).limit(300)
  if (error) throw error
  return [...new Set((data ?? []).map((r) => r.type as string))]
}

export async function deleteWorkout(id: string): Promise<void> {
  writeQueue(readQueue().filter((q) => q.id !== id))
  const { error } = await supabase.from('workouts').delete().eq('id', id)
  if (error) throw error
}

// ---------- CSV export ----------

const CSV_COLUMNS = ['date', 'workout', 'exercise', 'side', 'set', 'weight_kg', 'reps', 'pulses', 'duration_min', 'distance_km', 'steps', 'level', 'incline', 'speed', 'note', 'original_line'] as const

function csvCell(v: unknown): string {
  if (v == null) return ''
  const s = String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(workouts: WorkoutRow[]): string {
  const rows: string[] = [CSV_COLUMNS.join(',')]
  for (const w of workouts) {
    const entries = [...(w.exercise_entries ?? [])].sort((a, b) => a.position - b.position)
    for (const e of entries) {
      const sets = [...e.sets].sort((a, b) => a.position - b.position)
      const list: Array<SetRow | null> = sets.length ? sets : [null]
      list.forEach((s, i) => {
        rows.push(
          [w.performed_on, w.type, e.name, e.side, s ? i + 1 : '', s?.weight_kg, s?.reps, s?.pulses, s?.duration_min, s?.distance_km, s?.steps, s?.level, s?.incline, s?.speed, e.note, e.raw_line]
            .map(csvCell)
            .join(','),
        )
      })
    }
  }
  // BOM so Excel opens Arabic text correctly
  return '﻿' + rows.join('\r\n') + '\r\n'
}

export async function exportAll(): Promise<string> {
  const all: WorkoutRow[] = []
  for (let from = 0; ; from += 500) {
    const { data, error } = await supabase.from('workouts').select(DETAIL).order('performed_on').range(from, from + 499)
    if (error) throw error
    all.push(...((data ?? []) as WorkoutRow[]))
    if (!data || data.length < 500) break
  }
  return toCsv(all)
}
