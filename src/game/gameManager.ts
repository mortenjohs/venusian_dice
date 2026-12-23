// Turn order, overall scores and the end of the game for several players.
// Started as a port of legacy/gamemanager.rb; `state()` still returns the
// exact shape the Ruby web service did (tests/parity.test.ts checks it).
//
// End of game: once a player has reached `targetScore`, the round is played
// out so everyone gets the same number of turns. The highest score wins; a
// tie is a shared win.

import { type DieFace, LIVESTOCK, type Livestock, type Rng } from './dice'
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

/** What a finished turn brought in, kept for the end-of-game charts. */
export interface TurnSummary {
  score: number
  /** Earthlings abducted, by kind: those kept, unless the tanks won (then none). */
  abducted: Record<Livestock, number>
  bust: boolean
  /** Rolls in the turn. These three are missing in games saved before they were recorded. */
  rolls?: number
  /** Dice neither kept nor tanks when the turn ended. */
  diceLeft?: number
  /** Tanks rolled in the turn (all of them are set aside). */
  tanks?: number
}

/** A player's turns summed up, for the end-of-game table. Averages are null if no turn recorded them. */
export interface PlayerStats {
  turns: number
  rollsPerTurn: number | null
  diceLeftPerTurn: number | null
  bestTurn: number
  tanks: number | null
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
  /** Every finished turn, per player. Missing in games saved before it was recorded. */
  turnLog?: TurnSummary[][]
  /** Rolls so far in the turn under way. */
  rolls?: number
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
  /** Every finished turn, per player. */
  private turnLog: TurnSummary[][]
  /** Rolls so far in the turn under way. */
  private rolls = 0
  private finished = false

  constructor(players: readonly Player[], options: GameManagerOptions = {}) {
    if (players.length === 0) throw new Error('GameManager needs at least one player')
    this.players = [...players]
    this.turnLog = this.players.map(() => [])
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
    if (!this.hasTurnLog()) return null
    return this.turnLog.map((turns) => {
      let total = 0
      return [0, ...turns.map((t) => (total += t.score))]
    })
  }

  /**
   * Earthlings abducted by all players together, by kind: the total after
   * every round, starting with 0. Null like scoreHistory.
   */
  get abductionHistory(): Record<Livestock, number[]> | null {
    if (!this.hasTurnLog()) return null
    const rounds = Math.max(...this.turnLog.map((turns) => turns.length))
    const history = {} as Record<Livestock, number[]>
    for (const kind of LIVESTOCK) {
      let total = 0
      history[kind] = [0]
      for (let r = 0; r < rounds; r++) {
        for (const turns of this.turnLog) total += turns[r]?.abducted[kind] ?? 0
        history[kind].push(total)
      }
    }
    return history
  }

  /** Earthlings each player abducted in the whole game, by kind. Null like scoreHistory. */
  get abductionsByPlayer(): Record<Livestock, number>[] | null {
    if (!this.hasTurnLog()) return null
    return this.turnLog.map((turns) => {
      const totals = { cow: 0, human: 0, chicken: 0 }
      for (const t of turns) for (const kind of LIVESTOCK) totals[kind] += t.abducted[kind]
      return totals
    })
  }

  /** Each player's rolls, dice left and tanks per turn, and best turn. Null like scoreHistory. */
  get statsByPlayer(): PlayerStats[] | null {
    if (!this.hasTurnLog()) return null
    const average = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null)
    const recorded = (turns: TurnSummary[], key: 'rolls' | 'diceLeft' | 'tanks') =>
      turns.flatMap((t) => (typeof t[key] === 'number' ? [t[key]] : []))
    return this.turnLog.map((turns) => {
      const tanks = recorded(turns, 'tanks')
      return {
        turns: turns.length,
        rollsPerTurn: average(recorded(turns, 'rolls')),
        diceLeftPerTurn: average(recorded(turns, 'diceLeft')),
        bestTurn: Math.max(0, ...turns.map((t) => t.score)),
        tanks: tanks.length ? tanks.reduce((a, b) => a + b, 0) : null,
      }
    })
  }

  /** False for a game restored from a save without its turns (they no longer add up to the scores). */
  private hasTurnLog(): boolean {
    return this.turnLog.every((turns, i) => turns.reduce((sum, t) => sum + t.score, 0) === this.players[i]!.score)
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
      const abducted = { cow: 0, human: 0, chicken: 0 }
      if (!result.bust) for (const face of result.locked) if (face in abducted) abducted[face as Livestock]++
      this.turnLog[this.currentIndex]!.push({
        score: result.score,
        abducted,
        bust: result.bust,
        rolls: this.rolls,
        diceLeft: this.game.freeDice.length,
        tanks: result.locked.filter((f) => f === 'tanks').length,
      })
      this.rolls = 0
      this.game.performMove(move)
      this.lastTurn = result
      this.nextPlayer()
    } else {
      if (this.game.performMove(move) && move[0] === 'roll') this.rolls++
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
      turnLog: this.turnLog.map((turns) => turns.map((t) => ({ ...t, abducted: { ...t.abducted } }))),
      rolls: this.rolls,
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
    if (Array.isArray(saved.turnLog) && saved.turnLog.length === players.length && saved.turnLog.every(Array.isArray)) {
      gm.turnLog = saved.turnLog.map((turns) => turns.map((t) => ({ ...t, abducted: { ...t.abducted } })))
    }
    gm.rolls = typeof saved.rolls === 'number' ? saved.rolls : 0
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
