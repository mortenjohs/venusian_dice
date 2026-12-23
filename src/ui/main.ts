// Runs the game in the page: applies moves, plays AI turns, saves the session
// and wires up the controls. Drawing is in render.ts.

import type { EndGameContext } from '../ai/endgame'
import { AI_LEVEL_IDS } from '../ai/levels'
import type { AiRequest, AiResponse } from '../ai/worker'
import { count, type Move, PASS, ROLL, keepMove } from '../game/game'
import { GameManager } from '../game/gameManager'
import { Player } from '../game/player'
import { type Face, isFace } from '../game/dice'
import { captureDice, flightTime, flyMovedDice, hideDiceInFlight, preloadFaces, ROLL_TIME, setDiceMotion, tumbleNewDice } from './animate'
import { $, render, renderRules, renderStatusOnly, type ViewModel } from './render'
import {
  AI_DELAY,
  AI_NAMES,
  humanName,
  isDefaultHuman,
  isDefaultName,
  shuffled,
  translatedName,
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
  isFirstVisit,
  type Seat,
  type SeatKind,
  resolveTheme,
  type Setup,
  type ThemeSetting,
} from './settings'
import { confetti, stopConfetti } from './confetti'
import { renderResults } from './results'
import { Sky } from './sky'
import { isLanguage, LANGUAGE_IDS, LANGUAGES, type LanguageSetting, type LogEvent, resolveLanguage, setLanguage, t } from './i18n'
import { getTheme, isThemeId, type Theme, THEME_IDS } from './theme'
import { Tips } from './tips'

const LOG_LIMIT = 60

/** Checked before anything is saved: a first visit gets the welcome and the tips. */
const firstVisit = isFirstVisit()

let options: Options = loadOptions()

const currentTheme = (): Theme => getTheme(resolveTheme(options.theme))

setLanguage(resolveLanguage(options.language))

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

const tips = new Tips($('tip'))
tips.onDismiss = () => updateTips()
if (firstVisit) tips.reset(true)
/** No tip before the welcome has been seen. */
let welcomePending = firstVisit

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
  if (setup.randomOrder) setup.seats = shuffled(setup.seats)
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
  tips.hide()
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
    const faces: [Face, number][] = []
    for (const [face, n] of count(game.freeDice)) if (isFace(face)) faces.push([face, n])
    if (tanks > 0) faces.push(['tanks', tanks])
    addLog(seat, 'roll', { type: 'rolled', faces })
  } else if (move[0] === 'keep') {
    addLog(seat, 'keep', { type: 'kept', face: move[1], n: freeBefore.get(move[1]) ?? 0 })
  } else if (move[0] === 'pass') {
    const result = gm.lastTurn!
    if (forcedEnd) addLog(seat, 'keep', { type: allDiceUsed ? 'usedEveryDie' : 'nothingToKeep' })
    if (result.bust) addLog(seat, 'bust', { type: 'bust' })
    else addLog(seat, 'bank', { type: 'banked', score: result.score, total: gm.allPlayers[seat]!.score })
    if (gm.isOver) {
      const winners = gm.winners
      const winnerSeat = gm.allPlayers.indexOf(winners[0]!)
      const score = winners[0]!.score
      addLog(winnerSeat, 'end', winners.length === 1 ? { type: 'wins', score } : { type: 'shareWin', others: winners.slice(1).map((w) => w.name), score })
      celebrate = true
    } else if (isHumanTurn() && setup.seats.filter((s) => s.kind === 'human').length > 1 && seat !== gm.currentIndex) {
      handoffFor = gm.currentIndex
    }
  }
  afterChange()
}

function addLog(seat: number, kind: LogEntry['kind'], event: LogEvent): void {
  log.push({ seat, kind, event })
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
  updateTips()
}

function updateTips(): void {
  const blocked = welcomePending || handoffFor !== null || !!document.querySelector('dialog[open]')
  const context = { gm, seats: setup.seats, humanMoves: viewModel().humanMoves, settling: isRolling() || arrivingTanks.size > 0 }
  tips.update(context, currentTheme(), blocked, motionOn())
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
  tips.hide()
  apply(PASS)
}

function humanMove(move: Move): void {
  if (!isHumanTurn() || handoffFor !== null) return
  if (!gm.game.validMoves().some((m) => m[0] === move[0] && m[1] === move[1])) return
  tips.hide()
  apply(move)
}

// --- New game dialog -------------------------------------------------------------

const newDialog = $<HTMLDialogElement>('dlg-new')

function seatRow(seat: Seat): HTMLLIElement {
  const li = document.createElement('li')
  const name = Object.assign(document.createElement('input'), { value: seat.name, maxLength: 20, required: true, ariaLabel: t.nameLabel })
  const kind = Object.assign(document.createElement('select'), { ariaLabel: t.playerTypeLabel })
  kind.append(new Option(t.human, 'human'), ...AI_LEVEL_IDS.map((l) => new Option(t.ai(t.aiLevels[l].label), l)))
  kind.value = seat.kind
  const describe = () => (kind.title = kind.value === 'human' ? '' : t.aiLevels[kind.value as keyof typeof t.aiLevels].description)
  describe()
  kind.addEventListener('change', () => {
    describe()
    // A made-up name follows the switch between human and AI; a typed one stays.
    const wasHuman = isDefaultHuman(name.value)
    if (isDefaultName(name.value) && wasHuman !== (kind.value === 'human')) {
      name.value = kind.value === 'human' ? humanName([...$('seat-list').children].indexOf(li)) : unusedAiName()
    }
  })
  const remove = Object.assign(document.createElement('button'), { type: 'button', className: 'icon-button', textContent: '✕', ariaLabel: t.removePlayer })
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
  // Default human names in the current language ("Player 2" becomes "Joueur 2").
  const seats = setup.seats.map((seat) => (seat.kind === 'human' ? { ...seat, name: translatedName(seat.name) } : seat))
  $('seat-list').replaceChildren(...seats.map(seatRow))
  $<HTMLInputElement>('target').value = String(setup.targetScore)
  $<HTMLInputElement>('random-order').checked = !!setup.randomOrder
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
  startGame({ seats, targetScore: Number.isFinite(target) && target > 0 ? target : 25, randomOrder: $<HTMLInputElement>('random-order').checked })
})

