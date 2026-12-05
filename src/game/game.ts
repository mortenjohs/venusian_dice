// Port of legacy/game.rb: one player's turn.
//
// Differences from the Ruby version, none of which change the rules:
// - No console output (Ruby's `print` flags and `print_situation`).
// - Randomness comes from an injected Rng.
// - The duplicate Monte Carlo AI (`calculate_valid_moves_scores`,
//   `calculate_best_move`, `random_move`) lives in src/ai/ instead.

import { Dice, type DieFace, type Face, LIVESTOCK, type Rng, SHORTHANDS } from './dice'

export type GameState = 'can_roll' | 'keep' | 'passed'

export type Move =
  | readonly ['roll', null]
  | readonly ['pass', null]
  | readonly ['keep', Face]
  | readonly ['next', null] // GameManager only: "let the player on turn move"

export const ROLL: Move = ['roll', null]
export const PASS: Move = ['pass', null]
export const NEXT: Move = ['next', null]
export const keepMove = (face: Face): Move => ['keep', face]

export function sameMove(a: Move, b: Move): boolean {
  return a[0] === b[0] && a[1] === b[1]
}

/** Counts faces in order of first appearance, like Ruby's `group_by`. */
export function count(dice: readonly Dice[]): Map<DieFace, number> {
  const counts = new Map<DieFace, number>()
  for (const d of dice) counts.set(d.result(), (counts.get(d.result()) ?? 0) + 1)
  return counts
}

export class Game {
  state: GameState = 'can_roll'
  lockedDice: Dice[] = []
  freeDice: Dice[] = []
  private readonly dice: Dice[] = []

  constructor(
    numberOfDice = 13,
    private readonly rng: Rng = Math.random,
  ) {
    for (let i = 0; i < numberOfDice; i++) this.dice.push(new Dice(i))
    this.readyNextPlayer()
  }

  readyNextPlayer(): void {
    this.clearDice()
    this.state = 'can_roll'
  }

  clearDice(): void {
    for (const d of this.dice) d.reset()
    this.lockedDice = []
    this.freeDice = [...this.dice]
  }

  roll(): boolean {
    if (this.state !== 'can_roll' || this.freeDice.length === 0) return false
    for (const d of this.freeDice) {
      d.reset()
      d.roll(this.rng)
    }
    this.lockDice('tanks')
    this.state = 'keep'
    return true
  }

  keep(type: Face | keyof typeof SHORTHANDS): boolean {
    const face: Face = SHORTHANDS[type] ?? (type as Face)
    const free = count(this.freeDice)
    const locked = count(this.lockedDice)
    if (
      this.state === 'keep' &&
      free.has(face) &&
      (!locked.has(face) || face === 'deathray' || face === 'tanks')
    ) {
      this.lockDice(face)
      this.state = 'can_roll'
      return true
    }
    return false
  }

  currentTurnScore(): number {
    let score = 0
    const counts = count(this.lockedDice)
    // Lose the turn's livestock if tanks outnumber deathrays.
    if (!((counts.get('tanks') ?? 0) > (counts.get('deathray') ?? 0))) {
      for (const stock of LIVESTOCK) score += counts.get(stock) ?? 0
      if (LIVESTOCK.every((stock) => counts.has(stock))) score += 3
    }
    return score
  }

  pass(): void {
    this.state = 'passed'
    this.readyNextPlayer()
  }

  validMoves(): Move[] {
    const moves: Move[] = []
    if (this.lockedDice.length !== 0) moves.push(PASS)
    if (this.state === 'can_roll' && this.freeDice.length > 0) {
      moves.push(ROLL)
    } else if (this.state === 'keep') {
      const locked = count(this.lockedDice)
      for (const type of count(this.freeDice).keys()) {
        if (type === 'deathray') {
          moves.push(keepMove(type))
        } else if ((LIVESTOCK as readonly DieFace[]).includes(type) && !locked.has(type)) {
          moves.push(keepMove(type as Face))
        }
      }
    }
    return moves
  }

  /** Applies the move if it is valid; returns whether it was applied. */
  performMove(move: Move): boolean {
    if (!this.validMoves().some((m) => sameMove(m, move))) return false
    switch (move[0]) {
      case 'pass':
        this.pass()
        break
      case 'roll':
        this.roll()
        break
      case 'keep':
        this.keep(move[1])
        break
    }
    return true
  }

  /** Puts the given faces on the dice: the first ones locked, the rest free. */
  setDice(lockedFaces: readonly DieFace[], freeFaces: readonly DieFace[]): void {
    this.clearDice()
    for (const face of lockedFaces) {
      const d = this.freeDice.shift()!
      d.set(face)
      this.lockedDice.push(d)
    }
    for (const face of freeFaces) {
      const d = this.freeDice.shift()!
      d.set(face)
      this.freeDice.push(d)
    }
  }

  copyGameState(rng: Rng = this.rng): Game {
    const copy = new Game(this.dice.length, rng)
    copy.setDice(
      this.lockedDice.map((d) => d.result()),
      this.freeDice.map((d) => d.result()),
    )
    copy.state = this.state
    return copy
  }

  private lockDice(type: Face): void {
    this.lockedDice.push(...this.freeDice.filter((d) => d.result() === type))
    this.freeDice = this.freeDice.filter((d) => d.result() !== type)
  }
}
