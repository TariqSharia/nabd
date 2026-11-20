// Reads workout notes written the way people type them in a phone note, e.g.
//   "Hip thrusts - 20 KGs with 10 reps 3 sets with 6 pulses"
//   "Abductions - 10 reps at 9 KGs and 15 reps at 20 KGs and 6 pulses twice"
//   "Cable kick backs L - same as R"
//   "Treadmill 2.4 KM incline 5 speed 5.5 25 mins"
// Rule of thumb: every number carries a unit word (KGs, reps, sets, pulses, km, mins, steps)
// or a label before it (level, incline, speed). Anything we cannot read stays as a note,
// and the original line is always kept, so nothing typed is ever lost.

export type Side = 'R' | 'L' | 'both'

export interface ParsedSet {
  weight_kg: number | null // null = bodyweight / no weight given
  reps?: number
  pulses?: number
  duration_min?: number
  distance_km?: number
  steps?: number
  level?: number
  incline?: number
  speed?: number
}

export interface ParsedEntry {
  kind: 'exercise'
  raw: string
  name: string
  side: Side | null
  note: string | null
  copiedFrom: string | null // "same as R" -> "R"; resolved into sets by parseWorkoutLines
  bodyweight: boolean
  sets: ParsedSet[]
  /** false when numbers were found but some could not be turned into sets */
  complete: boolean
}

export interface ParsedNoteLine {
  kind: 'note'
  raw: string
  text: string
}

export type ParsedLine = ParsedEntry | ParsedNoteLine

export interface ParsedWorkout {
  date: string | null // YYYY-MM-DD
  type: string
  header: string
  lines: ParsedLine[]
  text: string // the exercise lines as typed, for original_text
}

// ---------- normalising ----------

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩'
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹'

export function normalise(s: string): string {
  let out = ''
  for (const ch of s) {
    const a = ARABIC_DIGITS.indexOf(ch)
    const p = PERSIAN_DIGITS.indexOf(ch)
    if (a >= 0) out += String(a)
    else if (p >= 0) out += String(p)
    else if (ch === '٫') out += '.'
    else if (ch === '×' || ch === '✕') out += 'x'
    else if (ch === '’' || ch === '‘') out += "'"
    else out += ch
  }
  return out.replace(/\s+/g, ' ').trim()
}

const BULLET = /^\s*(?:[-–—•*·▪●◦]|\d+[.)])\s+/

function stripBullet(line: string): string {
  return line.replace(BULLET, '').trim()
}

// ---------- vocabulary (English + Arabic) ----------

type Unit = 'kg' | 'reps' | 'pulses' | 'sets' | 'steps' | 'km' | 'min'

const UNIT_WORDS: Array<[RegExp, Unit]> = [
  [/^(?:kgs?|kilos?|kilograms?|كغ|كجم|كيلو(?:غرام)?)$/i, 'kg'],
  [/^(?:reps?|repetitions?|times|عدات|عدة|عدّة|تكرار(?:ات)?|مرات|مرة)$/i, 'reps'],
  [/^(?:pulses?|نبضات|نبضة|نبض)$/i, 'pulses'],
  [/^(?:sets?|rounds?|جولات|جولة|مجموعات|مجموعة|سيتات|سيت)$/i, 'sets'],
  [/^(?:steps?|خطوات|خطوة)$/i, 'steps'],
  [/^(?:km|kms|kilometers?|kilometres?|كم)$/i, 'km'],
  [/^(?:mins?|minutes?|m|دقائق|دقيقة|دقايق|د)$/i, 'min'],
]

type Label = 'level' | 'incline' | 'speed'
const LABEL_WORDS: Array<[RegExp, Label]> = [
  [/^(?:level|lvl|resistance|مستوى|مقاومة)$/i, 'level'],
  [/^(?:incline|ميلان|ميل)$/i, 'incline'],
  [/^(?:speed|سرعة)$/i, 'speed'],
]

const REPEAT_WORDS: Array<[RegExp, number]> = [
  [/^twice$/i, 2],
  [/^(?:thrice)$/i, 3],
  [/^(?:مرتين)$/i, 2],
]

const FILLER = /^(?:with|at|and|of|for|on|x|the|a|then|plus|&|,|:|;|-|–|—|\+|مع|على|و|ثم|بـ|ب)$/i

const BODYWEIGHT = /\b(?:no|bo|without|w\/o)\s+weights?\b|\bbody\s*weight\b|بدون\s+(?:وزن|أوزان|اوزان)|وزن\s+الجسم/i

const SAME_AS = /(?:same\s+as|نفس|مثل)\s+(.+)$/i

