// All interface text lives here, in English and formal Arabic (fusha).
// Keys are namespaced by screen. A test checks both languages have the same keys.
import { useSyncExternalStore } from 'react'

export type Lang = 'ar' | 'en'

export const messages = {
  en: {
    'app.name': 'Nabd',
    'app.tagline': 'Your workout notes, without the scrolling.',
    'nav.new': 'New workout',
    'nav.history': 'History',
    'nav.settings': 'Settings',

    'signin.title': 'Sign in to Nabd',
    'signin.google': 'Continue with Google',
    'signin.or': 'or with your email',
    'signin.email': 'Email',
    'signin.sendCode': 'Send me a code',
    'signin.codeSent': 'We sent a 6-digit code to {email}.',
    'signin.code': 'Code from the email',
    'signin.verify': 'Sign in',
    'signin.otherEmail': 'Use another email',
    'signin.error': 'Sign-in did not work: {message}',

    'editor.title.new': 'New workout',
    'editor.title.edit': 'Edit workout',
    'editor.date': 'Date',
    'editor.type': 'Workout',
    'editor.typePlaceholder': 'For example: Lower body',
    'editor.startFromLast': 'Start from last {type} ({date})',
    'editor.notes': 'Exercises, one per line',
    'editor.notesHint': 'Write it like your phone note: Hip thrusts - 20 KGs 10 reps 3 sets with 6 pulses',
    'editor.empty': 'Each line you type appears here as sets.',
    'editor.save': 'Save workout',
    'editor.saving': 'Saving…',
    'editor.saved': 'Workout saved.',
    'editor.savedLocal': 'Saved on this phone. It will be sent when you are online.',
    'editor.needType': 'Choose or type the workout name first.',
    'editor.needLines': 'Add at least one exercise.',
    'editor.delete': 'Delete workout',
    'editor.deleteConfirm': 'Tap again to delete',
    'editor.deleted': 'Workout deleted.',
    'editor.noteLine': 'Note',
    'editor.notRead': 'Some numbers on this line were not understood. Add a unit: KGs, reps, sets, pulses, mins, km.',
    'editor.copied': 'same as {from}',
    'editor.copiedMissing': 'same as {from} (not found above)',
    'editor.side.R': 'right',
    'editor.side.L': 'left',
    'editor.side.both': 'both sides',
    'editor.bodyweight': 'no weight',

    'chip.kgReps': '{kg} kg × {reps}',
    'chip.reps': '{reps} reps',
    'chip.kg': '{kg} kg',
    'chip.pulses': '+{n} pulses',
    'chip.km': '{n} km',
    'chip.min': '{n} min',
    'chip.steps': '{n} steps',
    'chip.level': 'level {n}',
    'chip.incline': 'incline {n}',
    'chip.speed': 'speed {n}',
    'chip.times': '× {n} sets',

    'history.title': 'History',
    'history.empty': 'No workouts yet. Save your first one, or bring in your old notes.',
    'history.import': 'Bring in old notes',
    'history.exercises': '{n} exercises',
    'history.pending': 'Not sent yet',
    'history.loadError': 'Could not load your workouts. Check your connection and try again.',
    'history.retry': 'Try again',

    'import.title': 'Bring in old notes',
    'import.help': 'Copy your whole workout note and paste it here. Every line with a date (like "Lower body - 22 October") starts a workout.',
    'import.paste': 'Your note',
    'import.found': '{n} workouts found',
    'import.none': 'No dated workouts found yet. Each workout needs a line with its date.',
    'import.skip': 'already saved, skipped',
    'import.save': 'Save {n} workouts',
    'import.done': '{n} workouts saved.',

    'settings.title': 'Settings',
    'settings.language': 'Language',
    'settings.export': 'Download all my workouts (CSV)',
    'settings.exportHelp': 'A spreadsheet file with every set, to keep a copy or open in Excel.',
    'settings.import': 'Bring in old notes',
    'settings.signedInAs': 'Signed in as {email}',
    'settings.signOut': 'Sign out',
    'settings.signOutPending': '{n} workouts are not sent yet. Signing out now would lose them. Connect to the internet first.',
    'settings.privacy': 'Privacy',
    'settings.install': 'Add Nabd to your home screen: in Safari tap Share, then "Add to Home Screen".',

    'common.cancel': 'Cancel',
    'common.back': 'Back',
  },
  ar: {
    'app.name': 'نبض',
    'app.tagline': 'ملاحظات تمارينك، دون بحث طويل.',
    'nav.new': 'تمرين جديد',
    'nav.history': 'السجل',
    'nav.settings': 'الإعدادات',

    'signin.title': 'تسجيل الدخول إلى نبض',
    'signin.google': 'المتابعة باستخدام Google',
    'signin.or': 'أو باستخدام بريدك الإلكتروني',
    'signin.email': 'البريد الإلكتروني',
    'signin.sendCode': 'إرسال رمز الدخول',
    'signin.codeSent': 'أرسلنا رمزًا من ٦ أرقام إلى {email}.',
    'signin.code': 'الرمز الموجود في الرسالة',
    'signin.verify': 'تسجيل الدخول',
    'signin.otherEmail': 'استخدام بريد آخر',
    'signin.error': 'لم ينجح تسجيل الدخول: {message}',

    'editor.title.new': 'تمرين جديد',
    'editor.title.edit': 'تعديل التمرين',
    'editor.date': 'التاريخ',
    'editor.type': 'التمرين',
    'editor.typePlaceholder': 'مثلًا: الجزء السفلي',
    'editor.startFromLast': 'البدء من آخر {type} ({date})',
    'editor.notes': 'التمارين، كل تمرين في سطر',
    'editor.notesHint': 'بالطريقة نفسها المستخدمة في ملاحظات الهاتف: Hip thrusts - 20 KGs 10 reps 3 sets with 6 pulses',
    'editor.empty': 'يظهر هنا كل سطر مكتوب على شكل جولات.',
    'editor.save': 'حفظ التمرين',
    'editor.saving': 'جارٍ الحفظ…',
    'editor.saved': 'حُفظ التمرين.',
    'editor.savedLocal': 'حُفظ على هذا الهاتف، وسيُرسل عند الاتصال بالإنترنت.',
    'editor.needType': 'يُرجى اختيار اسم التمرين أو كتابته أولًا.',
    'editor.needLines': 'يُرجى إضافة تمرين واحد على الأقل.',
    'editor.delete': 'حذف التمرين',
    'editor.deleteConfirm': 'الضغط مرة أخرى يحذف التمرين',
    'editor.deleted': 'حُذف التمرين.',
    'editor.noteLine': 'ملاحظة',
    'editor.notRead': 'لم تُفهم بعض الأرقام في هذا السطر. تُضاف الوحدة بعد الرقم: KGs أو reps أو sets أو pulses أو mins أو km.',
    'editor.copied': 'مثل {from}',
    'editor.copiedMissing': 'مثل {from} (غير موجود)',
    'editor.side.R': 'يمين',
    'editor.side.L': 'يسار',
    'editor.side.both': 'الجهتان',
    'editor.bodyweight': 'دون وزن',

    'chip.kgReps': '{kg} كغ × {reps}',
    'chip.reps': '{reps} عدّة',
    'chip.kg': '{kg} كغ',
    'chip.pulses': 'نبضات {n}',
    'chip.km': '{n} كم',
    'chip.min': '{n} دقيقة',
    'chip.steps': '{n} خطوة',
    'chip.level': 'المستوى {n}',
    'chip.incline': 'الميلان {n}',
    'chip.speed': 'السرعة {n}',
    'chip.times': '× {n} جولات',

    'history.title': 'السجل',
    'history.empty': 'لا توجد تمارين بعد. يمكن حفظ أول تمرين، أو نقل الملاحظات القديمة.',
    'history.import': 'نقل الملاحظات القديمة',
    'history.exercises': '{n} تمارين',
    'history.pending': 'لم يُرسل بعد',
    'history.loadError': 'تعذّر تحميل التمارين. يُرجى التحقق من الاتصال والمحاولة مرة أخرى.',
    'history.retry': 'إعادة المحاولة',

    'import.title': 'نقل الملاحظات القديمة',
    'import.help': 'تُنسخ ملاحظة التمارين كاملة وتُلصق هنا. كل سطر فيه تاريخ (مثل "Lower body - 22 October") يبدأ تمرينًا جديدًا.',
    'import.paste': 'ملاحظتك',
    'import.found': 'وُجد {n} تمارين',
    'import.none': 'لم يوجد تمرين بتاريخ بعد. يحتاج كل تمرين إلى سطر فيه تاريخه.',
    'import.skip': 'محفوظ سابقًا، تُرك',
    'import.save': 'حفظ {n} تمارين',
    'import.done': 'حُفظ {n} تمارين.',

    'settings.title': 'الإعدادات',
    'settings.language': 'اللغة',
    'settings.export': 'تنزيل كل تماريني (CSV)',
    'settings.exportHelp': 'ملف جدول فيه كل الجولات، للاحتفاظ بنسخة أو فتحه في Excel.',
    'settings.import': 'نقل الملاحظات القديمة',
    'settings.signedInAs': 'تسجيل الدخول باسم {email}',
    'settings.signOut': 'تسجيل الخروج',
    'settings.signOutPending': 'لم يُرسل {n} من التمارين بعد، وتسجيل الخروج الآن يُضيّعها. يُرجى الاتصال بالإنترنت أولًا.',
    'settings.privacy': 'الخصوصية',
    'settings.install': 'لإضافة نبض إلى الشاشة الرئيسية: في Safari يُضغط زر "مشاركة" ثم "إضافة إلى الشاشة الرئيسية".',

    'common.cancel': 'إلغاء',
    'common.back': 'رجوع',
  },
} as const

export type MessageKey = keyof (typeof messages)['en']

const STORAGE_KEY = 'nabd-lang'
const listeners = new Set<() => void>()

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'ar' || saved === 'en') return saved
  } catch {
    /* storage can be unavailable */
  }
  return navigator.language?.startsWith('en') ? 'en' : 'ar'
}

let current: Lang = typeof window === 'undefined' ? 'ar' : initialLang()

export function applyLang(lang: Lang) {
  current = lang
  document.documentElement.lang = lang
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  try {
    localStorage.setItem(STORAGE_KEY, lang)
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l())
}

export function getLang(): Lang {
  return current
}

export function translate(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const table = messages[lang] as Record<string, string>
  let s = table[key] ?? (messages.en as Record<string, string>)[key] ?? key
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v))
  return s
}

export function useI18n() {
  const lang = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => current,
  )
  const t = (key: MessageKey | string, vars?: Record<string, string | number>) => translate(lang, key, vars)
  const formatDate = (iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) =>
    new Date(iso + 'T12:00:00').toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', opts)
  return { lang, t, formatDate, setLang: applyLang }
}
