import { useMemo, useState } from 'react'
import { useI18n } from '../i18n'
import { parseNote } from '../lib/parser'
import { buildPayload, listWorkouts, saveWorkout } from '../lib/data'

// Paste a whole phone note; every dated header line ("Lower body - 22 October") starts a workout.
// Workouts already saved with the same date and name are skipped, so importing twice is safe.
export function Import({ done, toast }: { done: () => void; toast: (m: string) => void }) {
  const { t, formatDate } = useI18n()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [existing, setExisting] = useState<Set<string> | null>(null)

  const workouts = useMemo(() => parseNote(text), [text])
  const keyOf = (date: string | null, type: string) => `${date}|${type.trim().toLowerCase()}`

  async function ensureExisting() {
    if (existing) return existing
    const list = await listWorkouts(1000)
    const set = new Set(list.map((w) => keyOf(w.performed_on, w.type)))
    setExisting(set)
    return set
  }

  async function save() {
    setBusy(true)
    setError(null)
    try {
      const have = await ensureExisting()
      let n = 0
      for (const w of workouts) {
        if (!w.date || have.has(keyOf(w.date, w.type))) continue
        await saveWorkout(buildPayload(crypto.randomUUID(), w.date, w.type, w.text))
        have.add(keyOf(w.date, w.type))
        n++
      }
      toast(t('import.done', { n }))
      done()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const toSave = workouts.filter((w) => w.date && !existing?.has(keyOf(w.date, w.type)))

  return (
    <div className="stack">
      <header className="page-head">
        <h1>{t('import.title')}</h1>
        <span className="brand">{t('app.name')}</span>
      </header>
      <p className="muted">{t('import.help')}</p>
      <label className="field">
        <span>{t('import.paste')}</span>
        <textarea className="textarea note" dir="auto" value={text} onChange={(e) => { setText(e.target.value); if (!existing) ensureExisting().catch(() => {}) }} />
      </label>

      {text.trim() && (
        workouts.length ? (
          <div className="card">
            <h2>{t('import.found', { n: workouts.length })}</h2>
            <ul>
              {workouts.map((w, i) => (
                <li key={i}>
                  {w.date ? formatDate(w.date, { day: 'numeric', month: 'short', year: 'numeric' }) : '?'} · <bdi>{w.type}</bdi> ·{' '}
                  {t('history.exercises', { n: w.lines.filter((l) => l.kind === 'exercise').length })}
                  {existing?.has(keyOf(w.date, w.type)) && <span className="muted"> ({t('import.skip')})</span>}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="warn">{t('import.none')}</p>
        )
      )}

      {error && <p className="error" role="alert">{error}</p>}

      <button type="button" className="btn btn-primary btn-block" disabled={busy || toSave.length === 0} onClick={save}>
        {t('import.save', { n: toSave.length })}
      </button>
    </div>
  )
}
