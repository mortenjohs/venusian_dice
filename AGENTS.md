# AGENTS.md

Guidance for AI coding agents (Claude Code, Gemini CLI, Codex, Cursor, Copilot, etc.) working in this repository. This is the single source of truth: `CLAUDE.md` and `GEMINI.md` only import this file, so edit this one.

## Overview

Venusian Dice, a fan version of Martian Dice (by Scott Almes) in the browser: 2–6 players on one device (hot-seat), each a human or an AI at one of four levels. It runs entirely client-side and is deployed to GitHub Pages at <https://www.ervik.fr/venusian_dice/> (GitHub repo `mortenjohs/venusian_dice`). It began as a TypeScript port of a 2013 Ruby/Sinatra app, which is kept in `legacy/`.

## Commands

```sh
npm install
npm run dev                  # Vite dev server
npm test                     # Vitest (fast; includes the Ruby parity replay)
npx vitest run tests/ai.test.ts -t "last chance"   # one file / one test
npm run typecheck
npm run build                # type-check + build to dist/
npm run bench -- hard expert 500     # AI levels against each other, full games
npm run screenshots -- http://localhost:5173/ screenshots   # drive the UI in headless Chromium (needs `npm run dev`, and once: npx playwright install chromium)
npm run turn-distribution    # regenerate src/ai/turnDistribution.ts
npm run fixtures             # regenerate tests/fixtures/ruby-trace.json from the Ruby code (needs Ruby)
```

Pushing to `master` runs `.github/workflows/deploy.yml`: test, build, deploy `dist/` to GitHub Pages. `vite.config.ts` uses `base: './'` because the site is served from a sub-path.

## Architecture

- **`src/game/`**: pure rules, no DOM. Randomness is always an injected `Rng` (`() => number` in [0, 1)), so tests can script dice.
  - `Game` is one player's turn, a state machine (`can_roll` → `keep` → `can_roll` …). Tanks lock automatically after each roll. Each livestock type (`cow`, `human`, `chicken`) can be kept once per turn; `deathray` (two of six faces) repeatedly. Score is 0 if tanks outnumber death rays, else 1 per livestock die +3 if all three types are kept. `pass` resets the same `Game` for the next player.
  - Moves are tuples: `['roll', null]`, `['pass', null]`, `['keep', face]`, and `['next', null]` (legacy, GameManager only). `Game.validMoves()` is the source of truth and its order matches Ruby.
  - `GameManager` rotates players, banks the turn score on `pass` (recorded in `lastTurn`), and ends the game at the end of the round in which someone reached `targetScore` (default 25; highest wins, ties share). `toJSON`/`fromJSON` save and restore a game. It records every finished turn (`turnLog`: points, Earthlings abducted by kind, bust, rolls, dice left, tanks), giving `scoreHistory`, `abductionHistory`, `abductionsByPlayer` and `statsByPlayer` for the end-of-game charts and table (null for older saves without a turn log; the averages leave out turns saved before rolls, dice left and tanks were recorded). `state()` still returns the Ruby web service's JSON shape, for the parity test.
- **`src/ai/`**: levels are defined in `levels.ts` (`createAi`).
  - Easy and Medium: `MontyPlayer`, Monte Carlo with random continuations of the turn (8 / 128 per move).
  - Hard: `TurnSolver`, exact expectimax over a turn's states (locked-dice counts), maximising expected points. ~50 ms per solve; one shared instance.
  - Expert: the same solver, but each final turn score s is valued by the estimated probability of winning after banking s (`endgame.ts`: plays out the rest of the game with turn scores drawn from `turnDistribution.ts`). Needs the game context (scores, seat, target), so it is built per turn.
  - `worker.ts` runs the AI in a Web Worker and reuses it for the moves of one turn.
