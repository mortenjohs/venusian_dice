// Port of legacy/gamemanager.rb: turn order and overall scores for several players.

import type { DieFace, Rng } from './dice'
import { Game, type Move, NEXT } from './game'
import type { Player } from './player'

/** The JSON the Ruby web service returned; the UI renders this. */
export interface GameView {
  player: string
  free: DieFace[]
  locked: DieFace[]
  valid_moves: Move[]
  score: number
  last_move: Move | []
  overall_score: [string, number][]
}

export class GameManager {
  readonly game: Game
  currentPlayer: Player
  lastMove: Move | [] = []
  private readonly players: Player[]
  private round = 0

  constructor(players: readonly Player[], numDice = 13, rng: Rng = Math.random) {
    if (players.length === 0) throw new Error('GameManager needs at least one player')
    this.players = [...players]
    this.currentPlayer = this.players[0]!
    this.game = new Game(numDice, rng)
  }

  /** Ignored unless it is `playerId`'s turn (or the move is `next`). */
  performMove(playerId: string, move: Move): void {
    if (playerId !== this.currentPlayer.id && move[0] !== 'next') return
    if (move[0] === 'pass') {
      this.currentPlayer.addPoints(this.game.currentTurnScore())
      this.game.performMove(move)
      this.nextPlayer()
    } else {
      this.game.performMove(move)
    }
    this.lastMove = move
  }

  validMoves(playerId: string): Move[] {
    return playerId !== this.currentPlayer.id ? [NEXT] : this.game.validMoves()
  }

  overallScore(): [string, number][] {
    return this.players.map((p) => [p.id, p.score])
  }

  state(playerId: string): GameView {
    return {
      player: this.currentPlayer.id,
      free: this.game.freeDice.map((d) => d.result()).sort(),
      locked: this.game.lockedDice.map((d) => d.result()).sort(),
      valid_moves: this.validMoves(playerId),
      score: this.game.currentTurnScore(),
      last_move: this.lastMove,
      overall_score: this.overallScore(),
    }
  }

  private nextPlayer(): void {
    this.round += 1
    this.currentPlayer = this.players[this.round % this.players.length]!
  }
}
