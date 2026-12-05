// Runs MontyPlayer off the main thread, so the page stays responsive while it thinks.

import type { DieFace } from '../game/dice'
import { Game, type GameState, type Move } from '../game/game'
import { MontyPlayer } from './monty'

export interface AiRequest {
  locked: DieFace[]
  free: DieFace[]
  state: GameState
  depth: number
}

const ctx = self as unknown as {
  onmessage: ((event: MessageEvent<AiRequest>) => void) | null
  postMessage(move: Move): void
}

ctx.onmessage = ({ data }) => {
  const game = new Game(data.locked.length + data.free.length)
  game.setDice(data.locked, data.free)
  game.state = data.state
  ctx.postMessage(new MontyPlayer(data.depth).nextMove(game))
}
