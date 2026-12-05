import type { DieFace, Face } from '../game/dice'

export type ThemeId = 'standard' | 'christmas'

interface FaceText {
  one: string
  many: string
}

export interface Theme {
  label: string
  title: string
  faces: Record<Face, FaceText>
  image: Record<DieFace, string>
}

const deathray = { one: 'Death ray', many: 'Death rays' }

export const THEMES: Readonly<Record<ThemeId, Theme>> = {
  standard: {
    label: 'Standard',
    title: 'Venusian Dice',
    faces: {
      cow: { one: 'Cow', many: 'Cows' },
      human: { one: 'Human', many: 'Humans' },
      chicken: { one: 'Chicken', many: 'Chickens' },
      deathray,
      tanks: { one: 'Tank', many: 'Tanks' },
    },
    image: {
      cow: 'gfx/standard/cow.svg',
      human: 'gfx/standard/human.svg',
      chicken: 'gfx/standard/chicken.svg',
      deathray: 'gfx/deathrayicon.png',
      tanks: 'gfx/standard/tanks.svg',
      undecided: 'gfx/standard/undecided.svg',
    },
  },
  christmas: {
    label: 'Christmas',
    title: 'Venusian Dice – Christmas Edition',
    faces: {
      cow: { one: 'Santa', many: 'Santas' },
      human: { one: 'Snowperson', many: 'Snowpeople' },
      chicken: { one: 'Reindeer', many: 'Reindeer' },
      deathray,
      tanks: { one: 'Fighter jet', many: 'Fighter jets' },
    },
    image: {
      cow: 'gfx/cowicon.png',
      human: 'gfx/humanicon.png',
      chicken: 'gfx/chickenicon.png',
      deathray: 'gfx/deathrayicon.png',
      tanks: 'gfx/tanksicon.png',
      undecided: 'gfx/standard/undecided.svg',
    },
  },
}

export function isThemeId(value: string): value is ThemeId {
  return Object.hasOwn(THEMES, value)
}

/** "3 Cows", "1 Death ray". */
export function countOf(theme: Theme, face: Face, n: number): string {
  return `${n} ${n === 1 ? theme.faces[face].one : theme.faces[face].many}`
}