// --- Options and rules -----------------------------------------------------------

const themeSelect = $<HTMLSelectElement>('opt-theme')
const speedSelect = $<HTMLSelectElement>('opt-speed')
const languageSelect = $<HTMLSelectElement>('opt-language')
const animationsBox = $<HTMLInputElement>('opt-animations')

/** Fills the option lists in the current language and shows the current choices. */
function fillOptions(): void {
  themeSelect.replaceChildren(new Option(t.themeAuto, 'auto'), ...THEME_IDS.map((id) => new Option(t.themes[id].label, id)))
  speedSelect.replaceChildren(...Object.entries(t.aiSpeeds).map(([id, label]) => new Option(label, id)))
  // Each language under its own name, so it can be found whatever the page is in.
  languageSelect.replaceChildren(new Option(t.languageAuto, 'auto'), ...LANGUAGE_IDS.map((id) => new Option(LANGUAGES[id].native, id)))
  themeSelect.value = options.theme
  speedSelect.value = options.aiSpeed
  languageSelect.value = options.language
  animationsBox.checked = options.animations
}

$('btn-options').addEventListener('click', () => {
  fillOptions()
  $('opt-animations-note').hidden = !deviceReducedMotion.matches
  $<HTMLDialogElement>('dlg-options').showModal()
})
languageSelect.addEventListener('change', () => {
  const value = languageSelect.value
  if (value === 'auto' || isLanguage(value)) options = { ...options, language: value as LanguageSetting }
  saveOptions(options)
  setLanguage(resolveLanguage(options.language))
  // Default player names follow the language: "Player 1" becomes "Joueur 1".
  setup.seats = setup.seats.map((seat) => (seat.kind === 'human' ? { ...seat, name: translatedName(seat.name) } : seat))
  saveSession({ setup, game: gm.toJSON(), log })
  fillOptions()
  draw()
  if (resultsDialog.open) renderResults(gm, setup.seats, currentTheme())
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
$('btn-replay-intro').addEventListener('click', () => {
  $<HTMLDialogElement>('dlg-rules').close()
  tips.reset(true)
  openWelcome()
})

// --- Welcome (first visit) -------------------------------------------------------

const welcome = $<HTMLDialogElement>('dlg-welcome')
const welcomeNext = $<HTMLButtonElement>('btn-welcome-next')
const welcomeBack = $<HTMLButtonElement>('btn-welcome-back')
const welcomeSkip = $<HTMLButtonElement>('btn-welcome-skip')
let welcomeStep = 0

function renderWelcome(): void {
  const cards = t.welcome.cards
  const card = cards[welcomeStep]!
  const theme = currentTheme()
  const img = (face: Face) => `<img class="inline-die" src="${theme.image[face]}" alt="">`
  const last = welcomeStep === cards.length - 1
  $('welcome-step').textContent = t.welcome.step(welcomeStep + 1, cards.length)
  $('welcome-title').textContent = card.title
  $('welcome-body').innerHTML = card.body(theme.faces, img, setup.targetScore)
  $('welcome-tips-row').hidden = !last
  $('welcome-tips-label').textContent = t.welcome.showTips
  welcomeSkip.textContent = t.welcome.skip
  welcomeSkip.hidden = last
  welcomeBack.textContent = t.welcome.back
  welcomeBack.hidden = welcomeStep === 0
  welcomeNext.textContent = last ? t.welcome.play : t.welcome.next
}

function openWelcome(): void {
  welcomeStep = 0
  $<HTMLInputElement>('welcome-tips').checked = true
  renderWelcome()
  welcome.returnValue = ''
  welcome.showModal()
  welcomePending = false
  welcomeNext.focus()
}

welcomeNext.addEventListener('click', () => {
  if (welcomeStep === t.welcome.cards.length - 1) {
    welcome.close('play')
    return
  }
  welcomeStep++
  renderWelcome()
  welcomeNext.focus()
})
welcomeBack.addEventListener('click', () => {
  welcomeStep--
  renderWelcome()
  ;(welcomeBack.hidden ? welcomeNext : welcomeBack).focus()
})
// Skipping (or Esc) keeps the tips on: they explain the same rules in play.
welcomeSkip.addEventListener('click', () => welcome.close())
welcome.addEventListener('close', () => {
  if (welcome.returnValue === 'play' && !$<HTMLInputElement>('welcome-tips').checked) tips.turnOff()
})

// A tip may wait for a dialog to close.
for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('close', () => updateTips())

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
  if (key === 'escape' && tips.showing) tips.dismiss()
  else if (key === 'r') humanMove(ROLL)
  else if (key === 'b') humanMove(PASS)
  else if (key === 'c' || (key === 'enter' && aiTurnDone && !(event.target as HTMLElement).closest('button'))) continueAfterAi()
})

applyMotion()
restoreOrStart()
if (firstVisit) openWelcome()
