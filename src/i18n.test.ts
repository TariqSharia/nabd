import { describe, expect, it } from 'vitest'
import { messages } from './i18n'

describe('translations', () => {
  it('Arabic and English have the same keys', () => {
    expect(Object.keys(messages.ar).sort()).toEqual(Object.keys(messages.en).sort())
  })
  it('placeholders match in both languages', () => {
    const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()
    for (const k of Object.keys(messages.en) as Array<keyof typeof messages.en>) {
      expect(vars(messages.ar[k]), k).toEqual(vars(messages.en[k]))
    }
  })
})