const NUMBER = /^\d+(?:[.,]\d+)?$/

function num(s: string): number {
  return Number(s.replace(',', '.'))
}

function unitOf(word: string): Unit | null {
  const w = word.replace(/[.,:;]+$/, '')
  for (const [re, u] of UNIT_WORDS) if (re.test(w)) return u
  return null
}

function labelOf(word: string): Label | null {
  const w = word.replace(/[.,:;]+$/, '')
  for (const [re, l] of LABEL_WORDS) if (re.test(w)) return l
  return null
}

function repeatOf(word: string): number | null {
  const w = word.replace(/[.,:;]+$/, '')
  for (const [re, n] of REPEAT_WORDS) if (re.test(w)) return n
  return null
}

// ---------- tokenising the details part ----------

type Token =
  | { t: 'unit'; unit: Unit; value: number }
  | { t: 'label'; label: Label; value: number }
  | { t: 'repeat'; value: number }
  | { t: 'setsxreps'; sets: number; reps: number }
  | { t: 'word'; word: string }

function tokenise(details: string): Token[] {
  // Split "12KGs" -> "12 KGs", "3x10" stays together, "22.5mins" -> "22.5 mins".
  const spaced = details
    .replace(/(\d)\s*[xX]\s*(\d)/g, '$1x$2')
    .replace(/(\d(?:[.,]\d+)?)(?=[^\d\s.,x])/g, '$1 ')
    .replace(/([,;:])/g, ' $1 ')
  const words = spaced.split(' ').filter(Boolean)
  const out: Token[] = []
  for (let i = 0; i < words.length; i++) {
    const w = words[i]
    const sxr = /^(\d+)x(\d+)$/i.exec(w)
    if (sxr) {
      out.push({ t: 'setsxreps', sets: Number(sxr[1]), reps: Number(sxr[2]) })
      continue
    }
    if (NUMBER.test(w)) {
      const next = words[i + 1]
      const unit = next ? unitOf(next) : null
      if (unit) {
        out.push({ t: 'unit', unit, value: num(w) })
        i++
        continue
      }
      // a number after a label: "level 8", "incline 8", "resistance level 8"
      const prev = out[out.length - 1]
      if (prev && prev.t === 'word' && labelOf(prev.word)) {
        out.pop()
        out.push({ t: 'label', label: labelOf(prev.word)!, value: num(w) })
        continue
      }
      out.push({ t: 'word', word: w }) // a bare number we cannot place
      continue
    }
    const rep = repeatOf(w)
    if (rep) {
      out.push({ t: 'repeat', value: rep })
      continue
    }
    // "resistance level 8": drop the first label word, keep the second
    const prev = out[out.length - 1]
    if (labelOf(w) && prev && prev.t === 'word' && labelOf(prev.word)) out.pop()
    out.push({ t: 'word', word: w })
  }
  return out
}

// ---------- grouping tokens into sets ----------

interface Group {
  set: ParsedSet
  count: number | null
  hasWeight: boolean
}

function newGroup(): Group {
  return { set: { weight_kg: null }, count: null, hasWeight: false }
}

const FIELD: Record<Exclude<Unit, 'kg' | 'sets'>, keyof ParsedSet> = {
  reps: 'reps',
  pulses: 'pulses',
  steps: 'steps',
  km: 'distance_km',
  min: 'duration_min',
}

function hasWork(s: ParsedSet): boolean {
  return s.reps != null || s.duration_min != null || s.distance_km != null || s.steps != null
}

interface DetailResult {
  sets: ParsedSet[]
  leftover: string[]
  complete: boolean
}

