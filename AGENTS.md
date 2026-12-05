# AGENTS.md

Guidance for AI coding agents (Claude Code, Gemini CLI, Codex, Cursor, Copilot, etc.) working in this repository. This is the single source of truth: `CLAUDE.md` and `GEMINI.md` only import this file, so edit this one.

## Overview

A dice game in Ruby (2013-era code) where a human plays an AI in a browser. A Sinatra web service serves a single-page jQuery front end (`public/game.html`) and keeps one game per browser session. There is no test suite, no linter and no build step for development.

## Commands

```sh
bundle install          # only dependency is sinatra (pinned in Gemfile.lock: sinatra 1.4.4, rack 1.5.2)
ruby webservice.rb      # serves on 0.0.0.0:7654; open http://localhost:7654/game.html
ruby gametester1.rb     # offline benchmark: Monte Carlo vs random play (see caveats below)
```

Run every script from the repo root: files load each other with `require "./file.rb"` relative paths.

`webservice.rb` adds the local `gems/` directory (git-ignored, vendored for the packaged apps) to the gem path, so it can run without installed gems.

## Architecture

Layers, bottom to top:

- **`Dice`** (`dice.rb`): one six-sided die. Faces: `:cow`, `:human`, `:chicken` (livestock), `:tanks`, and `:deathray` (on two faces).
- **`Game`** (`game.rb`): one player's turn, as a state machine (`:can_roll` → `:keep` → `:can_roll` …, or `:passed`). Holds `@free_dice` and `@locked_dice`. Tanks are locked automatically after every roll. Each livestock type can be kept only once per turn; deathrays can be kept repeatedly. The score is 0 if tanks outnumber deathrays; otherwise it is 1 per livestock die, plus 3 when all three livestock types are kept. `pass` resets the dice for the next player, so a single `Game` instance is reused across turns.
- **Moves** are 2-element arrays everywhere: `[:roll, nil]`, `[:pass, nil]`, `[:keep, :cow]`, and `[:next, nil]` (GameManager only). `Game#valid_moves` is the source of truth. `perform_move` silently rejects anything not in that list.
- **`GameManager`** (`gamemanager.rb`): multiplayer wrapper. It holds a hash of `Player`s keyed by id, rotates turns, adds `current_turn_score` to the current player on `:pass`, and builds the JSON-able `state(player_id)` hash the front end renders. A player who isn't on turn only gets `[[:next, nil]]` as a valid move.
- **`Player`** (`player.rb`): id, cumulative score, and an optional `ai` object that responds to `next_move(game)`.
- **AI**: `MontyPlayer` (`monty_player.rb`) runs a Monte Carlo search. For each valid move it plays `depth` random playouts on `game.copy_game_state` and picks the highest mean score. It never passes with a zero score while free dice remain. `Game` also has its own copy of this logic (`calculate_valid_moves_scores` / `calculate_best_move` / `random_move`), which `gametester1.rb` uses.
- **Web layer** (`webservice.rb`): GET endpoints `/new_game`, `/state`, `/roll`, `/pass`, `/keep/:type` and `/next`, each returning `GameManager#state("Player")` as JSON. `/next` asks the current player's AI for one move, and the front end polls it while the AI is on turn. The AI strength is `2**AI_DIFFICULTY` playouts per move. The `GameManager` object lives in the Sinatra session (`session[:gamemanager]`), so every route except `/new_game` fails until a game has been created.

## Known quirks

- `random_player.rb` references `current_turn_score` and `@free_dice`, which don't exist on that class, so it is broken. Use `Game#random_move` instead.
- `gametester1.rb` requires `"./Game.rb"` (wrong case; fails on case-sensitive filesystems) and calls `Player.new` without the required `id` argument.

## Packaging

The built outputs are git-ignored.

- macOS: `MartianDice.platypus` (Platypus app bundle). Its `BundledFiles` use absolute paths under the old `~/Dropbox/...` location.
- Windows: `windows-exe-creator.bat` uses `ocra` to produce `MartianDice.exe`.
