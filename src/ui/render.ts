// Draws the game state into the page. No game logic or event wiring here.

import { type Dice, type DieFace, type Face, LIVESTOCK } from '../game/dice'
import { count, type Move } from '../game/game'
import type { GameManager } from '../game/gameManager'
import type { LogEntry, Seat } from './settings'
import { t } from './i18n'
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
  const alt = face === 'undecided' ? t.die : theme.faces[face].one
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
  return seat.kind === 'human' ? t.human : t.ai(t.aiLevels[seat.kind].label)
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
    // Names come from the seats, which follow the language ("Player 1" / "Joueur 1").
    const nameOf = (p: (typeof winners)[number]) => seats[gm.allPlayers.indexOf(p)]?.name ?? p.name
    status.append(
      winners.length === 1
        ? el('span', {}, el('span', { className: 'who', textContent: nameOf(winners[0]!) }), t.winsWith(best))
        : el('span', {}, el('span', { className: 'who', textContent: t.list(winners.map(nameOf)) }), t.shareWinWith(best)),
      el('button', { id: 'btn-results', type: 'button', textContent: t.results }),
      el('button', { id: 'btn-again', className: 'primary', type: 'button', textContent: t.page.playAgain }),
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
        ? t.beatenBy(theme.faces)
        : t.aiBanks(score, total)
    status.append(el('span', {}, who, text))
    return
  }
  if (seat.kind !== 'human') {
    status.append(el('span', { className: aiThinking ? 'thinking' : '' }, who, t.isPlaying(t.aiLevels[seat.kind].label)))
    return
  }
  const game = gm.game
  let text: string
  const moves = game.validMoves()
  if (moves.length === 1 && moves[0]![0] === 'pass') {
    // Nothing can be kept: the turn is over, and only scoring it is left.
    const why = game.freeDice.length === 0 ? t.usedEveryDie : t.nothingToKeep
    status.append(el('span', {}, who, why + t.turnOverEndIt))
    return
  }
  if (game.state === 'can_roll' && game.lockedDice.length === 0) text = t.yourTurnRoll
  else if (game.state === 'can_roll') text = t.rollOrBank
  else text = t.chooseFace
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
  turnScore.replaceChildren(t.turnScore, el('strong', { textContent: String(score) }))

  // Death rays are on the left and tanks on the right, so the comparison reads in that order.
  const verdict =
    tanks === 0 && rays === 0
      ? el('span', { className: 'versus', textContent: t.versus })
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
    hint.append(el('span', { className: 'warn', textContent: t.outnumber(theme.faces) }))
  } else if (missing.length === 0) {
    hint.append(el('span', { className: 'good', textContent: t.allThreeBonus }))
  } else if (missing.length === 1 && shown.length > 0) {
    hint.append(t.keepForBonus(theme.faces, missing[0]!))
  }
}

function renderRolled({ gm, theme, humanMoves, justRolled, rolling, arrivingTanks }: ViewModel): void {
  const game = gm.game
  const rolled = $('rolled')
  const title = $('rolled-title')
  if (rolling && !gm.isOver) {
    // Every die just rolled (tanks too), in no particular grouping; they fly into their groups afterwards.
    const dice = [...game.freeDice, ...game.lockedDice.filter((d) => arrivingTanks.has(d.id))].sort((a, b) => a.id - b.id)
    title.textContent = t.rolling
    const row = diceRow(theme, dice, justRolled ? 'new' : '')
    row.dataset.zone = 'rolling'
    rolled.replaceChildren(row)
    return
  }
  if (gm.isOver) {
    title.textContent = t.rolled
    rolled.replaceChildren(el('p', { className: 'empty', textContent: t.gameOver }))
    return
  }
  if (game.state !== 'keep') {
    const n = game.freeDice.length
    title.textContent = n === 0 ? t.noDiceLeft : t.diceToRoll(n)
    // Free dice keep their old faces until rolled again; show them blank.
    rolled.replaceChildren(n === 0 ? el('p', { className: 'empty', textContent: t.everyDieKept }) : diceRow(theme, game.freeDice, '', 'undecided'))
    return
  }
  title.textContent = game.validMoves().some((m) => m[0] === 'keep') ? t.pickFace : t.nothingYouCanKeep
  const free = count(game.freeDice)
  const locked = count(game.lockedDice)
  const landing = justRolled ? 'new' : ''
  const groups: HTMLElement[] = ROLLED_ORDER.filter((face) => free.has(face)).map((face) => {
    const n = free.get(face)!
    const canKeep = hasMove(humanMoves, 'keep', face)
    const caption = canKeep
      ? t.keep(countOf(theme, face, n))
      : face !== 'deathray' && locked.has(face)
        ? t.alreadyKept(countOf(theme, face, n))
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
      el('div', { className: 'group tanks' }, diceRow(theme, tanks, landing), el('span', { className: 'caption', textContent: t.setAside(countOf(theme, 'tanks', tanks.length)) })),
    )
  }
  rolled.replaceChildren(...(groups.length ? groups : [el('p', { className: 'empty', textContent: t.nothingBut(theme.faces) })]))
}

function renderActions({ gm, seats, humanMoves, aiTurnDone }: ViewModel): void {
  const roll = $<HTMLButtonElement>('btn-roll')
  const bank = $<HTMLButtonElement>('btn-bank')
  const n = gm.game.freeDice.length
  roll.textContent = t.rollDice(n)
  roll.disabled = !hasMove(humanMoves, 'roll')
  const score = gm.game.currentTurnScore()
  bank.textContent = score > 0 ? t.bankPoints(score) : t.endTurn
  bank.title = score > 0 ? t.bankTitle : t.endTurnTitle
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
      ? t.continue
      : nextSeat.kind === 'human' && seats.filter((s) => s.kind === 'human').length === 1
        ? t.continueYourTurn
        : t.continueTurnOf(nextSeat.name)
  }
  $('actions').hidden = gm.isOver
}

function renderScores({ gm, seats }: ViewModel): void {
  $('round').textContent = gm.isOver ? t.final(gm.targetScore) : t.round(gm.round, gm.targetScore)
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
        el('span', { className: 'name', textContent: (winners.has(player) ? '🏆 ' : '') + (seats[i]?.name ?? player.name) }),
        el('span', { className: 'points' }, String(player.score), turn > 0 ? el('small', { textContent: `+${turn}` }) : ''),
        el('span', { className: 'kind', textContent: seatLabel(seats[i]!) }),
        bar,
      )
    }),
  )
}

function renderLog({ log, seats, theme }: ViewModel): void {
  $('log').replaceChildren(
    ...[...log].reverse().map((entry) => {
      // Entries saved before the log had events carry their (English) text.
      const text = entry.event ? t.log(entry.event, theme.faces) : (entry.text ?? '')
      return el('li', { className: entry.kind }, el('span', { className: 'who', textContent: seats[entry.seat]?.name ?? '' }), ' ', text)
    }),
  )
}

export function renderRules(theme: Theme): void {
  const img = (face: DieFace) => `<img class="inline-die" src="${theme.image[face]}" alt="">`
  $('rules').innerHTML = t.rules(theme.faces, img)
}
