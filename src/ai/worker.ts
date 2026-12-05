// Runs the AI off the main thread, so the page stays responsive while it thinks.

import type { DieFace } from '../game/dice'
import { Game, type GameState, type Move } from '../game/game'
import type { Ai } from '../game/player'
import type { EndGameContext } from './endgame'
import { type AiLevel, createAi } from './levels'

export interface AiRequest {
  id: number
  level: AiLevel
  context: EndGameContext
  locked: DieFace[]
  free: DieFace[]
  state: GameState
}

export interface AiResponse {
  id: number
  move: Move
}

const ctx = self as unknown as {
  onmessage: ((event: MessageEvent<AiRequest>) => void) | null
  postMessage(response: AiResponse): void
}

// The scores don't change during a turn, so one AI serves all of a turn's moves.
let cached: { key: string; ai: Ai } | null = null

ctx.onmessage = ({ data }) => {
  const key = JSON.stringify([data.level, data.context])
  if (cached?.key !== key) cached = { key, ai: createAi(data.level, data.context) }
  const game = new Game(data.locked.length + data.free.length)
  game.setDice(data.locked, data.free)
  game.state = data.state
  ctx.postMessage({ id: data.id, move: cached.ai.nextMove(game) })
}