export function readDetails(details: string, bodyweight: boolean): DetailResult {
  const tokens = tokenise(details)
  const groups: Group[] = []
  let g = newGroup()
  const leftover: string[] = []
  let sawNumber = false
  let lastCountIndex = -1 // token index of the last repeat/sets token
  let tokensAfterLastCount = 0

  const push = () => {
    if (g.hasWeight || Object.keys(g.set).length > 1 || g.count != null) groups.push(g)
    g = newGroup()
  }

  // Words between numbers form note segments: "with yoga block and without" stays readable.
  let segment: string[] = []
  const flushSegment = () => {
    while (segment.length && FILLER.test(segment[0])) segment.shift()
    while (segment.length && FILLER.test(segment[segment.length - 1])) segment.pop()
    if (segment.length) leftover.push(segment.join(' '))
    segment = []
  }

  tokens.forEach((tok, i) => {
    if (tok.t === 'word') {
      if (/^\d/.test(tok.word)) {
        flushSegment()
        leftover.push(tok.word)
        sawNumber = true
      } else if (!labelOf(tok.word)) segment.push(tok.word)
      return
    }
    flushSegment()
    sawNumber = true
    if (lastCountIndex >= 0) tokensAfterLastCount++
    switch (tok.t) {
      case 'unit': {
        if (tok.unit === 'kg') {
          // weight starts a new set if this one already has a weight, or already has
          // its work AND we are past "and"/"with" (e.g. "15 KGs with 14 reps and 22KGs 6 reps")
          if (g.hasWeight || (hasWork(g.set) && g.set.reps != null && precededByAnd(tokens, i))) push()
          g.set.weight_kg = tok.value
          g.hasWeight = true
        } else if (tok.unit === 'sets') {
          if (g.count != null) push()
          g.count = Math.max(1, Math.round(tok.value))
          lastCountIndex = i
          tokensAfterLastCount = 0
        } else {
          const field = FIELD[tok.unit]
          if (g.set[field] != null || (field === 'reps' && g.count != null && g.set.reps != null)) push()
          ;(g.set as unknown as Record<string, number>)[field] = tok.value
        }
        break
      }
      case 'label': {
        if (g.set[tok.label] != null) push()
        g.set[tok.label] = tok.value
        break
      }
      case 'repeat': {
        if (g.count != null) push()
        g.count = tok.value
        lastCountIndex = i
        tokensAfterLastCount = 0
        break
      }
      case 'setsxreps': {
        if (hasWork(g.set)) push()
        g.set.reps = tok.reps
        g.count = tok.sets
        lastCountIndex = i
        tokensAfterLastCount = 0
        break
      }
    }
  })
  flushSegment()
  push()

  // "10 reps at 9 KGs and 15 reps at 20 KGs ... twice": a count at the very end, when it
  // is the only count, repeats the whole sequence, not just the last set.
  const counted = groups.filter((x) => x.count != null)
  const wholeRepeat = groups.length > 1 && counted.length === 1 && groups[groups.length - 1].count != null && tokensAfterLastCount === 0
  const repeatAll = wholeRepeat ? groups[groups.length - 1].count! : 1
  if (wholeRepeat) groups[groups.length - 1].count = null

  // Weight carries forward: "4 KGs 10 reps 2 rounds 6 reps and 6 pulses" -> the 6 reps are at 4 kg.
  let lastWeight: number | null = null
  let complete = true
  const sequence: ParsedSet[] = []
  for (const grp of groups) {
    if (grp.hasWeight) lastWeight = grp.set.weight_kg
    else grp.set.weight_kg = bodyweight ? null : lastWeight
    if (!hasWork(grp.set)) {
      // e.g. only "8 pulses" with nothing before: attach to the previous set if possible
      const prev = sequence[sequence.length - 1]
      if (prev && grp.set.pulses != null && prev.pulses == null) {
        prev.pulses = grp.set.pulses
        continue
      }
      complete = false
      continue
    }
    const n = grp.count ?? 1
    for (let k = 0; k < n; k++) sequence.push({ ...grp.set })
  }
  const sets: ParsedSet[] = []
  for (let r = 0; r < repeatAll; r++) for (const s of sequence) sets.push({ ...s })
  if (leftover.some((w) => /^\d/.test(w))) complete = false
  if (!sawNumber) complete = true
  return { sets: sets.map(clean), leftover: leftover.filter((w) => !/^\d/.test(w)), complete }
}

function precededByAnd(tokens: Token[], i: number): boolean {
  const prev = tokens[i - 1]
  return !!prev && prev.t === 'word' && /^(?:and|then|و|ثم|,)$/i.test(prev.word)
}

function clean(s: ParsedSet): ParsedSet {
  const out: ParsedSet = { weight_kg: s.weight_kg }
  for (const k of ['reps', 'pulses', 'duration_min', 'distance_km', 'steps', 'level', 'incline', 'speed'] as const) {
    if (s[k] != null) out[k] = s[k]
  }
  return out
}

// ---------- one line ----------

const SIDE_AT_END = /\s+(?:(R)\s*(?:&|and|و)\s*(L)|(L)\s*(?:&|and|و)\s*(R)|(R)|(L)|(يمين)|(يسار))$/i

function splitSide(name: string): { name: string; side: Side | null } {
  const m = SIDE_AT_END.exec(name)
  if (!m) return { name, side: null }
  const base = name.slice(0, m.index).trim()
  if ((m[1] && m[2]) || (m[3] && m[4])) return { name: base, side: 'both' }
  if (m[5] || m[7]) return { name: base, side: 'R' }
  return { name: base, side: 'L' }
}

