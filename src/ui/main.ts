// Runs the game in the page: applies moves, plays AI turns, saves the session
// and wires up the controls. Drawing is in render.ts.

import type { EndGameContext } from '../ai/endgame'
import { AI_LEVEL_IDS, AI_LEVELS } from '../ai/levels'
import type { AiRequest, AiResponse } from '../ai/worker'
import { count, type Move, PASS, ROLL, keepMove } from '../game/game'
import { GameManager } from '../game/gameManager'
import { Player } from '../game/player'
import { isFace } from '../game/dice'
import { captureDice, flightTime, flyMovedDice, hideDiceInFlight, preloadFaces, ROLL_TIME, setDiceMotion, tumbleNewDice } from './animate'
import { $, render, renderRules, renderStatusOnly, type ViewModel } from './render'
import {
  AI_DELAY,
  AI_NAMES,
  humanName,
  isDefaultName,
  AI_SPEED_LABELS,
  type AiSpeed,
  type LogEntry,
  loadOptions,
  loadSession,
  loadSetup,
  MAX_PLAYERS,
  MIN_PLAYERS,
  type Options,
  saveOptions,
  saveSession,
  saveSetup,
  type Seat,
  type SeatKind,
  resolveTheme,
  type Setup,
  type ThemeSetting,
} from './settings'
import { confetti, stopConfetti } from './confetti'
import { renderResults } from './results'
import { Sky } from './sky'
import { countOf, isThemeId, type Theme, THEMES } from './theme'

const LOG_LIMIT = 60

let options: Options = loadOptions()

const currentTheme = (): Theme => THEMES[resolveTheme(options.theme)]

// --- Motion and the night sky ---------------------------------------------------

const deviceReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const sky = new Sky($<HTMLCanvasElement>('sky'))

/** Animations run only if the option is on and the device doesn't ask for reduced motion. */
const motionOn = () => options.animations && !deviceReducedMotion.matches

function applyMotion(): void {
  const motion = motionOn()
  setDiceMotion(motion)
  document.body.classList.toggle('no-motion', !motion)
  sky.set({ snow: resolveTheme(options.theme) === 'christmas', motion })
}
deviceReducedMotion.addEventListener('change', applyMotion)
let setup: Setup
let gm: GameManager
let log: LogEntry[]
let justRolled = false
/** Tanks just rolled, shown with the roll for a moment before they move to the kept area. */
let arrivingTanks: ReadonlySet<number> = new Set()
let arrivingTimer: ReturnType<typeof setTimeout> | undefined
const TANKS_PAUSE = 650
/** With motion: how long tanks rest in their group, once the rolled dice have flown into their groups. */
const TANKS_REST = 350
/** Rolled dice are tumbling, ungrouped, until this time (performance.now()); see ROLL_TIME. */
let rollingUntil = 0
let rollingTimer: ReturnType<typeof setTimeout> | undefined
/** Animate dice moving on the next draw (not after a pass or a new game, where all dice reset). */
let animateNextDraw = false
let aiThinking = false
/** The AI on turn has chosen to end its turn; the pass waits for Continue so its result can be seen. */
let aiTurnDone = false
/** Seat index whose turn waits behind the "pass the device" screen, or null. */
let handoffFor: number | null = null
/** Bumped on every new game, so late AI answers for an old game are ignored. */
let epoch = 0

// --- AI worker -----------------------------------------------------------------

const worker = new Worker(new URL('../ai/worker.ts', import.meta.url), { type: 'module' })
let nextRequestId = 0
const pending = new Map<number, (move: Move) => void>()
worker.onmessage = ({ data }: MessageEvent<AiResponse>) => {
  pending.get(data.id)?.(data.move)
  pending.delete(data.id)
}

