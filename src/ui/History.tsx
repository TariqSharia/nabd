import { useEffect, useState } from 'react'
import { useI18n } from '../i18n'
import { listWorkouts, pendingWorkouts, type WorkoutRow } from '../lib/data'

type Row = WorkoutRow & { pending?: boolean; count: number }

export function History({ open, goImport }: { open: (id: string) => void; goImport: () => void }) {
  const { t, formatDate } = useI18n()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [error, setError] = useState(false)

  async function load() {
    const pending: Row[] = pendingWorkouts().map((p) => ({
      id: p.id, performed_on: p.performed_on, type: p.type, original_text: p.original_text, updated_at: '', pending: true, count: p.entries.length,
    }))
    try {
      const server = (await listWorkouts()).map((w) => ({
        ...w,
        count: (w.exercise_entries as unknown as Array<{ count: number }> | undefined)?.[0]?.count ?? 0,
      }))
      const pendingIds = new Set(pending.map((p) => p.id))
      setError(false)
      setRows([...pending, ...server.filter((w) => !pendingIds.has(w.id))].sort((a, b) => b.performed_on.localeCompare(a.performed_on)))
    } catch {
      if (pending.length) setRows(pending)
      setError(true)
    }
  }

  useEffect(() => {
    load()
    const again = () => load()
    window.addEventListener('nabd-queue', again)
    return () => window.removeEventListener('nabd-queue', again)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const months = new Map<string, Row[]>()
  for (const r of rows ?? []) {
    const k = r.performed_on.slice(0, 7)
    months.set(k, [...(months.get(k) ?? []), r])
  }

  return (
    <div>
      <header className="page-head">
        <h1>{t('history.title')}</h1>
        <span className="brand">{t('app.name')}</span>
      </header>

      {error && (
        <p className="error" role="alert">
          {t('history.loadError')}{' '}
          <button type="button" className="btn-link" onClick={load}>{t('history.retry')}</button>
        </p>
      )}

      {rows && rows.length === 0 && !error && (
        <div className="card stack">
          <p>{t('history.empty')}</p>
          <button type="button" className="btn" onClick={goImport}>{t('history.import')}</button>
        </div>
      )}

      {[...months.entries()].map(([month, items]) => (
        <section key={month}>
          <h2 className="month">{formatDate(month + '-01', { month: 'long', year: 'numeric' })}</h2>
          <ul className="list">
            {items.map((w) => (
              <li key={w.id}>
                <button type="button" className="row" onClick={() => open(w.id)} disabled={w.pending}>
                  <span className="row-date">
                    <b>{Number(w.performed_on.slice(8, 10))}</b>
                    <span>{formatDate(w.performed_on, { weekday: 'short' })}</span>
                  </span>
                  <span className="row-main">
                    <b><bdi>{w.type}</bdi></b>
                    <span className="muted small">{t('history.exercises', { n: w.count })}</span>
                  </span>
                  {w.pending && <span className="badge">{t('history.pending')}</span>}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
