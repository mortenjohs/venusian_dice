// Game setup, options and the saved session (localStorage).

import { type AiLevel, isAiLevel } from '../ai/levels'
import { DEFAULT_TARGET_SCORE, type SavedGame } from '../game/gameManager'
import { isThemeId, type ThemeId } from './theme'

export type SeatKind = 'human' | AiLevel

export interface Seat {
  name: string
  kind: SeatKind
}

export type AiSpeed = 'slow' | 'normal' | 'fast'

/** Pause before each AI move, in ms, so people can follow what it does. */
export const AI_DELAY: Readonly<Record<AiSpeed, number>> = { slow: 1500, normal: 800, fast: 250 }
export const AI_SPEED_LABELS: Readonly<Record<AiSpeed, string>> = { slow: 'Slow', normal: 'Normal', fast: 'Fast' }

export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 6
export const AI_NAMES = ['Zorg', 'Blip', 'Vexa', 'Orbo', 'Nyx', 'Quill']

export interface Options {
  theme: ThemeId
  aiSpeed: AiSpeed
}

export interface Setup {
  seats: Seat[]
  targetScore: number
}

export type LogKind = 'roll' | 'keep' | 'bank' | 'bust' | 'end'

export interface LogEntry {
  seat: number
  kind: LogKind
  text: string
}

export interface Session {
  setup: Setup
  game: SavedGame
  log: LogEntry[]
}

export const DEFAULT_OPTIONS: Options = { theme: 'standard', aiSpeed: 'normal' }
export const DEFAULT_SETUP: Setup = {
  seats: [
    { name: 'You', kind: 'human' },
    { name: 'Zorg', kind: 'hard' },
  ],
  targetScore: DEFAULT_TARGET_SCORE,
}

const KEYS = { options: 'martian-dice/options', setup: 'martian-dice/setup', session: 'martian-dice/session' }

function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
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
  return {
    theme: typeof saved.theme === 'string' && isThemeId(saved.theme) ? saved.theme : DEFAULT_OPTIONS.theme,
    aiSpeed: typeof saved.aiSpeed === 'string' && saved.aiSpeed in AI_DELAY ? (saved.aiSpeed as AiSpeed) : DEFAULT_OPTIONS.aiSpeed,
  }
}

export const saveOptions = (options: Options) => write(KEYS.options, options)

export function loadSetup(): Setup {
  const saved = read(KEYS.setup)
  return validSetup(saved) ? saved : structuredClone(DEFAULT_SETUP)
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
