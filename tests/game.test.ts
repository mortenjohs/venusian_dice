import { describe, expect, it } from 'vitest'
import type { DieFace, Face } from '../src/game/dice'
import { Game, PASS, ROLL, keepMove } from '../src/game/game'
import { position, rolling, U } from './helpers'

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
