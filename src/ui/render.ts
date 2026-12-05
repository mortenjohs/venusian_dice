// Draws the game state into the page. No game logic or event wiring here.

import { AI_LEVELS } from '../ai/levels'
import { type Dice, type DieFace, type Face, LIVESTOCK } from '../game/dice'
import { count, type Move } from '../game/game'
import type { GameManager } from '../game/gameManager'
import type { LogEntry, Seat } from './settings'
import { countOf, type Theme } from './theme'

export interface ViewModel {
  gm: GameManager
  seats: readonly Seat[]
  theme: Theme
  log: readonly LogEntry[]
  /** Moves the person at the device may make now (empty during AI turns). */
  humanMoves: readonly Move[]
  aiThinking: boolean
  /** An AI has chosen to end its turn and waits for the person at the device to continue, so its result stays in view. */
  aiTurnDone: boolean
  /** Animate the free dice (they were just rolled). */
  justRolled: boolean
  /** The dice are still tumbling: show them as they fell, in one row, before they move into their groups. */
  rolling: boolean
  /** Tanks just rolled: shown in the rolled area for a moment before they move to the kept area. */
  arrivingTanks: ReadonlySet<number>
}

const ROLLED_ORDER: readonly Face[] = ['deathray', 'cow', 'human', 'chicken']

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & { className?: string } = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  Object.assign(node, props)
  node.append(...children)
  return node
}

export function dieImage(theme: Theme, face: DieFace, extraClass = '', id?: number): HTMLImageElement {
  const alt = face === 'undecided' ? 'Die' : theme.faces[face].one
  const img = el('img', { src: theme.image[face], alt, className: `die ${extraClass}`.trim(), draggable: false })
  if (id !== undefined) img.dataset.die = String(id)
  return img
}

/** A row of dice, tagged with their ids so moves can be animated. */
function diceRow(theme: Theme, dice: readonly Dice[], extraClass = '', face?: DieFace): HTMLDivElement {
  return el('div', { className: 'dice' }, ...dice.map((d) => dieImage(theme, face ?? d.result(), extraClass, d.id)))
}

const ofFace = (dice: readonly Dice[], face: Face) => dice.filter((d) => d.result() === face)

export function seatLabel(seat: Seat): string {
  return seat.kind === 'human' ? 'Human' : `AI · ${AI_LEVELS[seat.kind].label}`
}

const hasMove = (moves: readonly Move[], kind: Move[0], face: Face | null = null) =>
  moves.some((m) => m[0] === kind && m[1] === face)

/** Only the status line (e.g. while an AI thinks), so dice animations aren't interrupted. */
export function renderStatusOnly(vm: ViewModel): void {
  renderStatus(vm)
}

export function render(vm: ViewModel): void {
  const { gm, theme } = vm
  document.title = theme.title
  $('title').textContent = theme.title
  renderStatus(vm)
  renderKept(vm)
  renderRolled(vm)
  renderActions(vm)
  renderScores(vm)
  renderLog(vm)
  $('table').classList.toggle('ai-turn', !gm.isOver && vm.seats[gm.currentIndex]?.kind !== 'human')
}

