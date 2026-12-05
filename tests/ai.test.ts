import { describe, expect, it } from 'vitest'
import { winProbabilities } from '../src/ai/endgame'
import { createAi } from '../src/ai/levels'
import { MontyPlayer } from '../src/ai/monty'
import { RandomPlayer } from '../src/ai/random'
import { scoreOf, TurnSolver } from '../src/ai/solver'
import { Game, PASS, ROLL } from '../src/game/game'
import { position, seeded, U } from './helpers'

const describeMoves = (ai: TurnSolver, game: Game) => ai.scoreMoves(game).map((m) => [m.move[0], m.score])

// Three of each livestock-free type kept: 3 cows, 3 humans, 3 death rays, 3 tanks; one die left.
// Rolling it: a chicken gives 10 (6 + 1 + bonus 3), a tank busts to 0, anything else stays 6.
const lastDie = () =>
  position(['cow', 'cow', 'cow', 'human', 'human', 'human', 'deathray', 'deathray', 'deathray', 'tanks', 'tanks', 'tanks'], [U], 'can_roll')

describe('TurnSolver', () => {
  it('scores locked dice like the game does', () => {
    expect(scoreOf([2, 1, 1, 0, 0])).toBe(7)
    expect(scoreOf([2, 1, 0, 1, 2])).toBe(0)
    expect(scoreOf([2, 1, 0, 2, 2])).toBe(3)
  })

  it('computes exact expected points', () => {
    const [pass, roll] = describeMoves(new TurnSolver(), lastDie())
    expect(pass).toEqual(['pass', 6])
    expect(roll![0]).toBe('roll')
    expect(roll![1]).toBeCloseTo((1 / 6) * 10 + (4 / 6) * 6, 10)
  })

  it('expects about 3.11 points from a fresh turn when playing for points', () => {
    const [best] = new TurnSolver().scoreMoves(new Game())
    expect(best!.move).toEqual(ROLL)
    expect(best!.score).toBeCloseTo(3.11, 2)
  })

  it('only ever picks valid moves', () => {
    const rng = seeded(5)
    const ai = new TurnSolver()
    for (let t = 0; t < 200; t++) {
      const game = new Game(13, rng)
      game.performMove(ROLL)
      for (;;) {
        const move = ai.nextMove(game)
        expect(game.validMoves()).toContainEqual(move)
        if (move[0] === 'pass') break
        game.performMove(move)
      }
    }
  })
})

describe('End-game play (Expert)', () => {
  it('win probability rises with the banked score', () => {
    const win = winProbabilities({ scores: [10, 12], current: 0, targetScore: 25 }, 2000)
    for (let s = 1; s < win.length; s++) expect(win[s]!).toBeGreaterThanOrEqual(win[s - 1]!)
    expect(win[0]!).toBeLessThan(win[10]!)
  })

  it('knows the last player must beat the leader outright', () => {
    // Seat 1 is last in the round; 29 to beat with 20, so 10+ wins, a tie at 9 shares.
    const win = winProbabilities({ scores: [29, 20], current: 1, targetScore: 25 }, 500)
    expect(win[8]).toBe(0)
    expect(win[9]).toBe(0.5)
    expect(win[10]).toBe(1)
  })

  it('banks a winning score that Hard would gamble with', () => {
    // 22 + 3 reaches 25, and the opponent can't score 26 in their last turn.
    const game = position(['cow', 'cow', 'cow', 'tanks', 'deathray'], Array(8).fill(U), 'can_roll')
    expect(createAi('hard').nextMove(game)).toEqual(ROLL)
    expect(createAi('expert', { scores: [22, 0], current: 0, targetScore: 25 }).nextMove(game)).toEqual(PASS)
  })

  it('gambles on a last chance that Hard would bank', () => {
    expect(createAi('hard').nextMove(lastDie())).toEqual(PASS)
    expect(createAi('expert', { scores: [29, 20], current: 1, targetScore: 25 }).nextMove(lastDie())).toEqual(ROLL)
  })

  it('plays for points when there is no target', () => {
    expect(createAi('expert', { scores: [0, 0], current: 0, targetScore: Infinity }).nextMove(lastDie())).toEqual(PASS)
  })
})

describe('MontyPlayer', () => {
  it('rolls rather than pass on zero with dice left', () => {
    const game = position(['tanks', 'tanks', 'deathray'], Array(10).fill(U), 'can_roll')
    expect(new MontyPlayer(64, seeded(1)).nextMove(game)).toEqual(ROLL)
  })

  it('banks a sure 6 rather than risk a lone die (expected 5.67)', () => {
    expect(new MontyPlayer(4096, seeded(2)).nextMove(lastDie())).toEqual(PASS)
  })
})

describe('RandomPlayer', () => {
  it('never passes on a zero score while dice remain', () => {
    const game = position(['tanks', 'tanks', 'deathray'], Array(10).fill(U), 'can_roll')
    const player = new RandomPlayer(seeded(3))
    for (let i = 0; i < 50; i++) expect(player.nextMove(game)).toEqual(ROLL)
  })
})
