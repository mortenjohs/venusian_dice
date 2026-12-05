// Win probability as a function of the score banked this turn.
//
// After banking, the rest of the game is played out many times: every later
// turn (other players' and our own) scores a number drawn from a typical
// turn-score distribution. The game ends at the end of a round in which
// someone has reached the target, as in GameManager.

import type { Rng } from '../game/dice'
import { TURN_SCORE_DISTRIBUTION } from './turnDistribution'

/** 13 livestock dice can't all score with tanks around, but this bounds it. */
export const MAX_TURN_SCORE = 16

export interface EndGameContext {
  /** Banked scores, in seat order. */
  scores: readonly number[]
  /** Seat of the player on turn. */
  current: number
  targetScore: number
}

/** Deterministic PRNG (mulberry32). */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function cumulative(pmf: readonly number[]): number[] {
  const total = pmf.reduce((a, b) => a + b, 0)
  let sum = 0
  return pmf.map((p) => (sum += p / total))
}

const CDF = cumulative(TURN_SCORE_DISTRIBUTION)

function sampleTurnScore(rng: Rng): number {
  const r = rng()
  for (let s = 0; s < CDF.length; s++) if (r < CDF[s]!) return s
  return CDF.length - 1
}

/** Our share of the win (1, 1/k for a k-way tie, or 0) in one played-out game. */
function playOut(ctx: EndGameContext, banked: number, rng: Rng): number {
  const scores = [...ctx.scores]
  const me = ctx.current
  const n = scores.length
  scores[me]! += banked
  let seat = me + 1
  for (let guard = 0; guard < 10_000; guard++) {
    if (seat === n) {
      if (Math.max(...scores) >= ctx.targetScore) break
      seat = 0
    }
    scores[seat]! += sampleTurnScore(rng)
    seat++
  }
  const best = Math.max(...scores)
  if (scores[me] !== best) return 0
  return 1 / scores.filter((s) => s === best).length
}

/**
 * Index s: estimated probability of winning if this turn banks s points.
 * Uses the same random games for every s, so differences between scores are
 * not swamped by noise, and is forced non-decreasing in s.
 */
export function winProbabilities(ctx: EndGameContext, samples = 4000, seed = 1): number[] {
  const result: number[] = []
  for (let s = 0; s <= MAX_TURN_SCORE; s++) {
    let total = 0
    for (let j = 0; j < samples; j++) total += playOut(ctx, s, seededRng(seed + j))
    result.push(total / samples)
  }
  for (let s = 1; s < result.length; s++) result[s] = Math.max(result[s]!, result[s - 1]!)
  return result
}

/** Whether end-game scoring means anything here. */
export function endGameApplies(ctx: EndGameContext | null | undefined): ctx is EndGameContext {
  return !!ctx && ctx.scores.length > 1 && Number.isFinite(ctx.targetScore)
}
