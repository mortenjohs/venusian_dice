# AGENTS.md

Guidance for AI coding agents (Claude Code, Gemini CLI, Codex, Cursor, Copilot, etc.) working in this repository. This is the single source of truth: `CLAUDE.md` and `GEMINI.md` only import this file, so edit this one.

## Overview

A dice game where a human plays a Monte Carlo AI in the browser. It is a TypeScript port of a 2013 Ruby/Sinatra app, which is kept in `legacy/`. The port runs entirely client-side (no server) and is deployed to GitHub Pages as a static site.

The port is deliberately **exact**: same rules, same move ordering, same UI text and behaviour (including the Christmas labels, the manual **Next** button for AI moves, and no end-of-game). Behaviour changes are planned as separate follow-ups; don't mix them into port fixes.

## Commands

```sh
npm install
npm run dev          # Vite dev server
npm test             # Vitest; includes the Ruby parity replay (~15 s)
npx vitest run tests/game.test.ts -t "scores 0"   # one file / one test
npm run typecheck
npm run build        # type-check + build to dist/
npm run bench -- 6 20   # MontyPlayer vs RandomPlayer, depths 2..2^6, 20 games each
npm run fixtures     # regenerate tests/fixtures/ruby-trace.json from the Ruby code (needs Ruby)
```

Pushing to `master` runs `.github/workflows/deploy.yml`: test, build, deploy `dist/` to GitHub Pages. `vite.config.ts` uses `base: './'` so the build works under the Pages sub-path.

## Architecture

- **`src/game/`**: pure rules, no DOM. Randomness is always an injected `Rng` (`() => number` in [0, 1)), so tests can script rolls.
  - `Game` is one player's turn, a state machine (`can_roll` → `keep` → `can_roll` …). Tanks lock automatically after each roll. Each livestock type (`cow`, `human`, `chicken`) can be kept once per turn; `deathray` (two of six faces) repeatedly. Score is 0 if tanks outnumber deathrays, else 1 per livestock die +3 if all three types are kept. `pass` resets the same `Game` for the next player.
  - Moves are tuples: `['roll', null]`, `['pass', null]`, `['keep', face]`, and `['next', null]` (GameManager only). `Game.validMoves()` is the source of truth, and its **order matters** (it matches Ruby: pass first, then keeps in order of first appearance among free dice). `performMove` ignores invalid moves.
  - `GameManager` rotates players, banks the turn score on `pass`, and builds `GameView`: the same JSON shape the Ruby web service returned, which the UI renders. A player not on turn only gets `['next', null]`.
- **`src/ai/`**: `MontyPlayer` scores each valid move by the mean of `depth` random playouts and never passes on 0 while free dice remain. `RandomPlayer` is the baseline. `worker.ts` runs `MontyPlayer` in a Web Worker for the page.
- **`src/ui/main.ts`** + **`index.html`**: replaces both `legacy/public/game.html` and the Sinatra routes. It holds the `GameManager` in memory, so a reload loses the game (the Ruby version kept it in the session). Static assets are in `public/` (`public/gfx/` die images).

## Tests

- `tests/parity.test.ts` replays games recorded from the Ruby `GameManager` (`legacy/export_fixtures.rb`), feeding the recorded dice rolls into the TS port and comparing every `GameView`. Any change to rules or move ordering shows up here. If a behaviour change is intended, the fixture no longer applies to that behaviour: update or narrow the test deliberately, don't regenerate from Ruby to make it pass.
- `tests/game.test.ts` covers the rules directly and checks `MontyPlayer` move scores against values from the Ruby AI, within Monte Carlo tolerance.

## Legacy (`legacy/`)

The original Ruby code, kept for reference and for regenerating fixtures. Run Ruby files from inside `legacy/` (they `require "./file.rb"`): `cd legacy && ruby webservice.rb` serves on port 7654. Its packaging (Platypus for macOS, Ocra for Windows) and old builds (`legacy/dist/`, git-ignored) are obsolete now that the game is a web page. Known Ruby bugs: `random_player.rb` is broken, and `gametester1.rb` requires `./Game.rb` (wrong case) and calls `Player.new` without an id.
