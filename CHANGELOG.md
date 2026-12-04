# Changelog

All notable changes to this project are documented in this file. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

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

[Unreleased]: https://github.com/AlexisRoe/e-ink-sudoko/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/AlexisRoe/e-ink-sudoko/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/AlexisRoe/e-ink-sudoko/releases/tag/v0.1.0
