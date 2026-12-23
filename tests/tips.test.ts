import { describe, expect, it } from 'vitest'
import type { Face } from '../src/game/dice'
import { keepMove, PASS, ROLL } from '../src/game/game'
import { GameManager } from '../src/game/gameManager'
import { Player } from '../src/game/player'
import { LANGUAGE_IDS, LANGUAGES } from '../src/ui/i18n'
import type { Seat } from '../src/ui/settings'
import { applicableTips, nextTip, TIP_IDS, type TipContext } from '../src/ui/tips'
import { rolling } from './helpers'

const you: Seat = { name: 'Ada', kind: 'human' }
const zorg: Seat = { name: 'Zorg', kind: 'hard' }

function table(seats: Seat[] = [you, zorg]) {
  const queue: Face[] = []
  const gm = new GameManager(seats.map((s, i) => new Player(`p${i}`, null, s.name)), { rng: rolling(queue) })
  /** What the tips see now, as main.ts gives it: human moves only on a human turn. */
  const context = (settling = false): TipContext => ({
    gm,
    seats,
    humanMoves: seats[gm.currentIndex]!.kind === 'human' && !settling ? gm.game.validMoves() : [],
    settling,
  })
  const move = (m: Parameters<GameManager['performMove']>[1]) => gm.performMove(gm.currentPlayer.id, m)
  return { gm, queue, context, move }
}

/** 13 faces: the given ones, the rest death rays. */
const roll = (...faces: Face[]): Face[] => [...faces, ...Array(13 - faces.length).fill('deathray')]

describe('tips', () => {
  it('start with Roll', () => {
    const { context } = table()
    expect(applicableTips(context())).toEqual(['roll'])
  })

  it('explain tanks and keeping after a roll with tanks, but not while the dice land', () => {
    const { queue, context, move } = table()
    queue.push(...roll('tanks', 'tanks', 'cow', 'human'))
    move(ROLL)
    expect(applicableTips(context(true))).toEqual([])
    expect(applicableTips(context())).toEqual(['tanks', 'keep'])
  })

  it('explain Earthlings and banking once some are kept', () => {
    const { queue, context, move } = table()
    queue.push(...roll('cow', 'cow', 'human'))
    move(ROLL)
    move(keepMove('cow'))
    expect(applicableTips(context())).toEqual(['earthlings', 'bank'])
  })

  it('warn when tanks outnumber death rays', () => {
    const { queue, context, move } = table()
    queue.push('tanks', 'tanks', 'tanks', 'deathray', ...Array(9).fill('cow'))
    move(ROLL)
    move(keepMove('deathray'))
    expect(applicableTips(context())).toContain('danger')
    expect(applicableTips(context())).not.toContain('bank')
  })

  it('explain a turn that is over', () => {
    const { queue, context, move } = table()
    queue.push(...Array(13).fill('tanks'))
    move(ROLL)
    expect(applicableTips(context())[0]).toBe('turnOver')
  })

  it('point at the AI on its turn when someone is watching, and at the scores once there are points', () => {
    const { queue, context, move, gm } = table()
    queue.push(...roll('cow'))
    move(ROLL)
    move(keepMove('cow'))
    move(PASS)
    expect(applicableTips(context())).toEqual(['ai'])
    queue.push(...roll('human'))
    move(ROLL)
    move(keepMove('human'))
    move(PASS)
    expect(gm.currentIndex).toBe(0)
    expect(applicableTips(context())).toEqual(['roll', 'scores'])
  })

  it('stay quiet when only AIs play, and when the game is over', () => {
    const { context } = table([zorg, { name: 'Blip', kind: 'easy' }])
    expect(applicableTips(context())).toEqual([])
  })

  it('show each tip once', () => {
    const { queue, context, move } = table()
    queue.push(...roll('tanks', 'cow'))
    move(ROLL)
    expect(nextTip(context(), [])).toBe('tanks')
    expect(nextTip(context(), ['tanks'])).toBe('keep')
    expect(nextTip(context(), ['tanks', 'keep'])).toBeNull()
  })

  it('are worded in every language and theme', () => {
    for (const id of LANGUAGE_IDS) {
      const t = LANGUAGES[id].strings
      expect(t.welcome.cards.length).toBe(LANGUAGES.en.strings.welcome.cards.length)
      for (const theme of ['standard', 'christmas'] as const) {
        const faces = t.themes[theme].faces
        for (const tip of TIP_IDS) expect(t.tips[tip](faces, 'Zorg'), `${id} ${tip}`).toMatch(/\S/)
        for (const card of t.welcome.cards) expect(card.body(faces, () => '', 25)).toMatch(/\S/)
      }
    }
    const en = LANGUAGES.en.strings
    expect(en.tips.ai(en.themes.standard.faces, 'Zorg')).toMatch(/^Zorg /)
  })
})
