// Turn order, overall scores and the end of the game for several players.
// Started as a port of legacy/gamemanager.rb; `state()` still returns the
// exact shape the Ruby web service did (tests/parity.test.ts checks it).
//
// End of game: once a player has reached `targetScore`, the round is played
// out so everyone gets the same number of turns. The highest score wins; a
// tie is a shared win.

import type { DieFace, Rng } from './dice'
import { Game, type GameState, type Move, NEXT } from './game'
import { Player } from './player'

/** The JSON the Ruby web service returned. */
export interface GameView {
  player: string
  free: DieFace[]
  locked: DieFace[]
  valid_moves: Move[]
  score: number
  last_move: Move | []
  overall_score: [string, number][]
}

/** How a finished turn ended. */
export interface TurnResult {
  playerId: string
  score: number
  locked: DieFace[]
  /** Tanks outnumbered death rays, so the livestock scored nothing. */
  bust: boolean
}

export interface GameManagerOptions {
  numDice?: number
  rng?: Rng
  /** Score that ends the game at the end of the round. Infinity: never ends. */
  targetScore?: number
}

/** Everything needed to restore a game (e.g. from localStorage). */
export interface SavedGame {
  players: { id: string; name: string; score: number }[]
  turns: number
  numDice: number
  targetScore: number | null // JSON has no Infinity
  dice: { locked: DieFace[]; free: DieFace[]; state: GameState }
  lastMove: Move | []
  lastTurn: TurnResult | null
  /** Points of each turn, per player. Missing in games saved before it was recorded. */
  turnScores?: number[][]
}

export const DEFAULT_TARGET_SCORE = 25

export class GameManager {
  readonly game: Game
  readonly targetScore: number
  currentPlayer: Player
  lastMove: Move | [] = []
  lastTurn: TurnResult | null = null
  private readonly players: Player[]
  /** Turns completed so far, by all players. */
  private turns = 0
  /** Points banked in each turn, per player (0 for a bust or an empty turn). */
  private turnScores: number[][]
  private finished = false

  constructor(players: readonly Player[], options: GameManagerOptions = {}) {
    if (players.length === 0) throw new Error('GameManager needs at least one player')
    this.players = [...players]
    this.turnScores = this.players.map(() => [])
    this.currentPlayer = this.players[0]!
    this.game = new Game(options.numDice ?? 13, options.rng ?? Math.random)
    this.targetScore = options.targetScore ?? DEFAULT_TARGET_SCORE
  }

  get allPlayers(): readonly Player[] {
    return this.players
  }

  get currentIndex(): number {
    return this.turns % this.players.length
  }

  /** 1-based round number. */
  get round(): number {
    return Math.floor(this.turns / this.players.length) + 1
  }

  /**
   * Each player's total after every round they've played, starting with 0
   * before the first. Null for a game restored from a save without turn scores.
   */
  get scoreHistory(): number[][] | null {
    if (this.turnScores.some((turns, i) => turns.reduce((a, b) => a + b, 0) !== this.players[i]!.score)) return null
    return this.turnScores.map((turns) => {
      let total = 0
      return [0, ...turns.map((points) => (total += points))]
    })
  }

  get isOver(): boolean {
    return this.finished
  }

  /** Players with the highest score, once the game is over. */
  get winners(): Player[] {
    if (!this.finished) return []
    const best = Math.max(...this.players.map((p) => p.score))
    return this.players.filter((p) => p.score === best)
  }

  /** Ignored once the game is over, or unless it is `playerId`'s turn (or the move is `next`). */
  performMove(playerId: string, move: Move): void {
    if (this.finished) return
    if (playerId !== this.currentPlayer.id && move[0] !== 'next') return
    if (move[0] === 'pass') {
      // As in Ruby, a pass always ends the turn, even with nothing kept (scoring 0).
      const result = this.turnResult()
      this.currentPlayer.addPoints(result.score)
      this.turnScores[this.currentIndex]!.push(result.score)
      this.game.performMove(move)
      this.lastTurn = result
      this.nextPlayer()
    } else {
      this.game.performMove(move)
    }
    this.lastMove = move
  }

  validMoves(playerId: string): Move[] {
    if (this.finished) return []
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

  toJSON(): SavedGame {
    return {
      players: this.players.map((p) => ({ id: p.id, name: p.name, score: p.score })),
      turns: this.turns,
      numDice: this.game.lockedDice.length + this.game.freeDice.length,
      targetScore: Number.isFinite(this.targetScore) ? this.targetScore : null,
      dice: {
        locked: this.game.lockedDice.map((d) => d.result()),
        free: this.game.freeDice.map((d) => d.result()),
        state: this.game.state,
      },
      lastMove: this.lastMove,
      lastTurn: this.lastTurn,
      turnScores: this.turnScores.map((turns) => [...turns]),
    }
  }

  static fromJSON(saved: SavedGame, rng: Rng = Math.random): GameManager {
    const players = saved.players.map((p) => {
      const player = new Player(p.id, null, p.name)
      player.addPoints(p.score)
      return player
    })
    const gm = new GameManager(players, {
      numDice: saved.numDice,
      rng,
      targetScore: saved.targetScore ?? Infinity,
    })
    gm.turns = saved.turns
    gm.currentPlayer = players[gm.currentIndex]!
    gm.game.setDice(saved.dice.locked, saved.dice.free)
    gm.game.state = saved.dice.state
    gm.lastMove = saved.lastMove
    gm.lastTurn = saved.lastTurn
    if (Array.isArray(saved.turnScores) && saved.turnScores.length === players.length) {
      gm.turnScores = saved.turnScores.map((turns) => (Array.isArray(turns) ? turns.filter((n) => typeof n === 'number') : []))
    }
    gm.finished = gm.roundCompleteAndTargetReached()
    return gm
  }

  private turnResult(): TurnResult {
    const locked = this.game.lockedDice.map((d) => d.result())
    const tanks = locked.filter((f) => f === 'tanks').length
    const deathrays = locked.filter((f) => f === 'deathray').length
    return {
      playerId: this.currentPlayer.id,
      score: this.game.currentTurnScore(),
      locked,
      bust: tanks > deathrays,
    }
  }

  private roundCompleteAndTargetReached(): boolean {
    return this.currentIndex === 0 && this.players.some((p) => p.score >= this.targetScore)
  }

  private nextPlayer(): void {
    this.turns += 1
    this.currentPlayer = this.players[this.currentIndex]!
    this.finished = this.roundCompleteAndTargetReached()
  }
}
