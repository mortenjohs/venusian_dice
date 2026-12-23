// Tips during play: each explains a rule the moment it first matters, on the
// real dice, once per device, until all have been shown or the player turns
// them off. `applicableTips` decides (no DOM); `Tips` draws the bubble.

import { LIVESTOCK } from '../game/dice'
import { count, type Move } from '../game/game'
import type { GameManager } from '../game/gameManager'
import { t } from './i18n'
import type { TipId } from './i18n/types'
import { loadTips, saveTips, type Seat, type TipsProgress } from './settings'
import type { Theme } from './theme'

export type { TipId }

/** Every tip, most important first: when several apply, the first unseen one is shown. */
export const TIP_IDS: readonly TipId[] = ['ai', 'roll', 'scores', 'turnOver', 'tanks', 'danger', 'keep', 'earthlings', 'bank']

/** What each tip points at. */
const ANCHORS: Record<TipId, string> = {
  ai: '#status',
  roll: '#btn-roll',
  scores: '#scores',
  turnOver: '#btn-bank',
  tanks: '#battle .side.right',
  danger: '#battle .versus',
  keep: '#rolled',
  earthlings: '#livestock',
  bank: '#btn-bank',
}

export interface TipContext {
  gm: GameManager
  seats: readonly Seat[]
  /** Moves the person at the device may make now: empty during AI turns, while dice roll or behind the hand-off screen. */
  humanMoves: readonly Move[]
  /** Dice are still rolling or landing (tanks on their way to the kept area). */
  settling: boolean
}

/** The tips that fit the moment, in TIP_IDS order. */
export function applicableTips({ gm, seats, humanMoves, settling }: TipContext): TipId[] {
  if (gm.isOver || settling) return []
  const seat = seats[gm.currentIndex]
  if (!seat) return []
  if (seat.kind !== 'human') return seats.some((s) => s.kind === 'human') ? ['ai'] : []
  if (humanMoves.length === 0) return []

  const game = gm.game
  const locked = count(game.lockedDice)
  const tanks = locked.get('tanks') ?? 0
  const rays = locked.get('deathray') ?? 0
  const onlyPass = humanMoves.length === 1 && humanMoves[0]![0] === 'pass'
  const canRoll = humanMoves.some((m) => m[0] === 'roll')
  const startOfTurn = game.lockedDice.length === 0 && game.state === 'can_roll'
  const tips = new Set<TipId>()
  if (startOfTurn) tips.add('roll')
  if (startOfTurn && gm.allPlayers.some((p) => p.score > 0)) tips.add('scores')
  if (onlyPass) tips.add('turnOver')
  if (game.state === 'keep' && tanks > 0) tips.add('tanks')
  if (game.state === 'can_roll' && canRoll && tanks > rays) tips.add('danger')
  if (game.state === 'keep' && humanMoves.some((m) => m[0] === 'keep')) tips.add('keep')
  if (game.state === 'can_roll' && LIVESTOCK.some((f) => locked.has(f))) tips.add('earthlings')
  if (game.state === 'can_roll' && canRoll && game.currentTurnScore() > 0) tips.add('bank')
  return TIP_IDS.filter((id) => tips.has(id))
}

/** The first tip that fits and hasn't been shown, or null. */
export function nextTip(context: TipContext, seen: readonly string[]): TipId | null {
  return applicableTips(context).find((id) => !seen.includes(id)) ?? null
}

const GAP = 10
const MARGIN = 12
/** With motion, a tip waits this long (ms) after the dice settle, so the dice land first. */
const DELAY = 500

/** The bubble: shows one tip at a time beside what it is about. */
export class Tips {
  private progress: TipsProgress = loadTips()
  private current: TipId | null = null
  private readonly text: HTMLElement
  private readonly label: HTMLElement
  private readonly gotIt: HTMLButtonElement
  private readonly stop: HTMLButtonElement
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(private readonly bubble: HTMLElement) {
    this.label = bubble.querySelector('.tip-label')!
    this.text = bubble.querySelector('.tip-text')!
    this.gotIt = bubble.querySelector('.tip-got-it')!
    this.stop = bubble.querySelector('.tip-stop')!
    this.gotIt.addEventListener('click', () => this.dismiss())
    this.stop.addEventListener('click', () => this.turnOff())
    window.addEventListener('resize', () => this.place())
  }

  get on(): boolean {
    return !this.progress.off && TIP_IDS.some((id) => !this.progress.seen.includes(id))
  }

  get showing(): boolean {
    return this.current !== null
  }

  /** Start over: every tip unseen and tips on. */
  reset(on = true): void {
    this.progress = { off: !on, seen: [] }
    saveTips(this.progress)
    this.hide()
  }

  turnOff(): void {
    this.progress = { ...this.progress, off: true }
    saveTips(this.progress)
    this.hide()
  }

  /** The player acted: the tip on show has done its job. The next one shows on the next update. */
  hide(): void {
    clearTimeout(this.timer)
    this.current = null
    this.bubble.hidden = true
  }

  /** Got it (or Esc): closes the tip and shows the next one if it fits now. */
  dismiss(): void {
    this.hide()
    this.onDismiss?.()
  }

  onDismiss?: () => void

  /**
   * Shows the tip that fits, if none is on show; `blocked` while a dialog or the hand-off screen is up.
   * With `motion`, a new tip appears after a short pause (and fades in).
   */
  update(context: TipContext, theme: Theme, blocked: boolean, motion: boolean): void {
    if (this.current === null) {
      if (blocked || this.progress.off) return
      const id = nextTip(context, this.progress.seen)
      if (!id) return
      this.current = id
      this.progress = { ...this.progress, seen: [...this.progress.seen, id] }
      saveTips(this.progress)
      const show = () => {
        this.bubble.hidden = false
        this.bubble.classList.toggle('appear', motion)
        this.place(true)
      }
      if (motion) this.timer = setTimeout(show, DELAY)
      else show()
    }
    // Reworded on every draw, so it follows the language and theme.
    const seat = context.seats[context.gm.currentIndex]
    this.label.textContent = t.tip
    this.text.textContent = t.tips[this.current](theme.faces, seat?.name ?? '')
    this.gotIt.textContent = t.page.gotIt
    this.stop.textContent = t.noMoreTips
    this.place()
  }

  /**
   * Puts the bubble below its element, its arrow pointing at it. Always below, so it never covers
   * Roll and Bank (above the dice) and the dice stay in sight; `reveal` scrolls it into view.
   */
  private place(reveal = false): void {
    if (this.current === null || this.bubble.hidden) return
    const anchor = document.querySelector<HTMLElement>(ANCHORS[this.current])
    if (!anchor) return
    const a = anchor.getBoundingClientRect()
    const width = Math.min(340, document.documentElement.clientWidth - 2 * MARGIN)
    this.bubble.style.width = `${width}px`
    const top = a.bottom + GAP + window.scrollY
    const centre = a.left + a.width / 2
    const left = Math.max(MARGIN, Math.min(centre - width / 2, document.documentElement.clientWidth - width - MARGIN))
    this.bubble.style.top = `${top}px`
    this.bubble.style.left = `${left + window.scrollX}px`
    this.bubble.style.setProperty('--arrow', `${Math.max(16, Math.min(width - 16, centre - left))}px`)
    if (reveal) this.bubble.scrollIntoView({ block: 'nearest', behavior: this.bubble.classList.contains('appear') ? 'smooth' : 'auto' })
  }
}
