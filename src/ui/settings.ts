// Game setup, options and the saved session (localStorage).

import { type AiLevel, isAiLevel } from '../ai/levels'
import { DEFAULT_TARGET_SCORE, type SavedGame } from '../game/gameManager'
import { isDefaultHumanName, isLanguage, type LanguageSetting, type LogEvent, t } from './i18n'
import { isThemeId, type ThemeId } from './theme'

export type SeatKind = 'human' | AiLevel

export interface Seat {
  name: string
  kind: SeatKind
}

export type AiSpeed = 'slow' | 'normal' | 'fast'

/** Pause before each AI move, in ms, so people can follow what it does. */
export const AI_DELAY: Readonly<Record<AiSpeed, number>> = { slow: 1500, normal: 800, fast: 250 }

export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 6
export const AI_NAMES = ['Zorg', 'Blip', 'Vexa', 'Orbo', 'Nyx', 'Quill']

/** The default name of a human in seat `index` (0-based): Player 1, Player 2, … in the current language. */
export const humanName = (index: number) => t.playerName(index + 1)

/** Whether a name is a default human one (in any language), not one somebody typed. */
export const isDefaultHuman = (name: string) => isDefaultHumanName(name) || name === 'You'

/** Whether a name is one the game made up (so it may be replaced), not one somebody typed. */
export const isDefaultName = (name: string) => isDefaultHuman(name) || AI_NAMES.includes(name)

/** 'auto': Christmas in December, standard the rest of the year. */
export type ThemeSetting = 'auto' | ThemeId

export interface Options {
  theme: ThemeSetting
  aiSpeed: AiSpeed
  /** Falling snow, twinkling stars and moving dice. Also off when the device asks for reduced motion. */
  animations: boolean
  /** 'auto': the browser's language, if we have it. */
  language: LanguageSetting
}

export function resolveTheme(setting: ThemeSetting, today = new Date()): ThemeId {
  if (setting !== 'auto') return setting
  return today.getMonth() === 11 ? 'christmas' : 'standard'
}

export interface Setup {
  /** In playing order. */
  seats: Seat[]
  targetScore: number
  /** Shuffle the seats when a game starts: playing last is an advantage. */
  randomOrder?: boolean
}

/** The seats in a random order (Fisher–Yates). */
export function shuffled<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

/** A default human name in the current language, keeping its number: "Player 2" → "Joueur 2". Others unchanged. */
export function translatedName(name: string): string {
  const number = /(\d+)$/.exec(name)
  return number && isDefaultHumanName(name) ? t.playerName(Number(number[1])) : name
}

export type LogKind = 'roll' | 'keep' | 'bank' | 'bust' | 'end'

export interface LogEntry {
  seat: number
  kind: LogKind
  /** What happened; worded when shown, in the language of the moment. */
  event?: LogEvent
  /** Text of an entry saved before entries had events. */
  text?: string
}

export interface Session {
  setup: Setup
  game: SavedGame
  log: LogEntry[]
}

export const DEFAULT_OPTIONS: Options = { theme: 'auto', aiSpeed: 'normal', animations: true, language: 'auto' }
/** You against a Hard AI, the human named in the current language. */
export function defaultSetup(): Setup {
  return {
    seats: [
      { name: humanName(0), kind: 'human' },
      { name: 'Zorg', kind: 'hard' },
    ],
    targetScore: DEFAULT_TARGET_SCORE,
  }
}

const KEYS = { options: 'venusian-dice/options', setup: 'venusian-dice/setup', session: 'venusian-dice/session', tips: 'venusian-dice/tips' }

function read(key: string): unknown {
  try {
    // Before the rename to Venusian Dice, keys started with 'martian-dice/'.
    const raw = localStorage.getItem(key) ?? localStorage.getItem(key.replace('venusian-dice/', 'martian-dice/'))
    return raw === null ? null : JSON.parse(raw)
  } catch {
    return null
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage full or unavailable (private mode): the game still works, it just isn't saved.
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function validSetup(value: unknown): value is Setup {
  if (!isObject(value) || !Array.isArray(value.seats) || typeof value.targetScore !== 'number') return false
  if (value.seats.length < MIN_PLAYERS || value.seats.length > MAX_PLAYERS) return false
  return value.seats.every(
    (s: unknown) => isObject(s) && typeof s.name === 'string' && typeof s.kind === 'string' && (s.kind === 'human' || isAiLevel(s.kind)),
  )
}

export function loadOptions(): Options {
  const saved = read(KEYS.options)
  if (!isObject(saved)) return { ...DEFAULT_OPTIONS }
  // Options saved before there was an Animations setting stored the old default theme,
  // 'standard', even if nobody chose it; treat that as the new default.
  if (saved.animations === undefined && saved.theme === 'standard') saved.theme = 'auto'
  return {
    theme: typeof saved.theme === 'string' && (saved.theme === 'auto' || isThemeId(saved.theme)) ? saved.theme : DEFAULT_OPTIONS.theme,
    aiSpeed: typeof saved.aiSpeed === 'string' && saved.aiSpeed in AI_DELAY ? (saved.aiSpeed as AiSpeed) : DEFAULT_OPTIONS.aiSpeed,
    animations: typeof saved.animations === 'boolean' ? saved.animations : DEFAULT_OPTIONS.animations,
    language: saved.language === 'auto' || isLanguage(saved.language) ? saved.language : DEFAULT_OPTIONS.language,
  }
}

export const saveOptions = (options: Options) => write(KEYS.options, options)

export function loadSetup(): Setup {
  const saved = read(KEYS.setup)
  if (!validSetup(saved)) return defaultSetup()
  // The default human used to be called 'You'.
  saved.seats.forEach((seat, i) => {
    if (seat.kind === 'human' && seat.name === 'You') seat.name = humanName(i)
  })
  return saved
}

export const saveSetup = (setup: Setup) => write(KEYS.setup, setup)

export function loadSession(): Session | null {
  const saved = read(KEYS.session)
  if (!isObject(saved) || !validSetup(saved.setup) || !isObject(saved.game) || !Array.isArray(saved.log)) return null
  const game = saved.game as unknown as SavedGame
  if (!Array.isArray(game.players) || game.players.length !== saved.setup.seats.length) return null
  return saved as unknown as Session
}

export const saveSession = (session: Session) => write(KEYS.session, session)

/** Which tips have been shown, and whether they are turned off. */
export interface TipsProgress {
  off: boolean
  seen: string[]
}

/** Nothing saved yet: no options, setup, game or tips (under the new or the old names). */
export const isFirstVisit = () => Object.values(KEYS).every((key) => read(key) === null)

/** Without saved progress the tips are off: people who played before tips existed don't get them unasked. */
export function loadTips(): TipsProgress {
  const saved = read(KEYS.tips)
  if (!isObject(saved) || !Array.isArray(saved.seen)) return { off: true, seen: [] }
  return { off: saved.off === true, seen: saved.seen.filter((id): id is string => typeof id === 'string') }
}

export const saveTips = (tips: TipsProgress) => write(KEYS.tips, tips)
