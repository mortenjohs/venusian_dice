// Dice fly from where they were to where they are after a redraw.
//
// Every die image carries data-die (the die's id). Before a redraw, capture()
// records where each one is; after it, flyMovedDice() sends a floating copy
// of each moved die from its old place to its new one, hiding the real one
// until it lands. Copies float above the page, so containers that clip their
// dice (the kept rows) don't cut the flight short.

const DURATION = 480
const STAGGER = 35

let motion = true

/** Whether dice may fly (see main.ts: the Animations option and the device's reduced-motion setting). */
export function setDiceMotion(enabled: boolean): void {
  motion = enabled
}

/** Ids of dice whose copy is still flying; their real image stays hidden, even across redraws. */
const inFlight = new Set<string>()

const imagesOf = (id: string) => document.querySelectorAll<HTMLElement>(`img[data-die="${id}"]`)

/** Call after every redraw, so a die still in flight isn't shown twice. */
export function hideDiceInFlight(): void {
  for (const id of inFlight) for (const img of imagesOf(id)) img.style.visibility = 'hidden'
}

interface Spot {
  rect: DOMRect
  /** Which area the die is in; only dice that change area fly (others just shift with the layout). */
  area: string
}

const areaOf = (die: Element) => die.closest('.area')?.id ?? ''

export function captureDice(): Map<string, Spot> {
  const positions = new Map<string, Spot>()
  for (const die of document.querySelectorAll<HTMLElement>('img[data-die]')) {
    positions.set(die.dataset.die!, { rect: die.getBoundingClientRect(), area: areaOf(die) })
  }
  return positions
}

export function flyMovedDice(before: Map<string, Spot>): void {
  if (!motion) return
  let n = 0
  for (const die of document.querySelectorAll<HTMLImageElement>('img[data-die]')) {
    const id = die.dataset.die!
    const spot = before.get(id)
    // Freshly rolled dice have their own landing animation.
    if (!spot || spot.area === areaOf(die) || die.classList.contains('new') || inFlight.has(id)) continue
    const from = spot.rect
    const to = die.getBoundingClientRect()
    const dx = from.left - to.left
    const dy = from.top - to.top
    if (Math.abs(dx) + Math.abs(dy) < 2) continue

    const ghost = die.cloneNode() as HTMLImageElement
    ghost.removeAttribute('data-die')
    Object.assign(ghost.style, {
      position: 'fixed',
      left: `${to.left}px`,
      top: `${to.top}px`,
      width: `${to.width}px`,
      height: `${to.height}px`,
      margin: '0',
      zIndex: '50',
      pointerEvents: 'none',
    })
    document.body.append(ghost)
    inFlight.add(id)
    die.style.visibility = 'hidden'
    const flight = ghost.animate(
      [
        { transform: `translate(${dx}px, ${dy}px)` },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 24}px) scale(1.12)`, offset: 0.5 },
        { transform: 'none' },
      ],
      { duration: DURATION, delay: n++ * STAGGER, easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)', fill: 'backwards' },
    )
    const land = () => {
      ghost.remove()
      inFlight.delete(id)
      for (const img of imagesOf(id)) img.style.visibility = ''
    }
    flight.onfinish = land
    flight.oncancel = land
  }
}
