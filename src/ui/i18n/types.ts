// The shape of a translation. Every language implements all of it, so a
// missing string is a type error.

import type { AiLevel } from '../../ai/levels'
import type { Face, Livestock } from '../../game/dice'
import type { AiSpeed } from '../settings'
import type { ThemeId } from '../theme'

export interface FaceText {
  one: string
  many: string
}

/** The names a theme gives the dice faces, in one language. */
export type FaceNames = Record<Face, FaceText>

/** Text of the static page (index.html), by its data-i18n key. */
export interface PageText {
  /** Before the author's name under the title: "by mortenjohs". */
  by: string
  newGame: string
  howToPlay: string
  about: string
  options: string
  currentTurn: string
  keptThisTurn: string
  rollShortcut: string
  bankShortcut: string
  continueShortcut: string
  scores: string
  gameLog: string
  /** HTML: the credit line in the footer. */
  footerCredit: string
  sourceOnGitHub: string
  passDeviceTo: string
  startTurn: string
  newGameIntro: string
  addPlayer: string
  firstTo: string
  randomOrder: string
  points: string
  cancel: string
  startGame: string
  theme: string
  aiSpeed: string
  language: string
  animations: string
  reducedMotionNote: string
  done: string
  close: string
  playAgain: string
  gotIt: string
  /** In How to play: start the welcome and the tips over. */
  replayIntro: string
  /** HTML: the whole About text. */
  aboutBody: string
}

/** The tips shown during play, once each; see tips.ts. */
export type TipId = 'roll' | 'tanks' | 'keep' | 'earthlings' | 'bank' | 'danger' | 'turnOver' | 'ai' | 'scores'

/** HTML for a card of the welcome; `img(face)` gives a small die picture. */
export type WelcomeCard = { title: string; body: (faces: FaceNames, img: (face: Face) => string, target: number) => string }

/** Something that happened, for the game log; worded when shown, so it follows the language and theme. */
export type LogEvent =
  | { type: 'rolled'; faces: [Face, number][] }
  | { type: 'kept'; face: Face; n: number }
  | { type: 'usedEveryDie' }
  | { type: 'nothingToKeep' }
  | { type: 'bust' }
  | { type: 'banked'; score: number; total: number }
  | { type: 'wins'; score: number }
  | { type: 'shareWin'; others: string[]; score: number }

export interface Strings {
  /** BCP 47 code, for <html lang>. */
  lang: string
  page: PageText
  themes: Record<ThemeId, { label: string; title: string; faces: FaceNames }>
  themeAuto: string
  languageAuto: string
  aiLevels: Record<AiLevel, { label: string; description: string }>
  aiSpeeds: Record<AiSpeed, string>

  /** "3 Cows", "1 Death ray": a number of dice of one face. */
  count(faces: FaceNames, face: Face, n: number): string
  /** "a, b and c". */
  list(items: readonly string[]): string

  // Players and seats
  playerName(n: number): string
  human: string
  ai(level: string): string
  nameLabel: string
  playerTypeLabel: string
  removePlayer: string
  die: string

  // The status line: each follows the player's name.
  winsWith(points: number): string
  shareWinWith(points: number): string
  results: string
  aiBanks(points: number, total: number): string
  beatenBy(faces: FaceNames): string
  isPlaying(level: string): string
  usedEveryDie: string
  nothingToKeep: string
  turnOverEndIt: string
  yourTurnRoll: string
  rollOrBank: string
  chooseFace: string

  // The kept area
  turnScore: string
  versus: string
  outnumber(faces: FaceNames): string
  allThreeBonus: string
  keepForBonus(faces: FaceNames, kind: Livestock): string

  // The dice pool
  rolling: string
  rolled: string
  gameOver: string
  noDiceLeft: string
  diceToRoll(n: number): string
  everyDieKept: string
  pickFace: string
  nothingYouCanKeep: string
  keep(countText: string): string
  alreadyKept(countText: string): string
  setAside(countText: string): string
  nothingBut(faces: FaceNames): string

  // Buttons
  rollDice(n: number): string
  bankPoints(points: number): string
  endTurn: string
  bankTitle: string
  endTurnTitle: string
  continue: string
  continueYourTurn: string
  continueTurnOf(name: string): string

  // Scoreboard
  round(round: number, target: number): string
  final(target: number): string

  /** HTML for How to play; `img(face)` gives a small die picture. */
  rules(faces: FaceNames, img: (face: Face) => string): string

  /** The welcome on a first visit: a few cards on the rules. */
  welcome: {
    cards: WelcomeCard[]
    /** "1 / 3" */
    step(n: number, total: number): string
    showTips: string
    skip: string
    back: string
    next: string
    play: string
  }

  /** Tips during play. `name` is the player on turn. */
  tips: Record<TipId, (faces: FaceNames, name: string) => string>
  tip: string
  noMoreTips: string

  /** A game log line, after the player's name. */
  log(event: LogEvent, faces: FaceNames): string

  // The results popup
  resultsWins(name: string): string
  resultsShareWin(names: readonly string[]): string
  resultsSub(points: number, rounds: number): string
  scoreByRound: string
  abductedByAll: string
  abductedByPlayer: string
  roundAxis: string
  start: string
  afterRound(r: number): string
  target(n: number): string
  inAll(n: number): string
  /** The table of turn statistics, one row per player. */
  statsTitle: string
  statsPlayer: string
  statsRolls: string
  statsDiceLeft: string
  statsBestTurn: string
  statsTanks(faces: FaceNames): string
}

/** "Death rays" → "death rays", "Pères Noël" → "pères Noël": a name inside a sentence. */
export const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
