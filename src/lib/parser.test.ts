// Fixtures are invented in the style of real phone notes; no real user data lives in this repo.
import { describe, expect, it } from 'vitest'
import { findDate, parseLine, parseLines, parseNote, type ParsedEntry } from './parser'

const entry = (line: string) => {
  const p = parseLine(line)
  if (!p || p.kind !== 'exercise') throw new Error('expected an exercise: ' + line)
  return p
}
const shape = (e: ParsedEntry) => e.sets.map((s) => [s.weight_kg, s.reps ?? null, s.pulses ?? null])

describe('one line', () => {
  it('weight, reps, sets and pulses', () => {
    const e = entry('- Leg press - 30 KGs with 10 reps 3 sets with 6 pulses')
    expect(e.name).toBe('Leg press')
    expect(shape(e)).toEqual([[30, 10, 6], [30, 10, 6], [30, 10, 6]])
  })

  it('different weight per set ("reps at KGs and ...")', () => {
    const e = entry('Glute kickbacks - 10 reps at 7 KGs and 14 reps at 20 KGs')
    expect(shape(e)).toEqual([[7, 10, null], [20, 14, null]])
  })

  it('a final "twice" repeats the whole sequence', () => {
    const e = entry('Hip abduction - glutes 10 reps at 9 KGs and 15 reps at 20 KGs and 6 pulses twice')
    expect(e.note).toBe('glutes')
    expect(shape(e)).toEqual([[9, 10, null], [20, 15, 6], [9, 10, null], [20, 15, 6]])
  })

  it('"15 KGs with 14 reps and 22KGs 6 reps": two sets, numbers glued to units', () => {
    const e = entry('Squat - 15 KGs with 14 reps and 22KGs 6 reps with 8 pulses')
    expect(shape(e)).toEqual([[15, 14, null], [22, 6, 8]])
  })

  it('weight carries forward to later sets without a weight', () => {
    const e = entry('Lunges L - 4 KGs 10 reps 2 rounds 6 reps and 6 pulses')
    expect(e.side).toBe('L')
    expect(shape(e)).toEqual([[4, 10, null], [4, 10, null], [4, 6, 6]])
  })

  it('no dash: name ends at the first number', () => {
    const e = entry('Russian twists with ball 16 reps 2 sets')
    expect(e.name).toBe('Russian twists with ball')
    expect(shape(e)).toEqual([[null, 16, null], [null, 16, null]])
  })

  it('bodyweight, also with a typo, and both sides', () => {
    const e = entry('Side raises R & L - no weights 15 rep')
    expect(e.side).toBe('both')
    expect(e.bodyweight).toBe(true)
    expect(shape(e)).toEqual([[null, 15, null]])
    expect(entry('Push ups - bo weights 10 reps').bodyweight).toBe(true)
  })

  it('cardio: distance, time, incline, speed with decimals', () => {
    const e = entry('Treadmill 2.4 KM incline 6 speed 5.5 25 mins')
    expect(e.sets).toEqual([{ weight_kg: null, distance_km: 2.4, incline: 6, speed: 5.5, duration_min: 25 }])
  })

  it('cardio: steps and "resistance level"', () => {
    const e = entry('Stair climber 200 steps resistance level 7')
    expect(e.sets).toEqual([{ weight_kg: null, steps: 200, level: 7 }])
  })

  it('sets x reps shorthand', () => {
    expect(shape(entry('Plank taps 3x12'))).toEqual([[null, 12, null], [null, 12, null], [null, 12, null]])
  })

  it('a line without numbers is a note, not an exercise', () => {
    expect(parseLine('- NO STRETCHING TODAY')).toEqual({ kind: 'note', raw: '- NO STRETCHING TODAY', text: 'NO STRETCHING TODAY' })
  })

  it('keeps words it cannot read as the note', () => {
    expect(entry('Wall sit 40 reps 2 sets on the yoga mat and without').note).toBe('yoga mat and without')
  })

  it('Arabic words and Arabic digits', () => {
    const e = entry('سكوات - ١٥ كغ ١٢ عدة ٣ جولات')
    expect(e.name).toBe('سكوات')
    expect(shape(e)).toEqual([[15, 12, null], [15, 12, null], [15, 12, null]])
    expect(entry('مشي ٢٫٥ كم ٣٠ دقيقة').sets).toEqual([{ weight_kg: null, distance_km: 2.5, duration_min: 30 }])
  })
})

describe('"same as"', () => {
  it('copies the other side, even when it comes later', () => {
    const lines = parseLines(['Step ups R - same as L', 'Step ups L - 6 KGs 10 reps 2 sets'].join('\n'))
    const r = lines[0] as ParsedEntry
    expect(r.side).toBe('R')
    expect(r.copiedFrom).toBe('L')
    expect(shape(r)).toEqual([[6, 10, null], [6, 10, null]])
  })

  it('copies another exercise by name and keeps the note', () => {
    const lines = parseLines(['Hamstring curl - 12 KGs 14 reps', 'Leg extension - quads same as hamstring curl'].join('\n'))
    const e = lines[1] as ParsedEntry
    expect(e.note).toBe('quads')
    expect(shape(e)).toEqual([[12, 14, null]])
  })
})

describe('whole note import', () => {
  const note = [
    'My gym log',
    'Legs - 3 november',
    '- Leg press - 30 KGs 10 reps 2 sets',
    '- NO CARDIO',
    'Arms & Abs Nov 5:',
    '- Curls - 6 KGs 12 reps',
    '- Treadmill 1.5 KM 12 mins',
  ].join('\n')

  it('splits by dated headers and reads the type', () => {
    const ws = parseNote(note, new Date('2026-11-20'))
    expect(ws.map((w) => [w.date, w.type, w.lines.length])).toEqual([
      ['2026-11-03', 'Legs', 2],
      ['2026-11-05', 'Arms & Abs', 2],
    ])
  })

  it('a date without a year never lands in the future', () => {
    expect(findDate('Upper body - 28 december', new Date('2026-01-05'))?.date).toBe('2025-12-28')
    expect(findDate('Upper body - 2 january', new Date('2026-01-05'))?.date).toBe('2026-01-02')
  })
})