function askAi(request: Omit<AiRequest, 'id'>): Promise<Move> {
  const id = nextRequestId++
  return new Promise((resolve) => {
    pending.set(id, resolve)
    worker.postMessage({ ...request, id } satisfies AiRequest)
  })
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// --- Game flow -------------------------------------------------------------------

function currentSeat(): Seat {
  return setup.seats[gm.currentIndex]!
}

function isHumanTurn(): boolean {
  return !gm.isOver && currentSeat().kind === 'human'
}

function startGame(newSetup: Setup): void {
  epoch++
  setup = structuredClone(newSetup)
  const players = setup.seats.map((seat, i) => new Player(`p${i}`, null, seat.name))
  gm = new GameManager(players, { targetScore: setup.targetScore })
  log = []
  justRolled = false
  clearTimeout(rollingTimer)
  clearTimeout(arrivingTimer)
  rollingUntil = 0
  arrivingTanks = new Set()
  aiThinking = false
  aiTurnDone = false
  handoffFor = null
  saveSetup(setup)
  afterChange()
}

function restoreOrStart(): void {
  const session = loadSession()
  if (session) {
    try {
      setup = session.setup
      gm = GameManager.fromJSON(session.game)
      log = session.log
      afterChange()
      return
    } catch {
      // Fall through to a fresh game if the saved one can't be restored.
    }
  }
  startGame(loadSetup())
}

/** Applies a move for the player on turn and logs what happened. */
function apply(move: Move): void {
  const seat = gm.currentIndex
  const game = gm.game
  const theme = currentTheme()
  const tanksBefore = count(game.lockedDice).get('tanks') ?? 0
  const freeBefore = count(game.freeDice)
  const lockedBefore = new Set(game.lockedDice.map((d) => d.id))
  const forcedEnd = move[0] === 'pass' && nothingLeftToKeep()
  const allDiceUsed = game.freeDice.length === 0

  gm.performMove(gm.currentPlayer.id, move)
  justRolled = move[0] === 'roll'
  animateNextDraw = move[0] !== 'pass'
  clearTimeout(arrivingTimer)
  clearTimeout(rollingTimer)
  arrivingTanks = new Set()
  rollingUntil = 0
  if (move[0] === 'roll') {
    arrivingTanks = new Set(game.lockedDice.filter((d) => !lockedBefore.has(d.id)).map((d) => d.id))
    // With motion, the dice first tumble in one row, then fly into their groups.
    const rollTime = motionOn() ? ROLL_TIME : 0
    if (rollTime > 0) {
      rollingUntil = performance.now() + rollTime
      rollingTimer = setTimeout(() => {
        rollingUntil = 0
        animateNextDraw = true
        draw()
      }, rollTime)
    }
    if (arrivingTanks.size > 0) {
      arrivingTimer = setTimeout(() => {
        arrivingTanks = new Set()
        animateNextDraw = true
        draw()
      }, rollTime > 0 ? rollTime + flightTime(game.freeDice.length + arrivingTanks.size) + TANKS_REST : TANKS_PAUSE)
    }
  }

  if (move[0] === 'roll') {
    const tanks = (count(game.lockedDice).get('tanks') ?? 0) - tanksBefore
    const rolled: string[] = []
    for (const [face, n] of count(game.freeDice)) if (isFace(face)) rolled.push(countOf(theme, face, n))
    if (tanks > 0) rolled.push(countOf(theme, 'tanks', tanks))
    addLog(seat, 'roll', `rolled ${rolled.join(', ')}.`)
  } else if (move[0] === 'keep') {
    addLog(seat, 'keep', `kept ${countOf(theme, move[1], freeBefore.get(move[1]) ?? 0)}.`)
  } else if (move[0] === 'pass') {
    const result = gm.lastTurn!
    if (forcedEnd) addLog(seat, 'keep', allDiceUsed ? 'used every die: turn over.' : 'had nothing to keep: turn over.')
    if (result.bust) addLog(seat, 'bust', `was beaten by the ${theme.faces.tanks.many.toLowerCase()}: 0 points.`)
    else addLog(seat, 'bank', `banked ${result.score} point${result.score === 1 ? '' : 's'} (total ${gm.allPlayers[seat]!.score}).`)
    if (gm.isOver) {
      const winners = gm.winners
      const winnerSeat = gm.allPlayers.indexOf(winners[0]!)
      const others = winners.slice(1).map((w) => w.name).join(' and ')
      addLog(winnerSeat, 'end', winners.length === 1 ? `wins with ${winners[0]!.score}!` : `and ${others} share the win with ${winners[0]!.score}!`)
      celebrate = true
    } else if (isHumanTurn() && setup.seats.filter((s) => s.kind === 'human').length > 1 && seat !== gm.currentIndex) {
      handoffFor = gm.currentIndex
    }
  }
  afterChange()
}

function addLog(seat: number, kind: LogEntry['kind'], text: string): void {
  log.push({ seat, kind, text })
  if (log.length > LOG_LIMIT) log.splice(0, log.length - LOG_LIMIT)
}

function afterChange(): void {
  saveSession({ setup, game: gm.toJSON(), log })
  draw()
  if (celebrate) {
    celebrate = false
    showResults(true)
  }
  void playAiIfNeeded()
}

// --- End of game ------------------------------------------------------------------

/** The game has just ended: open the results with confetti after the next draw. */
let celebrate = false
const resultsDialog = $<HTMLDialogElement>('dlg-results')
const confettiCanvas = $<HTMLCanvasElement>('confetti')

const CONFETTI_COLORS = {
  standard: ['#5be36b', '#ffd24a', '#338ced', '#e76624', '#e24d8b', '#9887ef', '#ffffff'],
  christmas: ['#e23b3b', '#1fa34a', '#ffd24a', '#ffffff', '#c9d6ff'],
} as const

function showResults(withConfetti: boolean): void {
  renderResults(gm, setup.seats, currentTheme())
  resultsDialog.returnValue = ''
  if (!resultsDialog.open) resultsDialog.showModal()
  // Play again has the focus (Enter starts a new game), but the popup starts at the top.
  $('btn-results-again').focus({ preventScroll: true })
  resultsDialog.scrollTop = 0
  if (withConfetti && motionOn()) confetti(confettiCanvas, CONFETTI_COLORS[resolveTheme(options.theme)])
}

resultsDialog.addEventListener('close', () => {
  stopConfetti(confettiCanvas)
  if (resultsDialog.returnValue === 'again') startGame(setup)
})

/** Nothing can be kept (after a roll, or every die is kept): the turn is over and only passing is left. */
function nothingLeftToKeep(): boolean {
  if (gm.isOver) return false
  const moves = gm.game.validMoves()
  return moves.length === 1 && moves[0]![0] === 'pass'
}

const isRolling = () => rollingUntil > 0

function viewModel(): ViewModel {
  return {
    gm,
    seats: setup.seats,
    theme: currentTheme(),
    log,
    humanMoves: isHumanTurn() && handoffFor === null && !isRolling() ? gm.game.validMoves() : [],
    aiThinking,
    aiTurnDone,
    justRolled,
    rolling: isRolling(),
    arrivingTanks,
  }
}

function draw(): void {
  const vm = viewModel()
  const before = animateNextDraw ? captureDice() : null
  render(vm)
  if (before) flyMovedDice(before)
  hideDiceInFlight()
  const faces = Object.entries(vm.theme.image).filter(([face]) => face !== 'undecided').map(([, src]) => src)
  preloadFaces(faces)
  if (justRolled) tumbleNewDice(faces)
  animateNextDraw = false
  justRolled = false
  const handoff = $('handoff')
  handoff.hidden = handoffFor === null
  if (handoffFor !== null) {
    $('handoff-name').textContent = setup.seats[handoffFor]!.name
    $('btn-handoff').focus()
  } else if (aiTurnDone) {
    $('btn-continue').focus({ preventScroll: true })
  }
}

async function playAiIfNeeded(): Promise<void> {
  if (aiThinking || aiTurnDone || gm.isOver) return
  const seat = currentSeat()
  if (seat.kind === 'human') return
  const myEpoch = epoch
  aiThinking = true
  renderStatusOnly(viewModel())
  const started = performance.now()
  const context: EndGameContext = {
    scores: gm.allPlayers.map((p) => p.score),
    current: gm.currentIndex,
    targetScore: gm.targetScore,
  }
  const move = await askAi({
    level: seat.kind,
    context,
    locked: gm.game.lockedDice.map((d) => d.result()),
    free: gm.game.freeDice.map((d) => d.result()),
    state: gm.game.state,
  })
  // Think for at least the AI delay, and don't move while the dice are still rolling.
  await sleep(Math.max(0, AI_DELAY[options.aiSpeed] - (performance.now() - started), rollingUntil - performance.now()))
  if (myEpoch !== epoch) return
  aiThinking = false
  // With someone at the device, wait for them before the turn ends (and its dice are cleared).
  if (move[0] === 'pass' && setup.seats.some((s) => s.kind === 'human')) {
    aiTurnDone = true
    draw()
    return
  }
  apply(move)
}

function continueAfterAi(): void {
  if (!aiTurnDone) return
  aiTurnDone = false
  apply(PASS)
}

function humanMove(move: Move): void {
  if (!isHumanTurn() || handoffFor !== null) return
  if (!gm.game.validMoves().some((m) => m[0] === move[0] && m[1] === move[1])) return
  apply(move)
}

// --- New game dialog -------------------------------------------------------------

const newDialog = $<HTMLDialogElement>('dlg-new')

function seatRow(seat: Seat): HTMLLIElement {
  const li = document.createElement('li')
  const name = Object.assign(document.createElement('input'), { value: seat.name, maxLength: 20, required: true, ariaLabel: 'Name' })
  const kind = Object.assign(document.createElement('select'), { ariaLabel: 'Player type' })
  kind.append(new Option('Human', 'human'), ...AI_LEVEL_IDS.map((l) => new Option(`AI · ${AI_LEVELS[l].label}`, l)))
  kind.value = seat.kind
  kind.title = seat.kind === 'human' ? '' : AI_LEVELS[seat.kind].description
  kind.addEventListener('change', () => {
    kind.title = kind.value === 'human' ? '' : AI_LEVELS[kind.value as keyof typeof AI_LEVELS].description
    // A made-up name follows the switch between human and AI; a typed one stays.
    const wasHuman = /^Player \d+$/.test(name.value) || name.value === 'You'
    if (isDefaultName(name.value) && wasHuman !== (kind.value === 'human')) {
      name.value = kind.value === 'human' ? humanName([...$('seat-list').children].indexOf(li)) : unusedAiName()
    }
  })
  const remove = Object.assign(document.createElement('button'), { type: 'button', className: 'icon-button', textContent: '✕', ariaLabel: 'Remove player' })
  remove.addEventListener('click', () => {
    li.remove()
    updateSeatButtons()
  })
  li.append(name, kind, remove)
  return li
}

function unusedAiName(): string {
  const used = new Set([...$('seat-list').querySelectorAll('input')].map((i) => i.value))
  return AI_NAMES.find((n) => !used.has(n)) ?? AI_NAMES[0]!
}

function updateSeatButtons(): void {
  const rows = $('seat-list').children.length
  $<HTMLButtonElement>('btn-add-seat').disabled = rows >= MAX_PLAYERS
  for (const button of $('seat-list').querySelectorAll<HTMLButtonElement>('.icon-button')) button.disabled = rows <= MIN_PLAYERS
}

function openNewGame(): void {
  $('seat-list').replaceChildren(...setup.seats.map(seatRow))
  $<HTMLInputElement>('target').value = String(setup.targetScore)
  updateSeatButtons()
  newDialog.showModal()
}

$('btn-add-seat').addEventListener('click', () => {
  $('seat-list').append(seatRow({ name: unusedAiName(), kind: 'medium' }))
  updateSeatButtons()
})

$('btn-new-cancel').addEventListener('click', () => newDialog.close())

$('form-new').addEventListener('submit', (event) => {
  event.preventDefault()
  const seats: Seat[] = [...$('seat-list').children].map((li, i) => {
    const name = li.querySelector('input')!.value.trim() || humanName(i)
    return { name, kind: li.querySelector('select')!.value as SeatKind }
  })
  const target = Math.round(Number($<HTMLInputElement>('target').value))
  newDialog.close()
  startGame({ seats, targetScore: Number.isFinite(target) && target > 0 ? target : 25 })
})

// --- Options and rules -----------------------------------------------------------

const themeSelect = $<HTMLSelectElement>('opt-theme')
const speedSelect = $<HTMLSelectElement>('opt-speed')
themeSelect.append(
  new Option('Automatic (Christmas in December)', 'auto'),
  ...Object.entries(THEMES).map(([id, t]) => new Option(t.label, id)),
)
const animationsBox = $<HTMLInputElement>('opt-animations')
speedSelect.append(...Object.entries(AI_SPEED_LABELS).map(([id, label]) => new Option(label, id)))

$('btn-options').addEventListener('click', () => {
  themeSelect.value = options.theme
  animationsBox.checked = options.animations
  $('opt-animations-note').hidden = !deviceReducedMotion.matches
  speedSelect.value = options.aiSpeed
  $<HTMLDialogElement>('dlg-options').showModal()
})
themeSelect.addEventListener('change', () => {
  const value = themeSelect.value
  if (value === 'auto' || isThemeId(value)) options = { ...options, theme: value as ThemeSetting }
  saveOptions(options)
  applyMotion()
  draw()
})
animationsBox.addEventListener('change', () => {
  options = { ...options, animations: animationsBox.checked }
  saveOptions(options)
  applyMotion()
})
speedSelect.addEventListener('change', () => {
  options = { ...options, aiSpeed: speedSelect.value as AiSpeed }
  saveOptions(options)
})

$('btn-about').addEventListener('click', () => $<HTMLDialogElement>('dlg-about').showModal())

$('btn-rules').addEventListener('click', () => {
  renderRules(currentTheme())
  $<HTMLDialogElement>('dlg-rules').showModal()
})

// --- Controls --------------------------------------------------------------------

$('btn-new').addEventListener('click', openNewGame)
$('btn-roll').addEventListener('click', () => humanMove(ROLL))
$('btn-bank').addEventListener('click', () => humanMove(PASS))
$('btn-continue').addEventListener('click', continueAfterAi)
$('btn-handoff').addEventListener('click', () => {
  handoffFor = null
  draw()
})
$('rolled').addEventListener('click', (event) => {
  const face = (event.target as HTMLElement).closest<HTMLElement>('button.group')?.dataset.face
  if (face && isFace(face)) humanMove(keepMove(face))
})
$('status').addEventListener('click', (event) => {
  const id = (event.target as HTMLElement).id
  if (id === 'btn-again') startGame(setup)
  else if (id === 'btn-results') showResults(false)
})

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return
  if ((event.target as HTMLElement).closest('input, select, textarea')) return
  const key = event.key.toLowerCase()
  if (key === 'r') humanMove(ROLL)
  else if (key === 'b') humanMove(PASS)
  else if (key === 'c' || (key === 'enter' && aiTurnDone && !(event.target as HTMLElement).closest('button'))) continueAfterAi()
})

applyMotion()
restoreOrStart()
