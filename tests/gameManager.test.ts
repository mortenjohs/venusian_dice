import { describe, expect, it } from 'vitest'
import type { Face } from '../src/game/dice'
import { keepMove, PASS, ROLL } from '../src/game/game'
import { GameManager } from '../src/game/gameManager'
import { Player } from '../src/game/player'
import { rolling } from './helpers'

const players = (...names: string[]) => names.map((n) => new Player(n))

/** Faces that make one roll + keep score exactly `points` livestock (cows), no tanks. */
function scoring(points: number): Face[] {
  return [...Array(points).fill('cow'), ...Array(13 - points).fill('deathray')]
}

/** Plays one turn for the player on turn: roll, keep cows, bank. */
function playTurn(gm: GameManager, points: number, queue: Face[]): void {
  queue.push(...scoring(points))
  const id = gm.currentPlayer.id
  gm.performMove(id, ROLL)
  if (points > 0) gm.performMove(id, keepMove('cow'))
  else gm.performMove(id, keepMove('deathray'))
  gm.performMove(id, PASS)
}

function game(names: string[], targetScore: number) {
  const queue: Face[] = []
  const gm = new GameManager(players(...names), { targetScore, rng: rolling(queue) })
  return { gm, queue }
}

describe('GameManager: end of game', () => {
  it('plays out the round after someone reaches the target', () => {
    const { gm, queue } = game(['a', 'b', 'c'], 10)
    playTurn(gm, 4, queue)
    playTurn(gm, 4, queue)
    playTurn(gm, 4, queue)
    playTurn(gm, 7, queue) // a: 11, past the target
    expect(gm.isOver).toBe(false)
    playTurn(gm, 5, queue) // b: 9
    expect(gm.isOver).toBe(false)
    playTurn(gm, 8, queue) // c: 12, overtakes a in the last turn of the round
    expect(gm.isOver).toBe(true)
    expect(gm.winners.map((p) => p.id)).toEqual(['c'])
    expect(gm.round).toBe(3)
  })

  it('ends at once when the last seat reaches the target', () => {
    const { gm, queue } = game(['a', 'b'], 5)
    playTurn(gm, 2, queue)
    playTurn(gm, 6, queue)
    expect(gm.isOver).toBe(true)
    expect(gm.winners.map((p) => p.id)).toEqual(['b'])
  })

  it('shares the win on a tie', () => {
    const { gm, queue } = game(['a', 'b'], 5)
    playTurn(gm, 6, queue)
    playTurn(gm, 6, queue)
    expect(gm.winners.map((p) => p.id)).toEqual(['a', 'b'])
  })

  it('accepts no moves once over', () => {
    const { gm, queue } = game(['a', 'b'], 1)
    playTurn(gm, 2, queue)
    playTurn(gm, 2, queue)
    expect(gm.validMoves('a')).toEqual([])
    gm.performMove(gm.currentPlayer.id, ROLL)
    expect(gm.game.lockedDice).toHaveLength(0)
  })

  it('reports how the turn ended, including a bust', () => {
    const queue: Face[] = ['tanks', 'tanks', 'cow', ...Array(10).fill('human')]
    const gm = new GameManager(players('a', 'b'), { rng: rolling(queue) })
    gm.performMove('a', ROLL)
    gm.performMove('a', keepMove('human'))
    gm.performMove('a', PASS)
    expect(gm.lastTurn).toMatchObject({ playerId: 'a', score: 0, bust: true })
    expect(gm.allPlayers[0]!.score).toBe(0)
  })
})

describe('GameManager: saving', () => {
  it('restores a game in the middle of a turn', () => {
    const { gm, queue } = game(['a', 'b'], 25)
    playTurn(gm, 4, queue)
    queue.push(...scoring(3))
    gm.performMove('b', ROLL)
    const restored = GameManager.fromJSON(JSON.parse(JSON.stringify(gm.toJSON())))
    expect(restored.state('b')).toEqual(gm.state('b'))
    expect(restored.currentIndex).toBe(1)
    expect(restored.targetScore).toBe(25)
    expect(restored.allPlayers.map((p) => [p.name, p.score])).toEqual([['a', 4], ['b', 0]])
  })

  it('restores a finished game as finished', () => {
    const { gm, queue } = game(['a', 'b'], 3)
    playTurn(gm, 4, queue)
    playTurn(gm, 1, queue)
    const restored = GameManager.fromJSON(gm.toJSON())
    expect(restored.isOver).toBe(true)
    expect(restored.winners.map((p) => p.id)).toEqual(['a'])
  })

  it('round-trips a game without a target', () => {
    const gm = new GameManager(players('a', 'b'), { targetScore: Infinity })
    const saved = JSON.parse(JSON.stringify(gm.toJSON()))
    expect(GameManager.fromJSON(saved).targetScore).toBe(Infinity)
  })
})

