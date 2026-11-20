import { useEffect, useMemo, useRef, useState } from 'react'
import { useI18n } from '../i18n'
import { parseLine, parseLines } from '../lib/parser'
import { buildPayload, deleteWorkout, getWorkout, knownTypes, lastOfType, saveWorkout, type WorkoutRow } from '../lib/data'
import { Preview } from './Preview'

const DRAFT_KEY = 'nabd-draft'
const DEFAULT_TYPES = { en: ['Lower body', 'Upper body', 'Abs & Cardio'], ar: ['الجزء السفلي', 'الجزء العلوي', 'البطن والكارديو'] }

function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

interface Draft { id: string; date: string; type: string; text: string }

function loadDraft(): Draft | null {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null')
  } catch {
    return null
  }
}

export function Editor({ editId, onSaved, toast }: { editId?: string; onSaved: () => void; toast: (msg: string) => void }) {
  const { t, lang, formatDate } = useI18n()
  const draft = editId ? null : loadDraft()
  const [id] = useState(() => editId ?? draft?.id ?? crypto.randomUUID())
  const [date, setDate] = useState(draft?.date ?? today())
  const [type, setType] = useState(draft?.type ?? '')
  const [text, setText] = useState(draft?.text ?? '')
  const [types, setTypes] = useState<string[]>([])
  const [last, setLast] = useState<WorkoutRow | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [loaded, setLoaded] = useState(!editId)
  const box = useRef<HTMLTextAreaElement>(null)

  // Load an existing workout to edit.
  useEffect(() => {
    if (!editId) return
    getWorkout(editId)
      .then((w) => {
        if (w) {
          setDate(w.performed_on)
          setType(w.type)
          setText(w.original_text)
        }
        setLoaded(true)
      })
      .catch(() => setError(t('history.loadError')))
  }, [editId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    knownTypes().then(setTypes).catch(() => setTypes([]))
  }, [])

  // Keep the unsaved new workout on the phone, so closing the app loses nothing.
  useEffect(() => {
    if (editId) return
    if (!type && !text) localStorage.removeItem(DRAFT_KEY)
    else localStorage.setItem(DRAFT_KEY, JSON.stringify({ id, date, type, text } satisfies Draft))
  }, [editId, id, date, type, text])

  // The last workout with the same name, for "Start from last ...".
  useEffect(() => {
    if (!type.trim()) return
    const handle = setTimeout(() => {
      lastOfType(type, editId).then(setLast).catch(() => setLast(null))
    }, 250)
    return () => clearTimeout(handle)
  }, [type, editId])
  // Only offer it while it matches the name currently chosen.
  const lastForType = last && last.type === type.trim() ? last : null

  const lines = useMemo(() => parseLines(text), [text])
  const choices = types.length ? types.slice(0, 6) : DEFAULT_TYPES[lang]

  function pickLine(index: number) {
    // Select that line in the note box so it can be fixed right away.
    const el = box.current
    if (!el) return
    const raw = text.split(/\r?\n/)
    let seen = -1
    let start = 0
    for (let i = 0; i < raw.length; i++) {
      if (parseLine(raw[i]) !== null) seen++
      if (seen === index) {
        el.focus()
        el.setSelectionRange(start, start + raw[i].length)
        return
      }
      start += raw[i].length + 1
    }
  }

  async function save() {
    setError(null)
    if (!type.trim()) return setError(t('editor.needType'))
    if (!lines.some((l) => l.kind === 'exercise')) return setError(t('editor.needLines'))
    setBusy(true)
    try {
      const sent = await saveWorkout(buildPayload(id, date, type, text))
      if (!editId) localStorage.removeItem(DRAFT_KEY)
      toast(t(sent ? 'editor.saved' : 'editor.savedLocal'))
      onSaved()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!editId) return
    if (!confirmDelete) return setConfirmDelete(true)
    setBusy(true)
    try {
      await deleteWorkout(editId)
      toast(t('editor.deleted'))
      onSaved()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  if (!loaded) return <p className="muted">…</p>

  return (
    <div className="stack">
      <header className="page-head">
        <h1>{t(editId ? 'editor.title.edit' : 'editor.title.new')}</h1>
        <span className="brand">{t('app.name')}</span>
      </header>

      <label className="field">
        <span>{t('editor.date')}</span>
        <input className="input" type="date" value={date} max={today()} required onChange={(e) => setDate(e.target.value || today())} />
      </label>

      <div className="field">
        <span id="type-label">{t('editor.type')}</span>
        <div className="choices" role="group" aria-labelledby="type-label">
          {choices.map((c) => (
            <button type="button" key={c} className="choice" aria-pressed={type === c} onClick={() => setType(c)}>
              <bdi>{c}</bdi>
            </button>
          ))}
        </div>
        <input className="input" aria-labelledby="type-label" placeholder={t('editor.typePlaceholder')} value={type} maxLength={80} onChange={(e) => setType(e.target.value)} />
      </div>

      {lastForType && !text.trim() && (
        <button type="button" className="btn btn-block" onClick={() => setText(lastForType.original_text)}>
          {t('editor.startFromLast', { type: lastForType.type, date: formatDate(lastForType.performed_on, { day: 'numeric', month: 'short' }) })}
        </button>
      )}

      <label className="field">
        <span>{t('editor.notes')}</span>
        <textarea
          ref={box}
          className="textarea note"
          dir="auto"
          spellCheck={false}
          autoCapitalize="sentences"
          value={text}
          placeholder={t('editor.notesHint')}
          onChange={(e) => setText(e.target.value)}
        />
      </label>

      <Preview lines={lines} onPick={pickLine} />

      {error && <p className="error" role="alert">{error}</p>}

      <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={save}>
        {busy ? t('editor.saving') : t('editor.save')}
      </button>

      {editId && (
        <button type="button" className="btn btn-danger btn-block" disabled={busy} onClick={remove}>
          {confirmDelete ? t('editor.deleteConfirm') : t('editor.delete')}
        </button>
      )}
    </div>
  )
}
