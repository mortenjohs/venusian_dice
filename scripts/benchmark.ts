// Port of legacy/gametester1.rb: MontyPlayer vs RandomPlayer, first to 25 points,
// at increasing search depths (2, 4, 8, ...).
//
// Usage: npm run bench -- [maxDepthExponent=11] [gamesPerDepth=20]

import { MontyPlayer } from '../src/ai/monty'
import { RandomPlayer } from '../src/ai/random'
import { Game, type Move, ROLL } from '../src/game/game'
import { type Ai, Player } from '../src/game/player'

const maxExponent = Number(process.argv[2] ?? 11)
const gamesPerDepth = Number(process.argv[3] ?? 20)
const TARGET = 25

/** One full turn: roll first, then let the AI choose until it passes. */
function playTurn(ai: Ai): number {
  const game = new Game()
  let move: Move = ROLL
  while (move[0] !== 'pass') {
    game.performMove(move)
    move = ai.nextMove(game)
  }
  return game.currentTurnScore()
}

const victories: Record<number, Record<string, number>> = {}

for (let n = 1; n <= maxExponent; n++) {
  const depth = 2 ** n
  const tally: Record<string, number> = {}
  for (let g = 0; g < gamesPerDepth; g++) {
    const players = [
      { name: 'Random', player: new Player('Random'), ai: new RandomPlayer() as Ai },
      { name: 'MC', player: new Player('MC'), ai: new MontyPlayer(depth) as Ai },
    ]
    while (players.every((p) => p.player.score < TARGET)) {
      for (const p of players) p.player.addPoints(playTurn(p.ai))
    }
    const [first, second] = [...players].sort((a, b) => b.player.score - a.player.score)
    const result = first!.player.score === second!.player.score ? 'Draw' : first!.name
    tally[result] = (tally[result] ?? 0) + 1
  }
  victories[depth] = tally
  console.log(depth, tally)
}

console.log(victories)
