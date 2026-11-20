import { useI18n } from '../i18n'

export function LanguageSwitch() {
  const { lang, setLang } = useI18n()
  return (
    <div className="choices" role="group" aria-label="Language / اللغة">
      <button type="button" className="choice" aria-pressed={lang === 'ar'} onClick={() => setLang('ar')} lang="ar">
        العربية
      </button>
      <button type="button" className="choice" aria-pressed={lang === 'en'} onClick={() => setLang('en')} lang="en">
        English
      </button>
    </div>
  )
}
