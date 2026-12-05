// Port of legacy/random_player.rb (which is broken in Ruby) and Game#random_move
// (which works): a random valid move, but never passing on a zero score while
// free dice remain.

import { type Rng, sample } from '../game/dice'
import type { Game, Move } from '../game/game'
import type { Ai } from '../game/player'

export class RandomPlayer implements Ai {
  constructor(private readonly rng: Rng = Math.random) {}

  nextMove(game: Game): Move {
    let moves = game.validMoves()
    if (moves.length > 1 && game.currentTurnScore() === 0 && game.freeDice.length > 0) {
      moves = moves.filter((m) => m[0] !== 'pass')
    }
    return sample(moves, this.rng)
  }
}