- **`src/ui/`**: `main.ts` is the controller (applies moves, writes the log, paces AI moves, hot-seat hand-off screen, dialogs, keyboard shortcuts R/B, saves to localStorage). `render.ts` draws the state; `animate.ts` makes dice fly between the kept area and the dice pool (each die image carries `data-die`, its stable `Dice.id`; only dice that change area fly); freshly rolled dice first tumble in one ungrouped row (`ROLL_TIME`, a `data-zone="rolling"` row), flicking through random faces, then fly into their groups, and tanks to the kept area once those flights have landed (a die moved again mid-flight carries on from where its copy is); humans and AIs can't move until they've landed; `theme.ts` holds the standard and Christmas labels and images; `settings.ts` holds setup (seats, target, and Random order, which shuffles the seats at the start of each game since playing last is an advantage), options (theme `auto` = Christmas in December; Animations on/off) and the saved session; `results.ts` fills the end-of-game dialog (winner, ranking, SVG line charts of the scores, target dotted, and of the Earthlings abducted by all players, a small bar chart per player, and a table of each player's rolls and dice left per turn, best turn and tanks rolled; colours follow the player or the kind of Earthling, with markers, dashes and labels so colour is never the only cue); `confetti.ts` bursts confetti on a popover canvas above it when the game ends; `i18n/` holds the text in English, French and Norwegian bokmål (`types.ts` is the shape every language must fill; `t` is the current one). The language is the browser's (`navigator.languages`) unless chosen in Options, else English. Static text in `index.html` carries `data-i18n` keys (`-html`, `-title`, `-aria-label` variants) into `t.page`; `tests/i18n.test.ts` checks every key exists in every language. Theme face names live there too (`getTheme()`). Log entries are stored as events (`LogEvent`) and worded when shown, so the log follows a change of language or theme; default player names ("Player 1", "Joueur 1", "Spiller 1") follow the language too. `tips.ts` teaches the rules in play: a first visit (nothing in localStorage, `isFirstVisit()`) opens a three-card welcome (`dlg-welcome`, text in `t.welcome`), then tips appear beside what they explain the first time each applies on the real dice (`applicableTips`, pure and tested in `tests/tips.test.ts`; text in `t.tips`). Each is shown once, saved under `venusian-dice/tips`, until all are seen or the player clicks No more tips; a tip hides when the player moves, and waits while a dialog or the hand-off screen is up. Players from before tips existed don't get them; How to play has a button to see the welcome and tips again. `sky.ts` draws the night sky behind the page (twinkling stars, plus snow in the Christmas theme) without redrawing anything while it moves: the stars are drawn once on a canvas (again on resize), each twinkle is a small element animated with the Web Animations API, and snow is three layers of flakes drawn once into seamless 1,600 px tiles and slid down by CSS transform animations, so no script runs per frame (a full-screen canvas redrawn every frame was heavy in Firefox). When passing is the only valid move (nothing keepable after a roll, or every die kept), the turn is over: the status line says so, the player ends it with End turn, and the log notes it. When an AI ends its turn and anyone at the table is human, the pass waits (`aiTurnDone`) until the person clicks Continue (or presses C/Enter), so the AI's kept dice and result stay in view. All motion (sky, flying dice, CSS animations via `body.no-motion`) is off when the Animations option is off or the device prefers reduced motion; see `applyMotion()` in `main.ts`.
- **Assets**: `public/gfx/*.png` are the original (Christmas) dice; `public/gfx/standard/*.svg` the standard theme, drawn to match.

## Tests

- `tests/parity.test.ts` replays games recorded from the Ruby `GameManager` (`legacy/export_fixtures.rb`) with the recorded dice and compares every `state()`. It runs with `targetScore: Infinity` because the Ruby game never ended. It guards the core rules and move ordering; if a rule change is intended, update or narrow the test deliberately rather than regenerating from Ruby.
- `tests/game.test.ts` (rules), `tests/gameManager.test.ts` (end of game, saving), `tests/ai.test.ts` (solver exactness, end-game decisions, Monte Carlo sanity).
- For UI changes, run `npm run screenshots` and look at the images; it fails on page errors.

## Legacy (`legacy/`)

The original Ruby code, kept for reference and for regenerating fixtures. Run Ruby files from inside `legacy/` (they `require "./file.rb"`): `cd legacy && ruby webservice.rb` serves on port 7654. Its packaging (Platypus, Ocra) and old builds (`legacy/dist/`, git-ignored) are obsolete. Known Ruby bugs: `random_player.rb` is broken; `gametester1.rb` requires `./Game.rb` (wrong case) and calls `Player.new` without an id; `MontyPlayer` keeps simulating a fresh turn after a random pass (fixed in the TS version).