describe('GameManager: score history', () => {
  it('records each player\'s total after every round, and survives saving', () => {
    const { gm, queue } = game(['a', 'b'], 10)
    playTurn(gm, 4, queue)
    playTurn(gm, 2, queue)
    playTurn(gm, 0, queue)
    expect(gm.scoreHistory).toEqual([
      [0, 4, 4],
      [0, 2],
    ])
    playTurn(gm, 7, queue)
    expect(gm.isOver).toBe(false)
    playTurn(gm, 5, queue)
    playTurn(gm, 1, queue)
    expect(gm.isOver).toBe(true)
    expect(GameManager.fromJSON(JSON.parse(JSON.stringify(gm.toJSON()))).scoreHistory).toEqual([
      [0, 4, 4, 9],
      [0, 2, 9, 10],
    ])
  })

  it('has no history for a game saved before it was recorded', () => {
    const { gm, queue } = game(['a', 'b'], 25)
    playTurn(gm, 3, queue)
    const { turnLog: _, ...old } = gm.toJSON()
    expect(GameManager.fromJSON(old).scoreHistory).toBeNull()
    expect(GameManager.fromJSON(gm.toJSON()).scoreHistory).toEqual([[0, 3], [0]])
  })
})

describe('GameManager: abductions', () => {
  it('counts the Earthlings abducted, by kind and by player, but none in a bust', () => {
    const queue: Face[] = []
    const gm = new GameManager(players('a', 'b'), { targetScore: 25, rng: rolling(queue) })
    // a: 3 cows, then 2 humans: 5 Earthlings.
    queue.push('cow', 'cow', 'cow', ...Array(10).fill('deathray'))
    gm.performMove('a', ROLL)
    gm.performMove('a', keepMove('cow'))
    queue.push('human', 'human', ...Array(8).fill('deathray'))
    gm.performMove('a', ROLL)
    gm.performMove('a', keepMove('human'))
    gm.performMove('a', PASS)
    // b: 6 tanks beat 4 death rays, so the 3 chickens kept don't count.
    queue.push(...Array(6).fill('tanks'), ...Array(4).fill('deathray'), 'chicken', 'chicken', 'chicken')
    gm.performMove('b', ROLL)
    gm.performMove('b', keepMove('chicken'))
    gm.performMove('b', PASS)
    // a: only death rays, no Earthlings.
    playTurn(gm, 0, queue)
    expect(gm.lastTurn?.bust).toBe(false)
    expect(gm.abductionsByPlayer).toEqual([
      { cow: 3, human: 2, chicken: 0 },
      { cow: 0, human: 0, chicken: 0 },
    ])
    expect(gm.abductionHistory).toEqual({ cow: [0, 3, 3], human: [0, 2, 2], chicken: [0, 0, 0] })
    expect(GameManager.fromJSON(JSON.parse(JSON.stringify(gm.toJSON()))).abductionsByPlayer).toEqual(gm.abductionsByPlayer)
  })
})

describe('GameManager: turn statistics', () => {
  it('counts rolls, dice left, tanks and the best turn, per player', () => {
    const queue: Face[] = []
    const gm = new GameManager(players('a', 'b'), { targetScore: 25, rng: rolling(queue) })
    // a: two rolls (2 tanks, then 1 more), 3 cows and 4 death rays kept, 3 dice left: 3 points.
    queue.push('tanks', 'tanks', 'cow', 'cow', 'cow', ...Array(8).fill('deathray'))
    gm.performMove('a', ROLL)
    gm.performMove('a', keepMove('cow'))
    queue.push('tanks', ...Array(4).fill('deathray'), 'human', 'human', 'human')
    gm.performMove('a', ROLL)
    gm.performMove('a', ROLL) // not valid before keeping something: not counted
    gm.performMove('a', keepMove('deathray'))
    gm.performMove('a', PASS)
    // b: one roll, 5 cows, 8 dice left: 5 points.
    queue.push(...Array(5).fill('cow'), ...Array(8).fill('deathray'))
    gm.performMove('b', ROLL)
    gm.performMove('b', keepMove('cow'))
    gm.performMove('b', PASS)
    // a: one roll, 1 cow, 12 dice left: 1 point.
    queue.push('cow', ...Array(12).fill('deathray'))
    gm.performMove('a', ROLL)
    gm.performMove('a', keepMove('cow'))
    gm.performMove('a', PASS)

    expect(gm.statsByPlayer).toEqual([
      { turns: 2, rollsPerTurn: 1.5, diceLeftPerTurn: 7.5, bestTurn: 3, tanks: 3 },
      { turns: 1, rollsPerTurn: 1, diceLeftPerTurn: 8, bestTurn: 5, tanks: 0 },
    ])
    expect(GameManager.fromJSON(JSON.parse(JSON.stringify(gm.toJSON()))).statsByPlayer).toEqual(gm.statsByPlayer)
  })

  it('keeps the rolls of a turn under way when saved, and leaves out what older saves lack', () => {
    const queue: Face[] = []
    const gm = new GameManager(players('a', 'b'), { targetScore: 25, rng: rolling(queue) })
    queue.push('cow', ...Array(12).fill('deathray'))
    gm.performMove('a', ROLL)
    gm.performMove('a', keepMove('cow'))
    const restored = GameManager.fromJSON(JSON.parse(JSON.stringify(gm.toJSON())))
    restored.performMove('a', PASS)
    expect(restored.statsByPlayer![0]!.rollsPerTurn).toBe(1)

    const old = gm.toJSON()
    gm.performMove('a', PASS)
    const saved = gm.toJSON()
    saved.turnLog = saved.turnLog!.map((turns) => turns.map(({ rolls: _r, diceLeft: _d, tanks: _t, ...rest }) => rest))
    expect(GameManager.fromJSON(saved).statsByPlayer![0]).toEqual({ turns: 1, rollsPerTurn: null, diceLeftPerTurn: null, bestTurn: 1, tanks: null })
    expect(old.rolls).toBe(1)
  })
})
