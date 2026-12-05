// Port of legacy/monty_player.rb: Monte Carlo move choice.
//
// For each valid move, plays `depth` random games from a copy of the position
// and scores the move by the mean final turn score. Passing scores the current
// turn score. Never passes on a zero score while free dice remain.
//
// Kept as in Ruby: a playout that randomly passes starts a fresh turn and
// keeps playing, so its result is the score of that later turn.

import { type Rng, sample } from '../game/dice'
import type { Game, Move } from '../game/game'
import type { Ai } from '../game/player'

export interface ScoredMove {
  move: Move
  score: number
}

export class MontyPlayer implements Ai {
  constructor(
    private readonly depth = 1024,
    private readonly rng: Rng = Math.random,
  ) {}

  nextMove(game: Game): Move {
    return this.scoreMoves(game)[0]!.move
  }

  /** Valid moves with their expected scores, best first. */
  scoreMoves(game: Game): ScoredMove[] {
    let moves: ScoredMove[] = []
    for (const move of game.validMoves()) {
      if (move[0] === 'pass') {
        moves.push({ move, score: game.currentTurnScore() })
        continue
      }
      let total = 0
      for (let i = 0; i < this.depth; i++) {
        const playout = game.copyGameState(this.rng)
        playout.performMove(move)
        let vm = playout.validMoves()
        while (!(vm.length === 1 && vm[0]![0] === 'pass')) {
          playout.performMove(sample(vm, this.rng))
          vm = playout.validMoves()
        }
        total += playout.currentTurnScore()
      }
      moves.push({ move, score: total / this.depth })
    }
    if (moves.length > 1 && game.currentTurnScore() === 0 && game.freeDice.length > 0) {
      moves = moves.filter((m) => m.move[0] !== 'pass')
    }
    return moves.sort((a, b) => b.score - a.score)
  }
}
