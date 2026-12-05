// Replays games recorded from the legacy Ruby code (legacy/export_fixtures.rb)
// and checks the TypeScript port produces the same state after every move.

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { type Face, SIDES } from '../src/game/dice'
import type { Move } from '../src/game/game'
import { GameManager, type GameView } from '../src/game/gameManager'
import { Player } from '../src/game/player'

interface Trace {
  games: {
    players: string[]
    steps: {
      player_id: string
      move: [string, string | null]
      rolls: Face[]
      views: Record<string, GameView>
    }[]
  }[]
}

const trace: Trace = JSON.parse(
  readFileSync(new URL('./fixtures/ruby-trace.json', import.meta.url), 'utf8'),
)

/** An Rng that makes the dice land on the given faces, in order. */
function scriptedRng() {
  const queue: Face[] = []
  const rng = () => {
    const face = queue.shift()
    if (face === undefined) throw new Error('unexpected roll')
    return (SIDES.indexOf(face) + 0.5) / SIDES.length
  }
  return { queue, rng }
}

describe('parity with the Ruby GameManager', () => {
  it('has a trace to replay', () => {
    expect(trace.games.length).toBeGreaterThan(0)
  })

  trace.games.forEach((recorded, g) => {
    it(`replays game ${g} (${recorded.steps.length} moves)`, () => {
      const { queue, rng } = scriptedRng()
      // The Ruby game never ended, so neither does this one.
      const gm = new GameManager(
        recorded.players.map((id) => new Player(id)),
        { numDice: 13, rng, targetScore: Infinity },
      )
      recorded.steps.forEach((step, i) => {
        queue.push(...step.rolls)
        gm.performMove(step.player_id, step.move as unknown as Move)
        expect(queue, `game ${g} step ${i}: unused rolls`).toHaveLength(0)
        for (const id of recorded.players) {
          expect(gm.state(id), `game ${g} step ${i}, view of ${id}`).toEqual(step.views[id])
        }
      })
    })
  })
})
