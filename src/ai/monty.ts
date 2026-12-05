// Monte Carlo move choice. Started as a port of legacy/monty_player.rb.
//
// For each valid move, plays `depth` random continuations of the turn from a
// copy of the position and scores the move by the mean value of where they
// end. Passing is valued at the current turn score. Never passes on a zero
// score while free dice remain.
//
// Unlike the Ruby version, a continuation ends when it randomly passes. (Ruby
// went on to play a fresh turn and counted that turn's score instead.)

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

  /** Valid moves with their expected points, best first. */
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
        for (;;) {
          const vm = playout.validMoves()
          if (vm.length === 1 && vm[0]![0] === 'pass') break
          const next = sample(vm, this.rng)
          if (next[0] === 'pass') break
          playout.performMove(next)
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
