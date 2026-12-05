// Exact best play for one turn, for any valuation of the turn's final score.
//
// A turn's position is fully described by how many dice of each face are
// locked (the free dice are all re-rolled). So the best value of every
// position can be computed exactly by expectimax over all roll outcomes:
//
//   V(locked)          before a roll: max(pass, expected K over outcomes)
//   K(locked, outcome) after a roll:  max(pass, keep a face → V(locked + those dice))
//
// With value(s) = s this maximises expected points. With value(s) = win
// probability after banking s (endgame.ts) it plays for the win.

import { type Face, SIDES } from '../game/dice'
import type { Game, Move } from '../game/game'
import type { Ai } from '../game/player'

// Count vectors are indexed in this order.
const FACES = ['cow', 'human', 'chicken', 'deathray', 'tanks'] as const satisfies readonly Face[]
const [COW, HUMAN, CHICKEN, DEATHRAY, TANKS] = [0, 1, 2, 3, 4]
type Counts = number[]

const FACE_PROBABILITY = FACES.map((f) => SIDES.filter((s) => s === f).length / SIDES.length)

interface Outcome {
  counts: Counts
  probability: number
}

const factorial = (n: number): number => (n <= 1 ? 1 : n * factorial(n - 1))

/** Every way n dice can land (as face counts), with its probability. */
function outcomesFor(n: number): Outcome[] {
  const result: Outcome[] = []
  const counts = [0, 0, 0, 0, 0]
  const fill = (face: number, left: number) => {
    if (face === FACES.length - 1) {
      counts[face] = left
      let p = factorial(n)
      for (let f = 0; f < FACES.length; f++) p *= FACE_PROBABILITY[f]! ** counts[f]! / factorial(counts[f]!)
      result.push({ counts: [...counts], probability: p })
      return
    }
    for (let k = 0; k <= left; k++) {
      counts[face] = k
      fill(face + 1, left - k)
    }
  }
  fill(0, n)
  return result
}

/** Points for a turn ending with these locked dice. */
export function scoreOf(locked: Counts): number {
  if (locked[TANKS]! > locked[DEATHRAY]!) return 0
  const livestock = locked[COW]! + locked[HUMAN]! + locked[CHICKEN]!
  const bonus = locked[COW]! > 0 && locked[HUMAN]! > 0 && locked[CHICKEN]! > 0 ? 3 : 0
  return livestock + bonus
}

function countsOf(faces: readonly string[]): Counts {
  return FACES.map((f) => faces.filter((x) => x === f).length)
}

export class TurnSolver implements Ai {
  private readonly outcomes: Outcome[][]
  private readonly memo = new Map<number, number>()

  constructor(
    /** Value of ending the turn on s points. Must not decrease as s grows. */
    private readonly value: (turnScore: number) => number = (s) => s,
    private readonly numDice = 13,
  ) {
    this.outcomes = Array.from({ length: numDice + 1 }, (_, n) => outcomesFor(n))
  }

  nextMove(game: Game): Move {
    return this.scoreMoves(game)[0]!.move
  }

  /** Valid moves with their exact values, best first. */
  scoreMoves(game: Game): { move: Move; score: number }[] {
    const locked = countsOf(game.lockedDice.map((d) => d.result()))
    const valued = game.validMoves().map((move) => {
      switch (move[0]) {
        case 'pass':
          return { move, score: this.value(scoreOf(locked)) }
        case 'roll':
          return { move, score: this.rollValue(locked) }
        case 'keep': {
          const free = countsOf(game.freeDice.map((d) => d.result()))
          return { move, score: this.keepValue(locked, free, FACES.indexOf(move[1] as (typeof FACES)[number])) }
        }
        default:
          return { move, score: -Infinity }
      }
    })
    // Prefer rolling/keeping over passing when equal, as passing early never helps.
    return valued.sort((a, b) => b.score - a.score || Number(a.move[0] === 'pass') - Number(b.move[0] === 'pass'))
  }

  /** Best value before a roll. */
  private positionValue(locked: Counts): number {
    const key = locked.reduce((k, c) => k * 14 + c, 0)
    const cached = this.memo.get(key)
    if (cached !== undefined) return cached
    const total = locked.reduce((a, b) => a + b, 0)
    const pass = total > 0 ? this.value(scoreOf(locked)) : -Infinity
    const best = total < this.numDice ? Math.max(pass, this.rollValue(locked)) : pass
    this.memo.set(key, best)
    return best
  }

  private rollValue(locked: Counts): number {
    const free = this.numDice - locked.reduce((a, b) => a + b, 0)
    let expected = 0
    for (const { counts, probability } of this.outcomes[free]!) {
      expected += probability * this.afterRollValue(locked, counts)
    }
    return expected
  }

  /** Best value once the dice have landed: tanks lock, then keep a face or pass. */
  private afterRollValue(locked: Counts, rolled: Counts): number {
    const withTanks = [...locked]
    withTanks[TANKS]! += rolled[TANKS]!
    let best = withTanks.some((c) => c > 0) ? this.value(scoreOf(withTanks)) : -Infinity
    for (let f = 0; f < TANKS; f++) best = Math.max(best, this.keepValue(withTanks, rolled, f))
    return best
  }

  /** Value of keeping all rolled dice of face f, or -Infinity if not allowed. */
  private keepValue(locked: Counts, free: Counts, f: number): number {
    if (free[f]! === 0) return -Infinity
    if (f !== DEATHRAY && locked[f]! > 0) return -Infinity
    const next = [...locked]
    next[f]! += free[f]!
    return this.positionValue(next)
  }
}
