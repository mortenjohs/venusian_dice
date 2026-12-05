import type { Rng } from '../game/dice'
import type { Ai } from '../game/player'
import { type EndGameContext, endGameApplies, MAX_TURN_SCORE, winProbabilities } from './endgame'
import { MontyPlayer } from './monty'
import { TurnSolver } from './solver'

export type AiLevel = 'easy' | 'medium' | 'hard' | 'expert'

export const AI_LEVELS: Readonly<Record<AiLevel, { label: string; description: string }>> = {
  easy: { label: 'Easy', description: 'Tries a few random continuations of the turn' },
  medium: { label: 'Medium', description: 'Tries many random continuations of the turn' },
  hard: { label: 'Hard', description: 'Plays each turn perfectly for the most points' },
  expert: { label: 'Expert', description: 'Plays each turn perfectly for the best chance of winning the game' },
}

export const AI_LEVEL_IDS = Object.keys(AI_LEVELS) as AiLevel[]

export function isAiLevel(value: string): value is AiLevel {
  return Object.hasOwn(AI_LEVELS, value)
}

// Playing for points never depends on the game, so one solver serves every turn.
let sharedPointsSolver: TurnSolver | null = null
const pointsSolver = () => (sharedPointsSolver ??= new TurnSolver())

/**
 * The AI for one turn. Expert needs the game context (scores, seat, target)
 * and values each final turn score by the chance of winning after banking it.
 */
export function createAi(level: AiLevel, context: EndGameContext | null = null, rng: Rng = Math.random): Ai {
  switch (level) {
    case 'easy':
      return new MontyPlayer(8, rng)
    case 'medium':
      return new MontyPlayer(128, rng)
    case 'hard':
      return pointsSolver()
    case 'expert': {
      if (!endGameApplies(context)) return pointsSolver()
      const win = winProbabilities(context)
      return new TurnSolver((s) => win[Math.min(s, MAX_TURN_SCORE)]!)
    }
  }
}
