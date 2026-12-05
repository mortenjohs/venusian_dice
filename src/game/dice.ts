// Port of legacy/dice.rb

export type Livestock = 'cow' | 'human' | 'chicken'
export type Face = Livestock | 'tanks' | 'deathray'
export type DieFace = Face | 'undecided'

/** Returns a float in [0, 1), like Math.random. Injected so tests can control rolls. */
export type Rng = () => number

export const LIVESTOCK: readonly Livestock[] = ['cow', 'human', 'chicken']
// Deathray is on two of the six faces.
export const SIDES: readonly Face[] = [...LIVESTOCK, 'tanks', 'deathray', 'deathray']
export const SHORTHANDS: Readonly<Record<string, Face>> = {
  dr: 'deathray',
  co: 'cow',
  ch: 'chicken',
  hu: 'human',
}

export function isFace(value: string): value is Face {
  return (SIDES as readonly string[]).includes(value)
}

export function sample<T>(items: readonly T[], rng: Rng): T {
  const item = items[Math.floor(rng() * items.length)]
  if (item === undefined) throw new Error('sample from empty array')
  return item
}

export class Dice {
  private side: DieFace = 'undecided'

  /** Position in its game's set of dice; stable for the whole game (the UI animates by it). */
  constructor(readonly id = 0) {}

  roll(rng: Rng): Face {
    const face = sample(SIDES, rng)
    this.side = face
    return face
  }

  result(): DieFace {
    return this.side
  }

  reset(): void {
    this.side = 'undecided'
  }

  set(face: DieFace): void {
    if (isFace(face)) this.side = face
  }
}
