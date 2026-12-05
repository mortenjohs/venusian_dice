import { type DieFace, type Face, type Rng, SIDES } from '../src/game/dice'
import { Game, type GameState } from '../src/game/game'

export { seededRng as seeded } from '../src/ai/endgame'

export const U: DieFace = 'undecided'

/** An Rng that makes the dice land on the given faces, in order. */
export function rolling(faces: Face[]): Rng {
  return () => (SIDES.indexOf(faces.shift()!) + 0.5) / SIDES.length
}

export function position(locked: DieFace[], free: DieFace[], state: GameState, rng?: Rng): Game {
  const game = new Game(13, rng)
  game.setDice(locked, free)
  game.state = state
  return game
}
