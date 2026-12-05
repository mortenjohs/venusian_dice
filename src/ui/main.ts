// Port of the script in legacy/public/game.html plus the routes in
// legacy/webservice.rb. The page talks to an in-memory GameManager instead
// of the server, and the AI runs in a Web Worker.

import type { AiRequest } from '../ai/worker'
import { MontyPlayer } from '../ai/monty'
import type { Face } from '../game/dice'
import { type Move, PASS, ROLL, keepMove } from '../game/game'
import { GameManager, type GameView } from '../game/gameManager'
import { Player } from '../game/player'

const AI_DIFFICULTY = 9 // 2**n playouts per move
const AI_ID = `AI${AI_DIFFICULTY}`
const USER_ID = 'Player'

let gameManager: GameManager | null = null
const aiWorker = new Worker(new URL('../ai/worker.ts', import.meta.url), { type: 'module' })

const $ = (id: string) => document.getElementById(id)!

function disableUi(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>('#ui button')) button.disabled = true
}

function dieImages(faces: readonly string[]): string {
  // Same markup as the original; an empty list shows gfx/icon.png.
  return "<img height='75%' src='gfx/" + faces.join("icon.png'> <img height='75%' src='gfx/") + "icon.png'>"
}

function update(state: GameView): void {
  $('current_player').textContent = 'Current Player: ' + state.player
  $('score').textContent = 'Score: ' + state.score
  $('locked').innerHTML = 'Locked:<br>' + dieImages(state.locked)
  $('free').innerHTML = 'Free:<br>' + dieImages(state.free)
  $('last_move').textContent = 'Last move: ' + state.last_move.map((p) => p ?? '').join(' ')
  for (const move of state.valid_moves) {
    const button = document.getElementById(move.map((p) => p ?? '').join(''))
    if (button instanceof HTMLButtonElement) button.disabled = false
  }
  $('scores').textContent =
    'Overall scores: ' + state.overall_score.map((s) => s.join(': ') + ' -- ').join('')
}

function userMove(move: Move): void {
  disableUi()
  if (!gameManager) return
  gameManager.performMove(USER_ID, move)
  update(gameManager.state(USER_ID))
}

function nextMove(): void {
  disableUi()
  const gm = gameManager
  if (!gm) return
  const request: AiRequest = {
    locked: gm.game.lockedDice.map((d) => d.result()),
    free: gm.game.freeDice.map((d) => d.result()),
    state: gm.game.state,
    depth: 2 ** AI_DIFFICULTY,
  }
  aiWorker.onmessage = ({ data: move }: MessageEvent<Move>) => {
    if (gm !== gameManager) return // a new game was started meanwhile
    gm.performMove(AI_ID, move)
    update(gm.state(USER_ID))
  }
  aiWorker.postMessage(request)
}

function newGame(): void {
  disableUi()
  gameManager = new GameManager([
    new Player(USER_ID),
    new Player(AI_ID, new MontyPlayer(2 ** AI_DIFFICULTY)),
  ])
  update(gameManager.state(USER_ID))
}

$('roll').addEventListener('click', () => userMove(ROLL))
$('pass').addEventListener('click', () => userMove(PASS))
$('next').addEventListener('click', nextMove)
$('new_game').addEventListener('click', newGame)
for (const face of ['deathray', 'chicken', 'cow', 'human'] satisfies Face[]) {
  $('keep' + face).addEventListener('click', () => userMove(keepMove(face)))
}

disableUi()
