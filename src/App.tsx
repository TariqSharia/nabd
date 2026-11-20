import { useEffect, useState, useSyncExternalStore } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { flushQueue } from './lib/data'
import { useI18n } from './i18n'
import { SignIn } from './ui/SignIn'
import { Editor } from './ui/Editor'
import { History } from './ui/History'
import { Import } from './ui/Import'
import { Settings } from './ui/Settings'
import { GearIcon, ListIcon, PlusIcon } from './ui/icons'

// Screens live in the address hash (#/new, #/history, #/w/<id>, ...) so the phone's back gesture works.
function useHash(): string {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener('hashchange', cb)
      return () => window.removeEventListener('hashchange', cb)
    },
    () => window.location.hash || '#/new',
  )
}
const go = (hash: string) => {
  window.location.hash = hash
}

export default function App() {
  const { t } = useI18n()
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [message, setMessage] = useState<string | null>(null)
  const hash = useHash()

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  // Send any workout saved while offline: on start, when the connection returns, when the app is reopened.
  useEffect(() => {
    if (!session) return
    flushQueue()
    const retry = () => flushQueue()
    const onVisible = () => document.visibilityState === 'visible' && flushQueue()
    window.addEventListener('online', retry)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('online', retry)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [session])

  useEffect(() => {
    if (!message) return
    const h = setTimeout(() => setMessage(null), 4000)
    return () => clearTimeout(h)
  }, [message])

  if (session === undefined) return null
  if (!session) return <SignIn />

  const editMatch = /^#\/w\/([0-9a-f-]{36})$/.exec(hash)
  const screen = editMatch ? 'edit' : hash.replace('#/', '')
  const tab = screen === 'history' || screen === 'edit' || screen === 'import' ? 'history' : screen === 'settings' ? 'settings' : 'new'

  return (
    <>
      <main className="app">
        {screen === 'edit' && editMatch && <Editor key={editMatch[1]} editId={editMatch[1]} toast={setMessage} onSaved={() => go('#/history')} />}
        {screen === 'history' && <History open={(id) => go('#/w/' + id)} goImport={() => go('#/import')} />}
        {screen === 'import' && <Import toast={setMessage} done={() => go('#/history')} />}
        {screen === 'settings' && <Settings session={session} goImport={() => go('#/import')} />}
        {tab === 'new' && <Editor key="new" toast={setMessage} onSaved={() => go('#/history')} />}
      </main>

      {message && <div className="toast" role="status">{message}</div>}

      <nav className="tabs" aria-label={t('app.name')}>
        <div className="tabs-inner">
          <button type="button" className="tab" aria-current={tab === 'new' ? 'page' : undefined} onClick={() => go('#/new')}>
            <PlusIcon />
            {t('nav.new')}
          </button>
          <button type="button" className="tab" aria-current={tab === 'history' ? 'page' : undefined} onClick={() => go('#/history')}>
            <ListIcon />
            {t('nav.history')}
          </button>
          <button type="button" className="tab" aria-current={tab === 'settings' ? 'page' : undefined} onClick={() => go('#/settings')}>
            <GearIcon />
            {t('nav.settings')}
          </button>
        </div>
      </nav>
    </>
  )
}