export function parseLine(input: string): ParsedLine | null {
  const raw = input.replace(/\s+$/, '')
  const text = normalise(stripBullet(input))
  if (!text) return null

  // "Name - details" when there is a dash; otherwise the name ends where the first number,
  // "same as" or "no weights" begins: "Dead bugs 12 reps 2 sets".
  let name: string
  let details: string
  const dash = /\s[-–—]\s|\s[-–—]$|:\s/.exec(text)
  if (dash) {
    name = text.slice(0, dash.index).trim()
    details = text.slice(dash.index + dash[0].length).trim()
  } else {
    const cut = /(?:^|\s)(?=\d|same\s+as\b|no\s+weights?\b|bo\s+weights?\b|نفس\s|بدون\s)/i.exec(text)
    name = cut ? text.slice(0, cut.index).trim() : text
    details = cut ? text.slice(cut.index).trim() : ''
  }

  const sameAs = SAME_AS.exec(details) ?? SAME_AS.exec(name)
  let copiedFrom: string | null = null
  if (sameAs) {
    copiedFrom = sameAs[1].trim().replace(/[.:]+$/, '')
    if (SAME_AS.test(details)) details = details.slice(0, details.search(SAME_AS)).trim()
    else name = name.slice(0, name.search(SAME_AS)).trim()
  }

  const bodyweight = BODYWEIGHT.test(details)
  const detailsNoBw = details.replace(BODYWEIGHT, ' ')
  const { sets, leftover, complete } = readDetails(detailsNoBw, bodyweight)

  const hasDigits = /\d/.test(details)
  if (!hasDigits && !copiedFrom && !bodyweight && !/\d/.test(name)) {
    // A line without any numbers ("NO CARDIO", "felt tired today") is a note, not an exercise.
    if (!dash || !details) return { kind: 'note', raw, text }
  }

  const sided = splitSide(name)
  const note = leftover.join(', ').trim()
  return {
    kind: 'exercise',
    raw,
    name: sided.name || name,
    side: sided.side,
    note: note || null,
    copiedFrom,
    bodyweight,
    sets,
    complete,
  }
}

// ---------- several lines: resolve "same as" ----------

