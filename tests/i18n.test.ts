import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { detectLanguage, isDefaultHumanName, LANGUAGE_IDS, LANGUAGES, type LogEvent, resolveLanguage } from '../src/ui/i18n'

describe('language', () => {
  it('takes the first of the browser languages we have', () => {
    expect(detectLanguage(['fr-FR', 'en-US'])).toBe('fr')
    expect(detectLanguage(['de-DE', 'nb-NO', 'en'])).toBe('nb')
    expect(detectLanguage(['en-GB', 'fr'])).toBe('en')
  })

  it('gives bokmål for any Norwegian', () => {
    for (const tag of ['no', 'nb', 'nn-NO', 'NB-no']) expect(detectLanguage([tag])).toBe('nb')
  })

  it('falls back to English', () => {
    expect(detectLanguage(['de', 'es-ES'])).toBe('en')
    expect(detectLanguage([])).toBe('en')
  })

  it('lets an explicit choice win over the browser', () => {
    expect(resolveLanguage('nb', ['fr-FR'])).toBe('nb')
    expect(resolveLanguage('auto', ['fr-FR'])).toBe('fr')
  })
})

describe('translations', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  const keys = [...html.matchAll(/data-i18n(?:-html|-title|-aria-label)?="([^"]+)"/g)].map((m) => m[1]!)

  it('have every text the page asks for, in every language', () => {
    expect(keys.length).toBeGreaterThan(20)
    for (const id of LANGUAGE_IDS) {
      const page = LANGUAGES[id].strings.page as unknown as Record<string, unknown>
      for (const key of keys) expect(typeof page[key], `${id}: ${key}`).toBe('string')
    }
  })

  it('word every log event', () => {
    const events: LogEvent[] = [
      { type: 'rolled', faces: [['cow', 2], ['deathray', 1], ['tanks', 3]] },
      { type: 'kept', face: 'human', n: 1 },
      { type: 'usedEveryDie' },
      { type: 'nothingToKeep' },
      { type: 'bust' },
      { type: 'banked', score: 1, total: 12 },
      { type: 'wins', score: 27 },
      { type: 'shareWin', others: ['Bo', 'Nyx'], score: 25 },
    ]
    for (const id of LANGUAGE_IDS) {
      const t = LANGUAGES[id].strings
      for (const theme of ['standard', 'christmas'] as const) {
        for (const event of events) expect(t.log(event, t.themes[theme].faces)).toMatch(/\S/)
      }
    }
    const { en, fr, nb } = { en: LANGUAGES.en.strings, fr: LANGUAGES.fr.strings, nb: LANGUAGES.nb.strings }
    expect(en.log(events[0]!, en.themes.standard.faces)).toBe('rolled 2 Cows, 1 Death ray, 3 Tanks.')
    expect(fr.log(events[0]!, fr.themes.christmas.faces)).toBe('a lancé 2 pères Noël, 1 rayon de la mort, 3 avions de chasse.')
    expect(nb.log(events[7]!, nb.themes.standard.faces)).toBe('og Bo og Nyx deler seieren med 25!')
  })

  it('use the singular for 0 and 1 points in French', () => {
    const fr = LANGUAGES.fr.strings
    expect(fr.bankPoints(1)).toBe('Encaisser 1 point')
    expect(fr.bankPoints(2)).toBe('Encaisser 2 points')
    expect(LANGUAGES.en.strings.bankPoints(1)).toBe('Bank 1 point')
  })

  it('elide de before a vowel in French', () => {
    const fr = LANGUAGES.fr.strings
    expect(fr.outnumber(fr.themes.christmas.faces)).toMatch(/^Plus d’avions de chasse que de rayons de la mort/)
    expect(fr.outnumber(fr.themes.standard.faces)).toMatch(/^Plus de chars que de rayons de la mort/)
  })

  it('recognise default player names in any language', () => {
    for (const name of ['Player 3', 'Joueur 3', 'Spiller 3']) expect(isDefaultHumanName(name)).toBe(true)
    for (const name of ['Ada', 'Player', 'Zorg']) expect(isDefaultHumanName(name)).toBe(false)
  })
})
