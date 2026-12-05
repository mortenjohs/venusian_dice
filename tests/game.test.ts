import { describe, expect, it } from 'vitest'
import { MontyPlayer } from '../src/ai/monty'
import { RandomPlayer } from '../src/ai/random'
import { type DieFace, type Face, type Rng, SIDES } from '../src/game/dice'
import { Game, type GameState, PASS, ROLL, keepMove } from '../src/game/game'

/** Deterministic PRNG (mulberry32) for reproducible AI tests. */
function seeded(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function rolling(faces: Face[]): Rng {
  return () => (SIDES.indexOf(faces.shift()!) + 0.5) / SIDES.length
}

function position(locked: DieFace[], free: DieFace[], state: GameState, rng?: Rng): Game {
  const game = new Game(13, rng)
  game.setDice(locked, free)
  game.state = state
  return game
}

const U: DieFace = 'undecided'

describe('Game rules', () => {
  it('starts able to roll only', () => {
    expect(new Game().validMoves()).toEqual([ROLL])
  })

  it('locks tanks automatically after a roll', () => {
    const faces: Face[] = ['tanks', 'cow', 'tanks', 'deathray', 'human', 'chicken', 'cow', 'cow', 'human', 'tanks', 'deathray', 'chicken', 'cow']
    const game = new Game(13, rolling([...faces]))
    expect(game.performMove(ROLL)).toBe(true)
    expect(game.lockedDice.map((d) => d.result())).toEqual(['tanks', 'tanks', 'tanks'])
    expect(game.freeDice).toHaveLength(10)
    expect(game.state).toBe('keep')
  })

  it('allows each livestock type once per turn but deathrays repeatedly', () => {
    const game = position(['cow', 'deathray', 'tanks'], ['cow', 'deathray', 'human'], 'keep')
    expect(game.validMoves()).toEqual([PASS, keepMove('deathray'), keepMove('human')])
  })

  it('never offers keeping tanks', () => {
    const game = position([], ['tanks', 'cow'], 'keep')
    expect(game.validMoves()).toEqual([keepMove('cow')])
    expect(game.keep('tanks')).toBe(true) // allowed directly, as in Ruby
  })

  it('only allows passing once something is locked', () => {
    expect(position([], Array(13).fill(U), 'can_roll').validMoves()).toEqual([ROLL])
    expect(position(['tanks'], Array(12).fill(U), 'can_roll').validMoves()).toEqual([PASS, ROLL])
  })

  it('rejects invalid moves without changing anything', () => {
    const game = position(['cow'], ['cow', 'human'], 'keep')
    expect(game.performMove(keepMove('cow'))).toBe(false)
    expect(game.performMove(ROLL)).toBe(false)
    expect(game.lockedDice).toHaveLength(1)
    expect(game.state).toBe('keep')
  })

  it('scores livestock, with a bonus of 3 for all three types', () => {
    expect(position(['cow', 'cow', 'human'], [], 'can_roll').currentTurnScore()).toBe(3)
    expect(position(['cow', 'human', 'chicken'], [], 'can_roll').currentTurnScore()).toBe(6)
  })

  it('scores 0 when tanks outnumber deathrays, but not on a tie', () => {
    expect(position(['cow', 'cow', 'tanks', 'tanks', 'deathray'], [], 'can_roll').currentTurnScore()).toBe(0)
    expect(position(['cow', 'cow', 'tanks', 'tanks', 'deathray', 'deathray'], [], 'can_roll').currentTurnScore()).toBe(2)
  })

  it('accepts the Ruby shorthands in keep', () => {
    const game = position([], ['deathray', 'cow'], 'keep')
    expect(game.keep('dr')).toBe(true)
    expect(game.lockedDice.map((d) => d.result())).toEqual(['deathray'])
  })

  it('resets for the next player on pass', () => {
    const game = position(['cow'], Array(12).fill(U), 'can_roll')
    game.performMove(PASS)
    expect(game.state).toBe('can_roll')
    expect(game.lockedDice).toHaveLength(0)
    expect(game.freeDice).toHaveLength(13)
  })

  it('copies a position independently', () => {
    const game = position(['tanks', 'cow'], ['human', 'deathray'], 'keep')
    const copy = game.copyGameState()
    copy.performMove(keepMove('human'))
    expect(game.lockedDice).toHaveLength(2)
    expect(copy.lockedDice).toHaveLength(3)
  })
})

describe('MontyPlayer', () => {
  // Expected scores from the Ruby MontyPlayer at depth 20000 (legacy/monty_player.rb).
  const cases: { locked: DieFace[]; free: DieFace[]; state: GameState; ruby: [string, number][] }[] = [
    {
      locked: [],
      free: ['cow', 'cow', 'human', 'chicken', 'deathray', 'deathray', 'tanks', 'tanks', 'cow', 'human', 'chicken', 'deathray', 'tanks'],
      state: 'keep',
      ruby: [['keep chicken', 1.141], ['keep human', 1.13], ['keep deathray', 1.125], ['keep cow', 1.108]],
    },
    {
      locked: ['tanks', 'tanks', 'tanks', 'deathray'],
      free: ['cow', 'cow', 'human', 'chicken', 'deathray', 'chicken', 'human', 'cow', 'deathray'],
      state: 'keep',
      ruby: [['keep human', 1.097], ['keep deathray', 1.092], ['keep cow', 1.091], ['keep chicken', 1.088]],
    },
    {
      locked: ['tanks', 'tanks', 'cow', 'cow', 'deathray', 'deathray'],
      free: Array(7).fill(U),
      state: 'can_roll',
      ruby: [['pass', 2.0], ['roll', 1.188]],
    },
    {
      // Score is 0 with dice left, so passing is not considered.
      locked: ['tanks', 'tanks', 'tanks', 'tanks', 'cow', 'human', 'deathray', 'deathray', 'deathray'],
      free: Array(4).fill(U),
      state: 'can_roll',
      ruby: [['roll', 1.064]],
    },
  ]

  cases.forEach(({ locked, free, state, ruby }, i) => {
    it(`matches the Ruby move scores in position ${i}`, () => {
      const game = position(locked, free, state, seeded(i + 1))
      const scored = new MontyPlayer(20000, seeded(100 + i)).scoreMoves(game)
      const byMove = new Map(scored.map((s) => [s.move.filter(Boolean).join(' '), s.score]))
      expect([...byMove.keys()].sort()).toEqual(ruby.map(([m]) => m).sort())
      // Both sides are Monte Carlo estimates, so allow for sampling noise.
      for (const [move, expected] of ruby) expect(Math.abs(byMove.get(move)! - expected)).toBeLessThan(0.1)
    }, 60_000)
  })

  it('passes when ahead with a clear pass', () => {
    const game = position(['tanks', 'tanks', 'cow', 'cow', 'deathray', 'deathray'], Array(7).fill(U), 'can_roll')
    expect(new MontyPlayer(512, seeded(7)).nextMove(game)).toEqual(PASS)
  })
})

describe('RandomPlayer', () => {
  it('never passes on a zero score while dice remain', () => {
    const game = position(['tanks', 'tanks', 'deathray'], Array(10).fill(U), 'can_roll')
    const player = new RandomPlayer(seeded(3))
    for (let i = 0; i < 50; i++) expect(player.nextMove(game)).toEqual(ROLL)
  })
})
