// Plays full games (first to 25, round finished) between two AI levels and
// reports how often each wins. Seats alternate so neither always goes first.
// Replaces legacy/gametester1.rb.
//
// Usage: npm run bench -- <levelA> <levelB> [games=100]
//   levels: easy, medium, hard, expert

import { seededRng } from '../src/ai/endgame'
import { type AiLevel, createAi, isAiLevel } from '../src/ai/levels'
import { GameManager } from '../src/game/gameManager'
import { Player } from '../src/game/player'

function level(spec: string | undefined, fallback: AiLevel): AiLevel {
  if (spec === undefined) return fallback
  if (!isAiLevel(spec)) throw new Error(`unknown level ${spec}`)
  return spec
}

const a = level(process.argv[2], 'hard')
const b = level(process.argv[3], 'expert')
if (a === b) throw new Error('pick two different levels')
const games = Number(process.argv[4] ?? 100)
const rng = seededRng(42)
const wins: Record<string, number> = { [a]: 0, [b]: 0, draw: 0 }
let turns = 0

for (let g = 0; g < games; g++) {
  const seats = g % 2 === 0 ? [a, b] : [b, a]
  const gm = new GameManager(seats.map((l, i) => new Player(`${i}`, null, l)), { rng })
  while (!gm.isOver) {
    // One AI per turn: Expert's valuation depends on the scores at the start of the turn.
    const context = { scores: gm.allPlayers.map((p) => p.score), current: gm.currentIndex, targetScore: gm.targetScore }
    const ai = createAi(seats[gm.currentIndex]!, context, rng)
    const player = gm.currentPlayer
    while (gm.currentPlayer === player && !gm.isOver) {
      gm.performMove(player.id, ai.nextMove(gm.game.copyGameState()))
    }
    turns++
  }
  const winners = gm.winners
  if (winners.length > 1) wins.draw!++
  else wins[winners[0]!.name]!++
  if ((g + 1) % 100 === 0) console.log(`${g + 1} games`, wins)
}

const pct = (n: number) => `${((100 * n) / games).toFixed(1)}%`
console.log(`\n${games} games, ${(turns / games).toFixed(1)} turns per game`)
console.log(`${a}: ${pct(wins[a]!)}  ${b}: ${pct(wins[b]!)}  draws: ${pct(wins.draw!)}`)
