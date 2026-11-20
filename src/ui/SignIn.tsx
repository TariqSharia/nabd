import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../i18n'
import { PulseMark } from './icons'
import { LanguageSwitch } from './LanguageSwitch'

// Google, or a 6-digit code by email. A code (not a link) is used on purpose: on iPhone a
// link opens Safari instead of the home-screen app, and the sign-in would land in the wrong place.
export function SignIn() {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function google() {
    setError(null)
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } })
    if (error) setError(t('signin.error', { message: error.message }))
  }

  async function sendCode(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } })
    setBusy(false)
    if (error) setError(t('signin.error', { message: error.message }))
    else setSent(true)
  }

  async function verify(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' })
    setBusy(false)
    if (error) setError(t('signin.error', { message: error.message }))
  }

  return (
    <main className="app center-screen">
      <div className="stack">
        <PulseMark className="pulse-mark" />
        <h1>{t('signin.title')}</h1>
        <p className="muted">{t('app.tagline')}</p>

        <button type="button" className="btn btn-primary btn-block" onClick={google}>
          {t('signin.google')}
        </button>

        <p className="muted small">{t('signin.or')}</p>

        {!sent ? (
          <form className="stack" onSubmit={sendCode}>
            <label className="field">
              <span>{t('signin.email')}</span>
              <input className="input" type="email" autoComplete="email" inputMode="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <button className="btn btn-block" disabled={busy}>
              {t('signin.sendCode')}
            </button>
          </form>
        ) : (
          <form className="stack" onSubmit={verify}>
            <p>{t('signin.codeSent', { email })}</p>
            <label className="field">
              <span>{t('signin.code')}</span>
              <input
                className="input"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6,10}"
                dir="ltr"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              />
            </label>
            <button className="btn btn-primary btn-block" disabled={busy}>
              {t('signin.verify')}
            </button>
            <button type="button" className="btn-link" onClick={() => { setSent(false); setCode('') }}>
              {t('signin.otherEmail')}
            </button>
          </form>
        )}

        {error && <p className="error" role="alert">{error}</p>}
        <LanguageSwitch />
      </div>
    </main>
  )
}
