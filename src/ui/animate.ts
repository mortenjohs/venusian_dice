// Dice fly from where they were to where they are after a redraw.
//
// Every die image carries data-die (the die's id). Before a redraw, capture()
// records where each one is; after it, flyMovedDice() sends a floating copy
// of each moved die from its old place to its new one, hiding the real one
// until it lands. Copies float above the page, so containers that clip their
// dice (the kept rows) don't cut the flight short.

const DURATION = 480
const STAGGER = 25

/** How long until every die of a move has landed, for n dice. */
export const flightTime = (n: number) => DURATION + Math.max(0, n - 1) * STAGGER

let motion = true

/** Whether dice may fly (see main.ts: the Animations option and the device's reduced-motion setting). */
export function setDiceMotion(enabled: boolean): void {
  motion = enabled
}

/** Dice whose copy is still flying, by id; their real image stays hidden, even across redraws. */
const inFlight = new Map<string, { ghost: HTMLImageElement; flight: Animation }>()

const imagesOf = (id: string) => document.querySelectorAll<HTMLElement>(`img[data-die="${id}"]`)

/** Call after every redraw, so a die still in flight isn't shown twice. */
export function hideDiceInFlight(): void {
  for (const id of inFlight.keys()) for (const img of imagesOf(id)) img.style.visibility = 'hidden'
}

interface Spot {
  rect: DOMRect
  /** Which area the die is in; only dice that change area fly (others just shift with the layout). */
  area: string
}

/** The area a die is in, or a zone within it (the row of dice still rolling). */
const areaOf = (die: Element) => die.closest<HTMLElement>('[data-zone]')?.dataset.zone ?? die.closest('.area')?.id ?? ''

export function captureDice(): Map<string, Spot> {
  const positions = new Map<string, Spot>()
  for (const die of document.querySelectorAll<HTMLElement>('img[data-die]')) {
    const id = die.dataset.die!
    // A die still in flight is where its copy is now, though it is headed for the real image's place.
    const rect = (inFlight.get(id)?.ghost ?? die).getBoundingClientRect()
    positions.set(id, { rect, area: areaOf(die) })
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
    if (!spot || spot.area === areaOf(die) || die.classList.contains('new')) continue
    // A die sent somewhere else mid-flight carries on from where its copy is.
    const previous = inFlight.get(id)
    previous?.flight.cancel()
    previous?.ghost.remove()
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
    die.style.visibility = 'hidden'
    const flight = ghost.animate(
      [
        { transform: `translate(${dx}px, ${dy}px)` },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 24}px) scale(1.12)`, offset: 0.5 },
        { transform: 'none' },
      ],
      { duration: DURATION, delay: n++ * STAGGER, easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)', fill: 'backwards' },
    )
    inFlight.set(id, { ghost, flight })
    const land = () => {
      ghost.remove()
      if (inFlight.get(id)?.flight !== flight) return // replaced by a newer flight
      inFlight.delete(id)
      for (const img of imagesOf(id)) img.style.visibility = ''
    }
    flight.onfinish = land
    flight.oncancel = land
  }
}

const TUMBLE = 320

/** How long rolled dice tumble before they move into their groups. */
export const ROLL_TIME = 380
/** Face images kept loaded, so flicking between them never shows a blank. */
const preloaded = new Map<string, HTMLImageElement>()
const FLICK = 55

/** Loads the face images ahead of the first roll. */
export function preloadFaces(faces: readonly string[]): void {
  for (const src of faces) if (!preloaded.has(src)) preloaded.set(src, Object.assign(new Image(), { src }))
}

/**
 * Freshly rolled dice (class "new") flick through random faces for a moment
 * before showing what they rolled; the CSS "tumble" animation spins them meanwhile.
 */
export function tumbleNewDice(faces: readonly string[]): void {
  if (!motion || faces.length === 0) return
  for (const die of document.querySelectorAll<HTMLImageElement>('img.die.new')) {
    const final = die.src
    const random = () => faces[Math.floor(Math.random() * faces.length)]!
    die.src = random()
    const flicker = setInterval(() => (die.src = random()), FLICK)
    setTimeout(() => {
      clearInterval(flicker)
      die.src = final
    }, TUMBLE - Math.random() * 60)
  }
}