function renderStatus({ gm, seats, theme, aiThinking, aiTurnDone }: ViewModel): void {
  const status = $('status')
  status.className = ''
  status.replaceChildren()
  if (gm.isOver) {
    status.className = 'over'
    const winners = gm.winners
    const best = winners[0]!.score
    status.append(
      winners.length === 1
        ? el('span', {}, el('span', { className: 'who', textContent: winners[0]!.name }), ` wins with ${best} points!`)
        : el('span', {}, el('span', { className: 'who', textContent: winners.map((w) => w.name).join(' & ') }), ` share the win with ${best} points!`),
      el('button', { id: 'btn-results', type: 'button', textContent: 'Results' }),
      el('button', { id: 'btn-again', className: 'primary', type: 'button', textContent: 'Play again' }),
    )
    return
  }
  const seat = seats[gm.currentIndex]!
  const who = el('span', { className: 'who', textContent: seat.name })
  if (seat.kind !== 'human' && aiTurnDone) {
    const game = gm.game
    const locked = count(game.lockedDice)
    const score = game.currentTurnScore()
    const total = gm.currentPlayer.score + score
    const text =
      (locked.get('tanks') ?? 0) > (locked.get('deathray') ?? 0)
        ? ` was beaten by the ${theme.faces.tanks.many.toLowerCase()}: 0 points.`
        : ` banks ${score} point${score === 1 ? '' : 's'} (total ${total}).`
    status.append(el('span', {}, who, text))
    return
  }
  if (seat.kind !== 'human') {
    status.append(el('span', { className: aiThinking ? 'thinking' : '' }, who, ` (${AI_LEVELS[seat.kind].label}) is playing`))
    return
  }
  const game = gm.game
  let text: string
  const moves = game.validMoves()
  if (moves.length === 1 && moves[0]![0] === 'pass') {
    // Nothing can be kept: the turn is over, and only scoring it is left.
    const why = game.freeDice.length === 0 ? ' used every die' : ' has nothing to keep'
    status.append(el('span', {}, who, `${why}: the turn is over. End it to score.`))
    return
  }
  if (game.state === 'can_roll' && game.lockedDice.length === 0) text = ', your turn: roll the dice!'
  else if (game.state === 'can_roll') text = ', roll again or bank your points.'
  else text = ', choose a face to keep.'
  status.append(el('span', {}, who, text))
}

function renderKept({ gm, theme, arrivingTanks }: ViewModel): void {
  const shown = gm.game.lockedDice.filter((d) => !arrivingTanks.has(d.id))
  const locked = count(shown)
  const tanks = locked.get('tanks') ?? 0
  const rays = locked.get('deathray') ?? 0
  const livestockKept = LIVESTOCK.reduce((n, f) => n + (locked.get(f) ?? 0), 0)
  const bonus = LIVESTOCK.every((f) => locked.has(f)) ? 3 : 0
  const score = tanks > rays ? 0 : livestockKept + bonus

  const turnScore = $('turn-score')
  turnScore.className = score === 0 && shown.length > 0 ? 'zero' : ''
  turnScore.replaceChildren('Turn score: ', el('strong', { textContent: String(score) }))

  // Death rays are on the left and tanks on the right, so the comparison reads in that order.
  const verdict =
    tanks === 0 && rays === 0
      ? el('span', { className: 'versus', textContent: 'vs' })
      : tanks > rays
        ? el('span', { className: 'versus danger', textContent: `${rays} < ${tanks}` })
        : el('span', { className: 'versus safe', textContent: `${rays} ≥ ${tanks}` })
  $('battle').replaceChildren(
    el('div', { className: 'side' }, el('div', { className: 'label' }, el('strong', { textContent: String(rays) }), ` ${theme.faces.deathray.many}`), diceRow(theme, ofFace(shown, 'deathray'))),
    verdict,
    el('div', { className: 'side right' }, el('div', { className: 'label' }, el('strong', { textContent: String(tanks) }), ` ${theme.faces.tanks.many}`), diceRow(theme, ofFace(shown, 'tanks'))),
  )

  const livestock = $('livestock')
  livestock.classList.toggle('bonus', LIVESTOCK.every((f) => locked.has(f)))
  livestock.replaceChildren(
    ...LIVESTOCK.map((face) => {
      const n = locked.get(face) ?? 0
      return el(
        'div',
        { className: n > 0 ? 'slot filled' : 'slot' },
        el('div', { className: 'label', textContent: n > 0 ? countOf(theme, face, n) : theme.faces[face].many }),
        n > 0 ? diceRow(theme, ofFace(shown, face)) : el('div', { className: 'dice' }, dieImage(theme, face, 'placeholder')),
      )
    }),
  )

  const hint = $('hint')
  hint.replaceChildren()
  const missing = LIVESTOCK.filter((f) => !locked.has(f))
  if (tanks > rays) {
    hint.append(el('span', { className: 'warn', textContent: `${theme.faces.tanks.many} outnumber ${theme.faces.deathray.many.toLowerCase()}: scoring 0 for now.` }))
  } else if (missing.length === 0) {
    hint.append(el('span', { className: 'good', textContent: 'All three kinds: +3 bonus!' }))
  } else if (missing.length === 1 && shown.length > 0) {
    hint.append(`Keep ${theme.faces[missing[0]!].many.toLowerCase()} too for a +3 bonus.`)
  }
}

