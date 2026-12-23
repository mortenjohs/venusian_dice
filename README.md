# Venusian Dice

A fan version of **Martian Dice** (by Scott Almes) that runs in the browser. Abduct cows, humans and chickens, but don't let the tanks outnumber your death rays.

**Play it at <https://www.ervik.fr/venusian_dice/>**

- 2 to 6 players on one device, each a human or an AI (Easy, Medium, Hard or Expert)
- English, French and Norwegian (bokmål)
- A standard theme and a Christmas theme (automatic in December)
- Runs entirely in the browser: no server, no account, nothing to install

This is an unofficial fan project, not affiliated with the designer or the publishers. If you like it, buy the game!

## Requirements

- [Node.js](https://nodejs.org/) **22.12 or later** (Vitest needs it; Vite needs at least 20.19) and npm
- Optional: Ruby, only to regenerate the test fixtures from the original code in `legacy/`

Check your Node version with `node --version`. If you use nvm, run `nvm use` in the project folder: `.nvmrc` asks for Node 22.

## Getting started

```sh
git clone https://github.com/mortenjohs/venusian_dice.git
cd venusian_dice
npm install
npm run dev
```

Open the address Vite prints (usually <http://localhost:5173/>). The page reloads as you edit the code.

## Building

```sh
npm run build      # type-check, then build the site into dist/
npm run preview    # serve dist/ locally to check the build
```

`dist/` is a static site: copy it to any web server. It works under a sub-path (for example `/venusian_dice/`) because `vite.config.ts` uses relative paths (`base: './'`).

## Testing

```sh
npm test                                          # all tests (Vitest)
npx vitest run tests/ai.test.ts                   # one file
npx vitest run tests/ai.test.ts -t "last chance"  # one test
npm run typecheck                                 # TypeScript only
```

The tests cover the rules, the end of the game and saving, the AIs, the translations and the in-game tips. `tests/parity.test.ts` replays games recorded from the original Ruby code and checks that every state matches.

### Screenshots

To check the interface without opening a browser, a script plays through the page in headless Chromium and saves screenshots (desktop and mobile, first visit, end of game, hot-seat hand-off). It fails if the page logs an error.

```sh
npx playwright install chromium   # once
npm run dev                       # in another terminal
npm run screenshots -- http://localhost:5173/ screenshots
```

## Other scripts

| Command | What it does |
|---|---|
| `npm run bench -- hard expert 500` | Plays two AI levels against each other (here 500 games) and reports how often each wins |
| `npm run turn-distribution` | Regenerates `src/ai/turnDistribution.ts`, the turn scores the Expert AI uses to estimate its chances |
| `npm run fixtures` | Regenerates `tests/fixtures/ruby-trace.json` from the Ruby code (needs Ruby) |

## Deployment

Pushing to `master` runs `.github/workflows/deploy.yml`, which installs, tests, builds and publishes `dist/` to GitHub Pages. It can also be run by hand from the Actions tab.

## Project layout

```
index.html          the page
src/game/           the rules: dice, one turn (Game), players and turns (GameManager)
src/ai/             the AI levels, run in a Web Worker
src/ui/             drawing, animation, dialogs, settings, tips and translations (i18n/)
public/gfx/         dice images (standard/ holds the standard theme)
tests/              Vitest tests and the recorded Ruby games
scripts/            benchmark, turn distribution and screenshots
legacy/             the original 2013 Ruby/Sinatra version, kept for reference
```

[AGENTS.md](AGENTS.md) describes the architecture in more detail.

## How to play

In the game, the **How to play** button explains the rules. In short: roll the dice, keep all the dice of one face, then roll the rest again or bank your points. Each kind of Earthling can be kept once per turn; death rays as often as you like. Tanks are set aside automatically, and if they outnumber your death rays when the turn ends, it scores 0. The first to reach the target score (25 by default) ends the game at the end of that round.

## History

The game came out in 2011. The original version of this program was written in Ruby in 2013 (a Sinatra web app with a Christmas edition). It was ported to TypeScript in 2026 to run entirely in the browser, with up to six players, four AI levels and a target score. The Ruby code is still in `legacy/`; see the About dialog in the game for the full story.

## Credits

Martian Dice was designed by Scott Almes and published by Tasty Minstrel Games ([BoardGameGeek](https://boardgamegeek.com/boardgame/99875/martian-dice)). Venusian Dice is by [mortenjohs](https://www.ervik.fr/).
