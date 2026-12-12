# 0002: Offline-first PWA, updates on next launch

- Status: accepted
- Date: 2026-12-04

## Context

The app must work fully offline after the first visit and make no network requests for any feature. Updates
must install in the background but never reload the page during a game; they apply on the next launch.

## Decision

- [`vite-plugin-pwa`](https://vite-pwa-org.netlify.app/) (MIT, pinned) generates a Workbox service worker that
  precaches every build asset (JS, CSS, fonts, icons, HTML) and the manifest. No runtime caching, no external
  URLs.
- `registerType: "prompt"`, `skipWaiting: false`, `clientsClaim: false`, and the app registers the worker itself
  (`src/app/sw-registration.ts`). The app **never** posts `SKIP_WAITING`, so a new worker stays *waiting* until
  every window is closed; the next launch is served by the new version. Nothing ever calls `location.reload()`.
- The browser checks for a new worker only when a page is opened, and an installed app can stay open for days.
  The app therefore calls `registration.update()` every hour (`SERVICE_WORKER_UPDATE_INTERVAL_MS`) and when the
  connection comes back, skipping the check while offline. A found version still only waits for the next launch.
- Workbox is inlined into `sw.js` (`inlineWorkboxRuntime: true`). Cloudflare sends the CSP header on `/sw.js`
  too, and with Trusted Types required the worker's `importScripts()` of a separate Workbox file is blocked: the
  worker then installs without its precache and the app needs the network to start (issue #59). `vite preview`
  sends the headers of `public/_headers` as well, so the end-to-end tests run under the production headers.
- The production build sets a strict CSP (`default-src 'self'`, no inline scripts, `connect-src 'self'`) with
  `require-trusted-types-for 'script'`; a narrow `default` Trusted Types policy (`src/app/trusted-types.ts`)
  only admits `/sw.js` and built `/assets/*.js` files (the generator worker).

## Consequences

- On platforms that keep a standalone PWA alive in the background, "next launch" means after the app was
  really closed. That is the intended trade-off: never interrupt a game.
- Proven end-to-end in `e2e/offline-game.spec.ts` (full game offline, no external requests, CSP holds) and
  `e2e/update.spec.ts` (new version waits without reload, runs on the next launch).
