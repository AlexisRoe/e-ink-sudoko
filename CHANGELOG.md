# Changelog

All notable changes to this project are documented in this file. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.7.3] - 2027-01-01

### Changed

- The app downloads about 20 % less JavaScript (320 kB instead of 403 kB, uncompressed), because `e-ink-ui-lib` 1.8.1
  only brings along the components the app uses.
- Dialogs take the keyboard focus when they open and are announced by their title in screen readers.
- New versions of `e-ink-ui-lib` no longer wait for the 7-day release cooldown, in npm and in Dependabot.

## [1.7.2] - 2027-01-01

### Changed

- Building the app now requires Node.js 26.15.1 or newer (the current LTS, was 24.17.0).
- Dependencies updated, among them TypeScript 7.1, Vite 8.4.6, Biome 2.6.12, Playwright 1.66 and zustand 5.1.1.

### Security

- Build tools updated to fix known vulnerabilities: `js-yaml` 4.3.3 (GHSA-2xrw-5p2q-h55j), `glob` 15.0.14
  (GHSA-c2rc-mfgr-7g6v, GHSA-hp5p-9wvv-f553, GHSA-ph72-6qx5-m2gq, GHSA-w4g8-mp59-hhc3) and `minimatch` 11.0.27
  (GHSA-p9q2-3w37-w9wr and related). None of them is part of the app itself.

## [1.7.1] - 2026-12-27

### Changed

- The app has a new, correctly spelled address: https://sudoku.mnrv.cc. The old one, https://sudoko.mnrv.cc, keeps
  working and getting updates, so installed games need no change. Each address stores its own games; to move, export
  a backup under Settings and import it at the new address.
- The GitHub repository is now called `e-ink-sudoku`; GitHub redirects links to the old name.

## [1.7.0] - 2026-12-26

### Added

- `npm run icons` redraws every app icon and favicon from one script (`scripts/generate-icons.mjs`).

### Changed

- The app is now called **Sudoku** (it was Sudoblo): on the home screen, in the browser and install dialog, under
  Settings › About and in backup files, which are now named `sudoku-backup-<date>.json`. Saved games, settings,
  Dailies and existing backups keep working.
- New app icon and favicon: a Sudoku box with one black cell per row and column, in pure black and white, with
  equally big cells that stay sharp at every size.

## [1.6.1] - 2026-12-12

### Fixed

