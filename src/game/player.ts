// Port of legacy/player.rb

import type { Game, Move } from './game'

/** Something that picks a move for the player on turn. Gets its own copy of the game. */
export interface Ai {
  nextMove(game: Game): Move
}

export class Player {
  score = 0

  constructor(
    readonly id: string,
    readonly ai: Ai | null = null,
    readonly name: string = id,
  ) {}

  addPoints(points: number): void {
    this.score += points
  }
}