function renderRolled({ gm, theme, humanMoves, justRolled, rolling, arrivingTanks }: ViewModel): void {
  const game = gm.game
  const rolled = $('rolled')
  const title = $('rolled-title')
  if (rolling && !gm.isOver) {
    // Every die just rolled (tanks too), in no particular grouping; they fly into their groups afterwards.
    const dice = [...game.freeDice, ...game.lockedDice.filter((d) => arrivingTanks.has(d.id))].sort((a, b) => a.id - b.id)
    title.textContent = 'Rolling…'
    const row = diceRow(theme, dice, justRolled ? 'new' : '')
    row.dataset.zone = 'rolling'
    rolled.replaceChildren(row)
    return
  }
  if (gm.isOver) {
    title.textContent = 'Rolled'
    rolled.replaceChildren(el('p', { className: 'empty', textContent: 'Game over.' }))
    return
  }
  if (game.state !== 'keep') {
    const n = game.freeDice.length
    title.textContent = n === 0 ? 'No dice left' : `${n} ${n === 1 ? 'die' : 'dice'} to roll`
    // Free dice keep their old faces until rolled again; show them blank.
    rolled.replaceChildren(n === 0 ? el('p', { className: 'empty', textContent: 'Every die is kept.' }) : diceRow(theme, game.freeDice, '', 'undecided'))
    return
  }
  title.textContent = game.validMoves().some((m) => m[0] === 'keep') ? 'Rolled: pick one face to keep' : 'Rolled: nothing you can keep'
  const free = count(game.freeDice)
  const locked = count(game.lockedDice)
  const landing = justRolled ? 'new' : ''
  const groups: HTMLElement[] = ROLLED_ORDER.filter((face) => free.has(face)).map((face) => {
    const n = free.get(face)!
    const canKeep = hasMove(humanMoves, 'keep', face)
    const caption = canKeep
      ? `Keep ${countOf(theme, face, n)}`
      : face !== 'deathray' && locked.has(face)
        ? `${countOf(theme, face, n)} (already kept)`
        : countOf(theme, face, n)
    const content = [diceRow(theme, ofFace(game.freeDice, face), landing), el('span', { className: 'caption', textContent: caption })]
    if (!canKeep) return el('div', { className: 'group' }, ...content)
    const button = el('button', { className: 'group', type: 'button', ariaLabel: caption }, ...content)
    button.dataset.face = face
    return button
  })
  const tanks = game.lockedDice.filter((d) => arrivingTanks.has(d.id))
  if (tanks.length) {
    groups.push(
      el('div', { className: 'group tanks' }, diceRow(theme, tanks, landing), el('span', { className: 'caption', textContent: `${countOf(theme, 'tanks', tanks.length)}: set aside` })),
    )
  }
  rolled.replaceChildren(...(groups.length ? groups : [el('p', { className: 'empty', textContent: `Nothing but ${theme.faces.tanks.many.toLowerCase()}!` })]))
}

function renderActions({ gm, seats, humanMoves, aiTurnDone }: ViewModel): void {
  const roll = $<HTMLButtonElement>('btn-roll')
  const bank = $<HTMLButtonElement>('btn-bank')
  const n = gm.game.freeDice.length
  roll.textContent = `Roll ${n} ${n === 1 ? 'die' : 'dice'}`
  roll.disabled = !hasMove(humanMoves, 'roll')
  const score = gm.game.currentTurnScore()
  bank.textContent = score > 0 ? `Bank ${score} point${score === 1 ? '' : 's'}` : 'End turn'
  bank.title = score > 0 ? 'Bank the points and end your turn (B)' : 'End your turn with 0 points (B)'
  bank.disabled = !hasMove(humanMoves, 'pass')
  // Highlight rolling when possible; banking only when it is the only move left.
  roll.classList.toggle('primary', !roll.disabled)
  bank.classList.toggle('primary', !bank.disabled && humanMoves.every((m) => m[0] === 'pass'))
  // After an AI's turn, Continue takes the place of Roll and Bank.
  const next = $<HTMLButtonElement>('btn-continue')
  next.hidden = !aiTurnDone
  roll.hidden = bank.hidden = aiTurnDone
  if (aiTurnDone) {
    const nextSeat = seats[(gm.currentIndex + 1) % seats.length]!
    const roundEnds = gm.currentIndex === seats.length - 1
    next.textContent = roundEnds && gm.allPlayers.some((p, i) => p.score + (i === gm.currentIndex ? gm.game.currentTurnScore() : 0) >= gm.targetScore)
      ? 'Continue'
      : nextSeat.kind === 'human' && seats.filter((s) => s.kind === 'human').length === 1
        ? 'Continue: your turn'
        : `Continue: ${nextSeat.name}'s turn`
  }
  $('actions').hidden = gm.isOver
}