function key(s: string): string {
  return normalise(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

export function resolveSameAs(lines: ParsedLine[]): ParsedLine[] {
  const entries = lines.filter((l): l is ParsedEntry => l.kind === 'exercise')
  for (const e of entries) {
    if (!e.copiedFrom || e.sets.length) continue
    const target = e.copiedFrom
    const sideOnly = /^(?:R|L|right|left|يمين|يسار)$/i.test(target)
    let source: ParsedEntry | undefined
    if (sideOnly) {
      const side: Side = /^(?:R|right|يمين)$/i.test(target) ? 'R' : 'L'
      source = entries.find((x) => x !== e && x.side === side && key(x.name) === key(e.name))
    } else {
      const t = key(target)
      source =
        entries.find((x) => x !== e && key(x.name) === t) ??
        entries.find((x) => x !== e && (key(x.name).startsWith(t) || t.startsWith(key(x.name))))
    }
    if (source && source.sets.length) e.sets = source.sets.map((s) => ({ ...s }))
  }
  return lines
}

export function parseLines(text: string): ParsedLine[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => parseLine(l))
    .filter((l): l is ParsedLine => l !== null)
  return resolveSameAs(lines)
}

// ---------- whole notes (import) ----------

const MONTHS: Array<[RegExp, number]> = [
  [/^(?:jan(?:uary)?|يناير|كانون الثاني)$/i, 1],
  [/^(?:feb(?:ruary)?|فبراير|شباط)$/i, 2],
  [/^(?:mar(?:ch)?|مارس|آذار|اذار)$/i, 3],
  [/^(?:apr(?:il)?|أبريل|ابريل|نيسان)$/i, 4],
  [/^(?:may|مايو|أيار|ايار)$/i, 5],
  [/^(?:jun(?:e)?|يونيو|حزيران)$/i, 6],
  [/^(?:jul(?:y)?|يوليو|تموز)$/i, 7],
  [/^(?:aug(?:ust)?|أغسطس|اغسطس|آب|اب)$/i, 8],
  [/^(?:sep(?:t(?:ember)?)?|سبتمبر|أيلول|ايلول)$/i, 9],
  [/^(?:oct(?:ober)?|أكتوبر|اكتوبر|تشرين الأول|تشرين الاول)$/i, 10],
  [/^(?:nov(?:ember)?|نوفمبر|تشرين الثاني)$/i, 11],
  [/^(?:dec(?:ember)?|ديسمبر|كانون الأول|كانون الاول)$/i, 12],
]

const MONTH_ALT =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|يناير|فبراير|مارس|أبريل|ابريل|مايو|يونيو|يوليو|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر|كانون الثاني|شباط|آذار|اذار|نيسان|أيار|ايار|حزيران|تموز|آب|أيلول|ايلول|تشرين الأول|تشرين الاول|تشرين الثاني|كانون الأول|كانون الاول'

const DATE_DM = new RegExp(`(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_ALT})(?:\\s+(\\d{4}))?`, 'i')
const DATE_MD = new RegExp(`(${MONTH_ALT})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?`, 'i')
const DATE_NUM = /(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?/

function monthNumber(word: string): number {
  for (const [re, n] of MONTHS) if (re.test(word.trim())) return n
  return 0
}

function iso(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/** Finds a date in a header line. Without a year, picks the latest date not after `today`. */
export function findDate(line: string, today: Date = new Date()): { date: string; rest: string } | null {
  const text = normalise(line)
  let m = DATE_DM.exec(text)
  let day = 0, month = 0, year = 0, index = -1, length = 0
  if (m) {
    day = Number(m[1]); month = monthNumber(m[2]); year = m[3] ? Number(m[3]) : 0
    index = m.index; length = m[0].length
  } else if ((m = DATE_MD.exec(text))) {
    month = monthNumber(m[1]); day = Number(m[2]); year = m[3] ? Number(m[3]) : 0
    index = m.index; length = m[0].length
  } else if ((m = DATE_NUM.exec(text)) && !/\b(?:kg|reps?|sets?)\b/i.test(text)) {
    day = Number(m[1]); month = Number(m[2]); year = m[3] ? Number(m[3]) : 0
    if (year && year < 100) year += 2000
    index = m.index; length = m[0].length
  } else return null
  if (!month || day < 1 || day > 31 || month > 12) return null
  if (!year) {
    year = today.getFullYear()
    const candidate = new Date(year, month - 1, day)
    if (candidate.getTime() > today.getTime() + 24 * 3600 * 1000) year -= 1
  }
  const rest = (text.slice(0, index) + ' ' + text.slice(index + length))
    .replace(/[\s:–—-]+$/g, '')
    .replace(/^[\s:–—-]+/g, '')
    .replace(/\s[-–—]\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim()
  return { date: iso(year, month, day), rest }
}

function isHeader(line: string): boolean {
  return !BULLET.test(line) && line.trim().length > 0 && findDate(line) !== null
}

/** Splits a whole pasted note into workouts. Each header line with a date starts one. */
export function parseNote(text: string, today: Date = new Date()): ParsedWorkout[] {
  const out: ParsedWorkout[] = []
  let current: { header: string; date: string | null; type: string; body: string[] } | null = null
  const flush = () => {
    if (!current) return
    const body = current.body.join('\n').trim()
    const lines = parseLines(body)
    if (lines.length) out.push({ date: current.date, type: current.type, header: current.header, lines, text: body })
  }
  for (const rawLine of text.split(/\r?\n/)) {
    if (isHeader(rawLine)) {
      flush()
      const found = findDate(rawLine, today)!
      current = { header: rawLine.trim(), date: found.date, type: found.rest || 'Workout', body: [] }
    } else if (current) {
      current.body.push(rawLine)
    }
    // lines before the first dated header (e.g. the note's title) are skipped
  }
  flush()
  return out
}

/** Short human summary of a set, for chips: "18 kg × 8 + 8 pulses". */
export function describeSet(s: ParsedSet, t: (k: string, v?: Record<string, string | number>) => string): string {
  const parts: string[] = []
  if (s.reps != null) parts.push(s.weight_kg != null ? t('chip.kgReps', { kg: s.weight_kg, reps: s.reps }) : t('chip.reps', { reps: s.reps }))
  else if (s.weight_kg != null) parts.push(t('chip.kg', { kg: s.weight_kg }))
  if (s.pulses != null) parts.push(t('chip.pulses', { n: s.pulses }))
  if (s.distance_km != null) parts.push(t('chip.km', { n: s.distance_km }))
  if (s.duration_min != null) parts.push(t('chip.min', { n: s.duration_min }))
  if (s.steps != null) parts.push(t('chip.steps', { n: s.steps }))
  if (s.level != null) parts.push(t('chip.level', { n: s.level }))
  if (s.incline != null) parts.push(t('chip.incline', { n: s.incline }))
  if (s.speed != null) parts.push(t('chip.speed', { n: s.speed }))
  return parts.join(' · ')
}
