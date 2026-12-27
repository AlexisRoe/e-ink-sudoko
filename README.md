# Sudoku (e-ink-sudoku)

An offline-first Sudoku PWA for low-latency e-ink screens in portrait mode, built with security by design.
Everything stays on the device; the app makes no network requests.

**Play it: https://sudoku.mnrv.cc**

## Table of contents

- [Motivation](#motivation)
- [Features](#features)
- [Screenshots](#screenshots)
- [Getting started](#getting-started)
- [Architecture](#architecture)
- [Security](#security)
- [Documentation](#documentation)
- [License](#license)

## Motivation

I wanted an endless supply of Sudoku puzzles for travelling. I already read and work on my e-ink tablet, so it
should run there: offline, without accounts or ads, in pure black and white and without animations that make an
e-ink screen ghost and lag. The app generates every puzzle on the device, so the supply never runs out, even
without a connection.

## Features

- **Endless puzzles** in three levels (Beginner, Medium, Expert), defined by the solving techniques a puzzle needs.
  Every puzzle has exactly one solution: the generator verifies it, and puzzles from storage or imports are
  checked again.
- **The Daily**: one puzzle per day, the same on every device with the same Daily level; the level is a setting
  per device.
- **Two input styles**: number first (pick a number, tap cells) or cell first (tap a cell, pick a number). The
  whole game can also be played with a keyboard (arrows, 1–9, Backspace).
- **Notes** (pencil marks) with auto-removal, "Fill in all notes" in one step, and a clear notes mode (dashed
  board border, "Notes mode" header). Notes can be turned off completely.
- **Help when stuck**: unlimited undo and redo, erase, 3 hints per game that name the technique behind them,
  optional error and conflict display, and highlighting of equal numbers.
- **Game menu**: New game, How to play, Restart puzzle and Abandon game, then Settings, Check board, Fill in all
  notes, Solve puzzle and Home. "Check board" only says whether every number so far is right, never where a
  wrong one is. "Solve puzzle" shows the solution with the starting numbers inverted; such games never count in
  statistics.
- **Finishing**: a correctly filled board is saved as completed and congratulated with time, hints, mistakes and
  any new best time, with New game (same level) and Home. A full board with a wrong number says so and stays
  playable.
- **Streaks and history**: day streak, best streak and Daily streak on the home screen. History lists every
  game (filterable by level) with completion rate, best and average times per level, and a heatmap of the games
  started per day over the last 30 days. Each wrong number counts as one mistake per cell.
- **How to play**: the rules, how the app works, and solving techniques with small example boards.
- **Made for e-ink**: pure black and white, no animations, large touch targets, a "Refresh screen" flash against
  ghosting.
- **Private and offline**: autosave of every move to IndexedDB, export and import of all data as a file,
  installable, works fully offline after the first visit.

## Screenshots

| Game | Notes mode | Game menu |
| --- | --- | --- |
| ![Game in progress with the 7s highlighted and the last hint named in the header](docs/screenshots/game.png) | ![Notes mode with every note filled in and a dashed board border](docs/screenshots/notes-mode.png) | ![Game menu in two groups](docs/screenshots/menu.png) |

| Home | History | Solved automatically |
| --- | --- | --- |
| ![Home screen with streaks, Continue, the Daily and last results](docs/screenshots/home.png) | ![History with statistics per level and the games-per-day heatmap](docs/screenshots/history.png) | ![Solved board with the starting numbers inverted](docs/screenshots/auto-solved.png) |

| Settings | How to play |
| --- | --- |
| ![Settings with toggles, the Daily level and About](docs/screenshots/settings.png) | ![How to play with the rules and an example board](docs/screenshots/how-to-play.png) |

`npm run screenshots` takes them again from a scripted session (`e2e/readme-screenshots.spec.ts`).

## Getting started

Requires Node.js `>=24.17.0` (see `.nvmrc`).

```bash
npm ci            # install from the lockfile
npm run dev       # dev server (no service worker)
npm run check     # lint + typecheck + unit/UI/integration tests with coverage thresholds + build
npm run coverage  # tests with the coverage report in coverage/ (fails below the thresholds)
npm run security  # npm audit + registry signature verification
npm run e2e:install  # once: download the Playwright browser
npm run e2e       # end-to-end tests against the production build
npm run screenshots  # retake the README screenshots in docs/screenshots/
npm run icons     # redraw the app icons in public/ (scripts/generate-icons.mjs)
npm run build && npm run preview   # try the installable, offline-capable build
```

VS Code suggests the Biome and Vitest extensions (`.vscode/extensions.json`).

To install it on a device, open https://sudoku.mnrv.cc (or the local preview) in the browser and use "Add to home
screen" / "Install app". After the first visit it works fully offline. While online, the open app looks for updates
every hour (and when the connection comes back); they download in the background and apply the next time the app
is opened, never during a game.

Already installed from the old address https://sudoko.mnrv.cc? It keeps working and gets the same updates. Games are
stored per address, so the new one starts empty; to move, export a backup under Settings and import it there.

## Architecture

A client-only React 19 + TypeScript app built with Vite. There is no backend: the static build is served from
Cloudflare, and all state lives in the browser. Code is organised by domain (`game/`, `sudoku/`, `daily/`,
`stats/`, `settings/`, …), each split into kind folders (`components/`, `hooks/`, `services/`, `store/`,
`types/`, …). Dependencies point inwards: view → hook → service → store. Views only render, hooks hold the logic,
and every type is documented ([ADR 0006](docs/decisions/0006-code-structure-and-documentation.md)).

```mermaid
flowchart TB
  subgraph Browser["Browser (installed PWA)"]
    direction TB
    UI["Views and components<br/>e-ink-ui-lib via src/ui/index.ts"]
    Hooks["Hooks<br/>input model, data access"]
    Services["Services (pure)<br/>game rules, stats, daily, import/export"]
    Stores["zustand stores<br/>games, settings, puzzle stock"]
    IDB[("IndexedDB<br/>validated on load")]
    Worker["Generator Web Worker<br/>seeded generator, solver, rater"]
    SW["Service worker<br/>precache for offline use"]
    UI --> Hooks --> Services
    Hooks --> Stores
    Stores <--> IDB
    Hooks -- "generate(level, seed)" --> Worker
    Worker -- "puzzle (validated)" --> Stores
  end
  CDN["Static hosting<br/>(Cloudflare Workers assets)"] -- "first visit and updates only" --> SW
  SW --> UI
```

- **Puzzle engine** (`src/sudoku/`): a logical solver with singles, pairs, triples, pointing, box-line, X-Wing,
  Swordfish and XY-Wing rates puzzles by their hardest technique. The seeded generator runs in a Web Worker and
  keeps a stock of 3 puzzles per level, so a new game starts instantly.
- **State and storage**: zustand stores persisted to IndexedDB, one row per game; every load is validated and
  versioned with migrations.

Details: [docs/architecture.md](docs/architecture.md) and the [decisions](docs/decisions/).

## Security

Security is part of the design, not an add-on; the full model is in [SECURITY.md](SECURITY.md).

- **No server, no accounts, no network requests**: nothing leaves the device, so there is nothing to leak or
  attack remotely.
- **All input is untrusted**: stored data, import files and worker messages are validated against allowlists,
  versioned and migrated; invalid data is rejected, never partially applied.
- **Strict Content Security Policy** with Trusted Types in production, plus security headers (HSTS, `nosniff`,
  `frame-ancestors 'none'`, a restrictive `Permissions-Policy`).
- **Supply chain**: exact dependency versions, installs from the lockfile, a 7-day release-age cooldown,
  `npm audit` with registry signature verification, dependency review, CodeQL, gitleaks and a workflow audit in
  CI.
- Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md#reporting-a-vulnerability).

## Documentation

- [Concept](docs/concept.md): what the app does and its acceptance criteria
- [Architecture](docs/architecture.md): layers, domains, flows, threat model
- [Decisions](docs/decisions/): engine, PWA updates, state and storage, deployment, CI and supply chain
- [Changelog](CHANGELOG.md) and [release notes](docs/releases/)
- [Security policy](SECURITY.md): reporting vulnerabilities, automated checks
- [AGENTS.md](AGENTS.md): how work is done in this repository

## License

[MIT](LICENSE) © Alexis Roehrling