- The app starts and plays offline again after the first visit (#59). The production Content Security Policy
  also applies to the service worker and blocked it from loading Workbox, so the worker installed without
  caching anything and every launch needed an internet connection. Workbox is now built into the service
  worker itself.
- A running app now looks for a new version every hour and when the connection comes back, instead of only when
  it is opened. Offline the check is skipped and the installed version keeps working; a found version still
  downloads in the background and runs on the next launch, never during a game.

### Changed

- `npm run preview` and the end-to-end tests send the headers of `public/_headers`, like Cloudflare does, so
  header-only problems show up before a release.

## [1.6.0] - 2026-12-05

### Added

- **Check board** in the game menu (while a game is in progress): a small window says only whether every
  number so far is right ("Looks good so far." or "Something is not right yet."), with Continue. It never shows
  where a wrong number is, counts no mistake and does not change the game.
- A full board with a wrong number now says "The board is full but not solved yet." above the number row; the
  game stays playable and finishes as soon as the number is fixed.

### Changed

- Solving the puzzle is congratulated: the finish panel says "Well done!" and "You solved the puzzle.", plus
  "New best time." when it is one (it said only "Solved").
- README: the feature list describes Check board and finishing, and the game menu screenshot shows the new
  entry.

## [1.5.0] - 2026-12-05

### Added

- The number picker that opens when you tap a cell disables a number once all nine of it are on the board
  (also in notes mode), drawn in the black-and-white hatched disabled style. Erase and Close stay available.
- ADR 0001 records why the `sudoku-core` package was not adopted as the puzzle engine.

## [1.4.0] - 2026-12-05

### Changed

- The game menu is in two groups with a small gap between them: New game, How to play, Restart puzzle and
  Abandon game, then Settings, Fill in all notes, Solve puzzle and Home.
- README: new screenshots (now including the game menu and How to play) and a feature list that matches the
  app. `npm run screenshots` retakes them from a scripted session.

### Fixed

- How to play no longer says the Daily is "one Medium puzzle per day, the same for everyone": its level is the
  Daily level setting of each device, and devices with the same level get the same puzzle.

## [1.3.4] - 2026-12-05

### Changed

- Every screen's header button says **Back**; History said "Home".
- Home, History, Settings and How to play share one screen layout (new candidate component `Screen`), so their
  headers, padding and Back buttons are the same. All CSS selectors are BEM classes; the hidden import field
  no longer uses hardcoded pixel sizes and is no longer an invisible tab stop.
- Tooling:
  - `.gitignore` keeps only what this project produces, and `biome.json` drops ignores that `.gitignore`
    already covers.
  - VS Code suggests the Biome and Vitest extensions.
  - The config files are type-checked as strictly as the app (`noUncheckedIndexedAccess`, `noUnused*`).
  - `npm run coverage` also writes `coverage/coverage-summary.json`.
  - Dependabot updates `vitest` with `@vitest/*` and `react` with `react-dom` (and their types) in one PR.

## [1.3.3] - 2026-12-05

### Changed

- CI: the jobs that run npm scripts share one setup action, `.github/actions/setup`. It installs Node.js from
  `.nvmrc` and restores `node_modules` from a cache keyed on the lockfile, so `npm ci` runs only when the
  lockfile, the Node version or the runner changes. The npm audit job still always installs fresh. No change to
  the app.

## [1.3.2] - 2026-12-05

### Fixed

- Placing the same wrong number in the same cell again (after erasing, undoing or restarting) no longer counts
  another mistake. Each wrong number counts once per cell.

### Changed

- Saved games remember which wrong numbers were already counted (schema version 4). Older games and backups
  are upgraded on load with none counted; their mistake counts are kept.

## [1.3.1] - 2026-12-04

### Fixed

- On small screens (narrower than about 430 px) the number keys wrap into two rows of 5 and 4, so each key is
  at least 44 px wide instead of about 33 px. The "3 left" captions are 12 px instead of 10 px.

### Changed

- Saving writes less to the device: the data version is written only when it changes, and a save with nothing
  new skips the database entirely.
- The game screen no longer redraws when other games change.

## [1.3.0] - 2026-12-04

### Added

- **Restart puzzle** in the game menu (after confirmation): back to the starting numbers; time, mistakes and
  hints used stay.
- **Redo** in the tool row: brings back undone moves while the game screen is open.
- **Fill in all notes** in the game menu (with notes turned on): every possible pencil mark at once, undone in
  one step.
- **Show conflicts** setting (off by default): strikes through numbers that repeat in a row, column or box,
  without comparing with the solution.
- Hints name the technique that finds their cell in the header, e.g. "Hint: Hidden single".
- History shows the completion rate per level; home shows a Daily streak.

### Changed

- Stored data moves to schema version 3: saved and imported settings get "Show conflicts" switched off.
  Exports from this version cannot be imported by 1.2.x.

## [1.2.2] - 2026-12-04

### Changed

- Offline install is about 1 MB smaller: the unused italic fonts are no longer downloaded up front (precache
  2651 KiB instead of 3719 KiB).
- Build files with content-hashed names are cached by the browser for a year, so returning visits download
  only what changed.
- Development: Playwright runs in CI against the build job's output with a cached browser and keeps traces of
  failed runs; `typecheck` is incremental (`tsc -b`); CI checks commits with commitlint like the local hook;
  the pre-commit hook lints staged files; every CI job has a timeout; new scripts `lint:fix`, `test:watch`,
  `test:changed` and `e2e:install`.

### Removed

- The unused dev dependency `workbox-window`.

### Security

- Every response sends `Cross-Origin-Resource-Policy: same-origin`.

## [1.2.1] - 2026-12-04

### Security

- Import: a backup with unfinished games the app cannot produce (more than one unfinished regular game, two
  open Dailies of one date, or a Daily dated after tomorrow) is rejected before any puzzle is checked. Before,
  a crafted file with thousands of unfinished games on hard puzzles could freeze the app for a long time.

### Fixed

- Import: unfinished Dailies dated before yesterday are imported as abandoned, as at startup, so backups from
  older versions still import.
- Import: the size limit counts bytes, not characters.

## [1.2.0] - 2026-12-04

### Added

- Keyboard play: the board is a single Tab stop. Arrow keys, Home and End move between cells and select them,
  1–9 types into the selected cell (a pencil mark in notes mode), Backspace or Delete erase it, and Enter or
  Space act like a tap. Starting numbers and hinted cells stay locked.
- Screen readers get the board as a grid, with the selected cell announced as selected.

## [1.1.3] - 2026-12-04

### Fixed

- Daily: an unfinished Daily dated two or more days ago is marked abandoned when the app starts; its board and
  play time stay in History. Yesterday's Daily stays open, so a game played past midnight can be finished.
  Before, old Dailies stayed open forever, could take over "Continue" and were re-checked at every start.

## [1.1.2] - 2026-12-04

### Fixed

- Game screen: on small portrait readers (such as 6" at 360×480) the whole game fits on one screen. The board
  takes the space left by the header and controls and stays square; before, the controls were pushed below
  the screen edge and the Hint button off its right side.
- Back and Home buttons are at least 48 px tall (were 24 px), so they are easy to tap.
- Touch: no grey flash on taps (each one cost an e-ink refresh), no pull-to-refresh or bounce, no long-press
  menu, and content keeps clear of notches and rounded corners.

## [1.1.1] - 2026-12-04

### Fixed

- Play time: the time spent before the move that finishes a game (the winning number, a hint that fills the
  last cell, "Abandon" or "Solve puzzle") is now counted. Before, it was dropped, so best and average times in
  History came out too low. Times saved earlier are unchanged.
- New game: when the puzzle generator crashes, cannot be loaded or stops answering for two minutes, starting a
  game now fails with the usual "try again" message and the next try starts a fresh generator. Before, "New
  game" could stay on "Preparing…" until the app was restarted.
- Daily: if a day's puzzle cannot be generated from its seed, two further fixed seeds of that day are tried, in
  the same order on every device. Before, such a Daily failed for the whole day. Dailies that already worked
  are unchanged.
- Daily: tapping the Daily always opens the Daily of the moment you tap, and a home screen left open moves to
  the new day at local midnight or when the device wakes up. Before, it could start yesterday's Daily.

### Changed

- Docs: the Daily level is a setting per device, so devices share a Daily only when they play it at the same
  level.

## [1.1.0] - 2026-12-04

### Changed

- History: the games started per day over the last 30 days are shown as a heatmap from the UI library instead
  of a column chart. Each column is a week (Monday at the top) and each day is shaded by the games started on
  it, darkest at five or more. Every day has a screen-reader label such as "2026-12-04: 3 games". The level
  filter still applies.
- History: the summary ("N games in the last 30 days, most on one day: N.") sits right under the section title,
  above the heatmap. The legend ("Less" to "More") starts at the left edge with extra space above it.

## [1.0.1] - 2026-12-04

### Changed

- Code structure: every domain keeps its screens at its root and splits everything else into kind folders
  (`components/<name>/`, `hooks/`, `services/`, `store/`, `types/`, …), with tests next to the code they test
  ([ADR 0006](docs/decisions/0006-code-structure-and-documentation.md)).
- Screens only render: their logic moved into tested hooks (`use-game-screen`, `use-home`, `use-history`,
  `use-data-transfer`, `use-preferences`, `use-refresh-flash`, `use-navigate`). Game rules stay in pure services.
- Every type, interface, property and union variant has a JSDoc comment.
- A convention test (`src/test/code-conventions.test.ts`) enforces folder placement, co-located tests, hook-only
  access to logic and JSDoc coverage as part of `npm run check`.
- `rolldown` (already installed through Vite) is now a pinned dev dependency, for the parser the convention test
  uses.

## [1.0.0] - 2026-12-04

### Added

- History: a histogram of the games started per day over the last 30 days, following the level filter.
- Settings › About: app name, version, the commit the build was made from (the merge commit on `main`) and the
  build time.
- Setting "Daily level" (dropdown, default Medium): the level a new Daily is generated with. A Daily already
  started or finished keeps its level.
- Setting "Notes" (default on): when off, the Notes button and pencil marks are hidden; stored notes are kept.
- "Solve puzzle" in the game menu: after a confirmation it fills in the solution and ends the game as solved
  automatically. The board stays for inspection with the starting numbers inverted. Such games never count for
  statistics, best times or streaks; a Daily solved this way is done for the day.
- Notes mode cue: the board border turns dashed and the header reads "Notes mode".
- README: motivation, features, screenshots, architecture diagram, security summary, license.

### Changed

- Turning notes mode on releases the selected number.
- Data schema version 2. Saved settings and games and version-1 backups are migrated on load or import.
- The puzzle generator verifies every puzzle by independent search and by logic before using it.

### Fixed

- The frame of a selected or highlighted cell now covers all four grid lines evenly; it no longer looks shifted
  inwards or open on some sides at box edges.

### Security

- Puzzles from the stored stock, worker replies and stored or imported games in progress are rejected unless they
  have exactly one solution, so a tampered puzzle can no longer start a game that cannot be completed.
- Build metadata comes only from validated commit hashes; git runs without a shell.

## [0.1.2] - 2026-12-04

### Added

- Separate CI workflows per concern (Lint, Test, Build, E2E, Security, CodeQL), each its own status check.
- Test coverage thresholds (80% lines, statements and functions, 70% branches), enforced by `npm run check`
  and CI; new `npm run coverage` script.
- `.github/CODEOWNERS`, Dependabot for npm and GitHub Actions (weekly, grouped, 7-day cooldown) and
  `.editorconfig`.

### Security

- Security workflow: dependency review on pull requests, `npm audit` plus registry signature verification,
  gitleaks over the full history and a zizmor audit of the workflows; runs on PRs, `main`, weekly and on demand.
- CodeQL static analysis on PRs, `main` and weekly.
- Hardened `.npmrc` (`save-exact`, `engine-strict`, `audit`) with a 7-day release-age cooldown
  (`min-release-age=7`) for every version npm resolves.

## [0.1.1] - 2026-12-04

### Added

- Deployment to Cloudflare Workers at https://sudoko.mnrv.cc, built and deployed from `main` by Workers
  Builds.

### Fixed

- Build config imports the deployment config with an explicit `.ts` extension, so `vite build` no longer warns
  and works with Vite's upcoming native config loader.

### Security

- Security headers on every response: the Content Security Policy as a header plus `frame-ancestors 'none'`,
  HSTS, `nosniff`, `no-referrer`, COOP and a restrictive `Permissions-Policy`.

## [0.1.0] - 2026-12-04

### Added

- Offline-first Sudoku PWA for e-ink screens: home, game, history, settings and how-to-play screens.
- Own puzzle engine: logical solver with singles, pairs, triples, pointing, box-line, X-Wing, Swordfish and
  XY-Wing; rating by hardest technique; seeded generation in a Web Worker with a stock of 3 per level.
- Daily puzzle per local date, identical on every device; day streak and best streak.
- Number-first and cell-first input, notes with auto-removal, unlimited undo that survives reloads, erase,
  3 hints per game, optional error display, highlight of equal numbers.
- Autosave of every move to IndexedDB through zustand stores, validated on load, with schema versioning.
- Export and strictly validated import of all data; screen refresh flash for e-ink ghosting.
- Service worker precaching for full offline use; updates apply on the next launch, never mid-game.
- Strict Content Security Policy with Trusted Types in production builds.
- `SECURITY.md` with the supported versions, private vulnerability reporting and the security model.

### Security

- `glob` in `workbox-build` overridden to 14.0.7 to fix GHSA-3g3m-2fjr-6pw4 and the related `minimatch`
  advisories.

[Unreleased]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.7.3...HEAD
[1.7.3]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.7.2...v1.7.3
[1.7.2]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.7.1...v1.7.2
[1.7.1]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.6.1...v1.7.0
[1.6.1]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.6.0...v1.6.1
[1.6.0]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.3.4...v1.4.0
[1.3.4]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.3.3...v1.3.4
[1.3.3]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.3.2...v1.3.3
[1.3.2]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.3.1...v1.3.2
[1.3.1]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.2.2...v1.3.0
[1.2.2]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.2.1...v1.2.2
[1.2.1]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.1.3...v1.2.0
[1.1.3]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.1.2...v1.1.3
[1.1.2]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v0.1.2...v1.0.0
[0.1.2]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/AlexisRoe/e-ink-sudoku/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/AlexisRoe/e-ink-sudoku/releases/tag/v0.1.0
