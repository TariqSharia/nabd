import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { useI18n } from '../i18n'
import { exportAll, pendingWorkouts } from '../lib/data'
import { supabase } from '../lib/supabase'
import { LanguageSwitch } from './LanguageSwitch'

export function Settings({ session, goImport }: { session: Session; goImport: () => void }) {
  const { t } = useI18n()
  const [pending, setPending] = useState(pendingWorkouts().length)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const update = () => setPending(pendingWorkouts().length)
    window.addEventListener('nabd-queue', update)
    return () => window.removeEventListener('nabd-queue', update)
  }, [])

  async function download() {
    setBusy(true)
    setError(null)
    try {
      const csv = await exportAll()
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `nabd-workouts-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack">
      <header className="page-head">
        <h1>{t('settings.title')}</h1>
        <span className="brand">{t('app.name')}</span>
      </header>

      <section className="card stack">
        <h2>{t('settings.language')}</h2>
        <LanguageSwitch />
      </section>

      <section className="card stack">
        <button type="button" className="btn btn-block" disabled={busy} onClick={download}>{t('settings.export')}</button>
        <p className="muted small">{t('settings.exportHelp')}</p>
        <button type="button" className="btn btn-block" onClick={goImport}>{t('settings.import')}</button>
      </section>

      <section className="card stack">
        <p className="muted small">{t('settings.install')}</p>
      </section>

      <section className="card stack">
        <p className="small"><bdi>{t('settings.signedInAs', { email: session.user.email ?? '' })}</bdi></p>
        {pending > 0 && <p className="warn">{t('settings.signOutPending', { n: pending })}</p>}
        <button type="button" className="btn btn-danger btn-block" disabled={pending > 0} onClick={() => supabase.auth.signOut()}>
          {t('settings.signOut')}
        </button>
        <a className="btn-link" href="/privacy.html">{t('settings.privacy')}</a>
      </section>

      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}
