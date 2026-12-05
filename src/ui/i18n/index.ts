// The language of the page: English, French or Norwegian (bokmål). By default
// the first of the browser's languages we have; Options can override it.
//
// `t` is the current language's text. Static text in index.html is marked
// with data-i18n (text), data-i18n-html, data-i18n-title or data-i18n-aria-label,
// naming a key of `t.page`; applyPage() fills it in.

import { en } from './en'
import { fr } from './fr'
import { nb } from './nb'
import type { PageText, Strings } from './types'

export type { LogEvent, Strings } from './types'

export type Language = 'en' | 'fr' | 'nb'
export type LanguageSetting = 'auto' | Language

export const LANGUAGES: Readonly<Record<Language, { strings: Strings; native: string }>> = {
  en: { strings: en, native: 'English' },
  fr: { strings: fr, native: 'Français' },
  nb: { strings: nb, native: 'Norsk (bokmål)' },
}

export const LANGUAGE_IDS = Object.keys(LANGUAGES) as Language[]

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && Object.hasOwn(LANGUAGES, value)
}

/** The first of the browser's languages we have (any Norwegian gets bokmål), else English. */
export function detectLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0]!
    if (base === 'no' || base === 'nn' || base === 'nb') return 'nb'
    if (isLanguage(base)) return base
  }
  return 'en'
}

export function resolveLanguage(setting: LanguageSetting, preferred: readonly string[] = navigator.languages): Language {
  return setting === 'auto' ? detectLanguage(preferred) : setting
}

/** The current language's text. */
export let t: Strings = en

export function setLanguage(language: Language): void {
  t = LANGUAGES[language].strings
  document.documentElement.lang = t.lang
  applyPage()
}

function pageText(el: HTMLElement, attribute: string): string {
  const key = el.dataset[attribute] as keyof PageText
  return t.page[key]
}

/** Fills the static text of the page in the current language. */
export function applyPage(root: ParentNode = document): void {
  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n]')) el.textContent = pageText(el, 'i18n')
  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n-html]')) el.innerHTML = pageText(el, 'i18nHtml')
  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n-title]')) el.title = pageText(el, 'i18nTitle')
  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n-aria-label]')) el.ariaLabel = pageText(el, 'i18nAriaLabel')
}

/** Whether `name` is a default human name in any language ("Player 2", "Joueur 2", …). */
export function isDefaultHumanName(name: string): boolean {
  const number = /(\d+)$/.exec(name)
  return !!number && LANGUAGE_IDS.some((l) => LANGUAGES[l].strings.playerName(Number(number[1])) === name)
}
