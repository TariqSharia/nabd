import { describeSet, type ParsedLine, type ParsedSet } from '../lib/parser'
import { useI18n } from '../i18n'

// Shows, under the note box, what the app understood from each line.
// Identical sets in a row are shown once with "× 3 sets".
function groupSets(sets: ParsedSet[]): Array<{ set: ParsedSet; times: number }> {
  const out: Array<{ set: ParsedSet; times: number }> = []
  for (const s of sets) {
    const last = out[out.length - 1]
    if (last && JSON.stringify(last.set) === JSON.stringify(s)) last.times++
    else out.push({ set: s, times: 1 })
  }
  return out
}

export function Preview({ lines, onPick }: { lines: ParsedLine[]; onPick: (index: number) => void }) {
  const { t } = useI18n()
  if (!lines.length) return <p className="muted small">{t('editor.empty')}</p>
  return (
    <ol className="preview" aria-live="polite">
      {lines.map((l, i) => {
        if (l.kind === 'note') {
          return (
            <li key={i}>
              <button type="button" className="preview-item is-note" onClick={() => onPick(i)}>
                <span className="preview-meta">{t('editor.noteLine')}: </span>
                <bdi>{l.text}</bdi>
              </button>
            </li>
          )
        }
        const meta = [
          l.side ? t(`editor.side.${l.side}`) : null,
          l.bodyweight ? t('editor.bodyweight') : null,
          l.copiedFrom ? t(l.sets.length ? 'editor.copied' : 'editor.copiedMissing', { from: l.copiedFrom }) : null,
          l.note,
        ].filter(Boolean)
        return (
          <li key={i}>
            <button type="button" className={'preview-item' + (l.complete ? '' : ' is-partial')} onClick={() => onPick(i)}>
              <div className="preview-name">
                <bdi>{l.name}</bdi>
              </div>
              {meta.length > 0 && <div className="preview-meta"><bdi>{meta.join(' · ')}</bdi></div>}
              {l.sets.length > 0 && (
                <div className="chips">
                  {groupSets(l.sets).map((g, k) => (
                    <span className="chip" key={k}>
                      {describeSet(g.set, t)}
                      {g.times > 1 ? ' ' + t('chip.times', { n: g.times }) : ''}
                    </span>
                  ))}
                </div>
              )}
              {!l.complete && <div className="warn">{t('editor.notRead')}</div>}
            </button>
          </li>
        )
      })}
    </ol>
  )
}