function renderScores({ gm, seats }: ViewModel): void {
  $('round').textContent = gm.isOver ? `Final · first to ${gm.targetScore}` : `Round ${gm.round} · first to ${gm.targetScore}`
  const winners = new Set(gm.winners)
  $('scoreboard').replaceChildren(
    ...gm.allPlayers.map((player, i) => {
      const current = !gm.isOver && i === gm.currentIndex
      const turn = current ? gm.game.currentTurnScore() : 0
      const classes = ['player', current ? 'current' : '', winners.has(player) ? 'winner' : ''].filter(Boolean).join(' ')
      const bar = el('div', { className: 'bar' }, el('span'))
      ;(bar.firstChild as HTMLElement).style.width = `${Math.min(100, (100 * player.score) / gm.targetScore)}%`
      return el(
        'li',
        { className: classes, ariaCurrent: current ? 'true' : null },
        el('span', { className: 'name', textContent: (winners.has(player) ? '🏆 ' : '') + player.name }),
        el('span', { className: 'points' }, String(player.score), turn > 0 ? el('small', { textContent: `+${turn}` }) : ''),
        el('span', { className: 'kind', textContent: seatLabel(seats[i]!) }),
        bar,
      )
    }),
  )
}

function renderLog({ log, seats }: ViewModel): void {
  $('log').replaceChildren(
    ...[...log].reverse().map((entry) =>
      el('li', { className: entry.kind }, el('span', { className: 'who', textContent: seats[entry.seat]?.name ?? '' }), ' ', entry.text),
    ),
  )
}

export function renderRules(theme: Theme): void {
  const f = theme.faces
  const img = (face: DieFace) => `<img class="inline-die" src="${theme.image[face]}" alt="">`
  $('rules').innerHTML = `
    <p>You are Venusians abducting Earthlings. Score the most points; the game ends after the round in which someone reaches the target score.</p>
    <h3>Your turn</h3>
    <ul>
      <li><strong>Roll</strong> all your free dice. ${img('tanks')} ${f.tanks.many} are set aside automatically.</li>
      <li><strong>Keep</strong> all dice of one face: ${img('deathray')} ${f.deathray.many.toLowerCase()}, or one kind of Earthling: ${img('cow')} ${f.cow.many.toLowerCase()}, ${img('human')} ${f.human.many.toLowerCase()} or ${img('chicken')} ${f.chicken.many.toLowerCase()}.</li>
      <li>Each kind of Earthling can be kept only <em>once</em> per turn; ${f.deathray.many.toLowerCase()} can be kept again and again.</li>
      <li>Then roll the rest again, or <strong>bank</strong> your points and end the turn.</li>
      <li>If you can't keep anything after a roll, or every die is kept, your turn ends at once and is scored.</li>
    </ul>
    <h3>Scoring</h3>
    <ul>
      <li>1 point per Earthling kept, +3 if you kept all three kinds.</li>
      <li>But if ${f.tanks.many.toLowerCase()} outnumber ${f.deathray.many.toLowerCase()} when the turn ends, it scores 0.</li>
      <li>${f.deathray.one} is on two faces of each die, so it comes up twice as often.</li>
    </ul>
    <h3>Shortcuts</h3>
    <p><kbd>R</kbd> roll, <kbd>B</kbd> bank, <kbd>C</kbd> or <kbd>Enter</kbd> continue after an AI's turn.</p>`
}
