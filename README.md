# Sudoblo (e-ink-sudoko)

An offline-first Sudoku PWA for low-latency e-ink screens in portrait mode, built with security by design.
Everything stays on the device; the app makes no network requests.

**Play it: https://sudoko.mnrv.cc**

- Three levels (Beginner, Medium, Expert) defined by the solving techniques a puzzle needs; every puzzle has
  exactly one solution.
- A Daily puzzle, the same on every device; streaks, history and per-level best times.
- Number-first and cell-first input, notes, unlimited undo, hints, optional error display.
- Pure black and white, no animations, large touch targets, autosave after every move.

## Getting started

Requires Node.js `>=24.17.0` (see `.nvmrc`).

```bash
npm ci            # install from the lockfile
npm run dev       # dev server (no service worker)
npm run check     # lint + typecheck + unit/UI/integration tests with coverage thresholds + build
npm run coverage  # tests with the coverage report (fails below the thresholds)
npm run security  # npm audit + registry signature verification
npm run e2e       # end-to-end tests against the production build (first: npx playwright install chromium)
npm run build && npm run preview   # try the installable, offline-capable build
```

To install it on a device, open https://sudoko.mnrv.cc (or the local preview) in the browser and use "Add to home screen" /
"Install app". After the first visit it works fully offline. Updates download in the background and apply the
next time the app is opened.

## Deployment

Every push to `main` is built and deployed to https://sudoko.mnrv.cc by Cloudflare Workers Builds
([ADR 0004](docs/decisions/0004-deploy-via-cloudflare-workers.md)). `wrangler.jsonc` serves `dist` as static
assets on the custom domain; `public/_headers` sets the security headers. No credentials live in GitHub.

## Documentation

- [Concept](docs/concept.md): what the app does and its acceptance criteria
- [Architecture](docs/architecture.md): layers, domains, flows, threat model
- [Decisions](docs/decisions/): engine, PWA updates, state and storage, deployment, CI and supply chain
- [Security policy](SECURITY.md): reporting vulnerabilities, automated checks
- [AGENTS.md](AGENTS.md): how work is done in this repository
