// The two looks of the dice: standard and Christmas. Their pictures are here;
// their names come from the current language (i18n).

import type { DieFace, Face } from '../game/dice'
import { t } from './i18n'
import type { FaceNames } from './i18n/types'

export type ThemeId = 'standard' | 'christmas'

export const THEME_IDS: readonly ThemeId[] = ['standard', 'christmas']

export interface Theme {
  id: ThemeId
  label: string
  title: string
  faces: FaceNames
  image: Record<DieFace, string>
}

const IMAGES: Readonly<Record<ThemeId, Record<DieFace, string>>> = {
  standard: {
    cow: 'gfx/standard/cow.svg',
    human: 'gfx/standard/human.svg',
    chicken: 'gfx/standard/chicken.svg',
    deathray: 'gfx/deathrayicon.png',
    tanks: 'gfx/standard/tanks.svg',
    undecided: 'gfx/standard/undecided.svg',
  },
  christmas: {
    cow: 'gfx/cowicon.png',
    human: 'gfx/humanicon.png',
    chicken: 'gfx/chickenicon.png',
    deathray: 'gfx/deathrayicon.png',
    tanks: 'gfx/tanksicon.png',
    undecided: 'gfx/standard/undecided.svg',
  },
}

/** A theme, named in the current language. */
export function getTheme(id: ThemeId): Theme {
  return { id, ...t.themes[id], image: IMAGES[id] }
}

export function isThemeId(value: string): value is ThemeId {
  return (THEME_IDS as readonly string[]).includes(value)
}

/** "3 Cows", "1 Death ray", in the current language. */
export function countOf(theme: Theme, face: Face, n: number): string {
  return t.count(theme.faces, face, n)
}
