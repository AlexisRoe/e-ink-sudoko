# 0004: Deploy via Cloudflare Workers (static assets)

- Status: accepted
- Date: 2026-12-04 (amended 2026-12-27: second domain, see below)

## Context

The app is a set of static files. It needs a host that serves them over HTTPS on one stable origin (IndexedDB
and the service worker are bound to the origin, so moving it would lose players' data) and that sends security
headers a meta tag cannot set (`frame-ancestors`, HSTS). The same setup as the sibling project
e-ink-backgammon keeps both apps operated the same way.

## Decision

- Cloudflare Workers serves `dist` as static assets (`wrangler.jsonc`, no Worker script, SPA fallback to
  `index.html`) on the custom domain **https://sudoko.mnrv.cc**. The `workers.dev` and preview URLs are
  disabled, so the app has exactly one origin.
- Cloudflare Workers Builds (Cloudflare's Git integration) builds and deploys every push to `main`: build
  command `npm ci && npm run build`, deploy command `npx wrangler deploy`, Node version from `.nvmrc`.
- No Cloudflare credentials in GitHub; GitHub Actions never deploy.
- `public/_headers` sends the build's Content Security Policy (`src/app/deployment.config.ts`, shared with the
  meta tag) plus `frame-ancestors 'none'`, HSTS, `X-Content-Type-Options`, `Referrer-Policy: no-referrer`,
  `Cross-Origin-Opener-Policy` and a restrictive `Permissions-Policy`. `sw.js` and `index.html` get
  `Cache-Control: no-cache`, so a new release is found on the next launch (ADR 0002).
- `src/app/deployment.config.test.ts` keeps the headers, the CSP and the routing in sync.

## Consequences

- The PR checks are the quality gate: whatever reaches `main` is deployed.
- Changing the domain would orphan installed apps and their local data; it needs a migration plan first.
- The Workers Builds connection is configured once in the Cloudflare dashboard, outside this repository.

## Amendment 2026-12-27: sudoku.mnrv.cc

The first domain, sudoko.mnrv.cc, was a typo. The app now lives on **https://sudoku.mnrv.cc**, and the GitHub
repository is renamed to `e-ink-sudoku`.

- https://sudoko.mnrv.cc stays as a second custom domain of the same Worker, with the same build and headers. It does
  not redirect: IndexedDB and the installed app are bound to the origin, so a redirect would cut players off from
  their saved games. This replaces "the app has exactly one origin" above.
- The two origins do not share data. Players who want to move export a backup and import it on the new domain.
- `wrangler.jsonc` lists both domains, so the repository describes the whole routing and a deploy keeps both.
- The Worker keeps the name `e-ink-sudoko`: it must match the Worker that Workers Builds is connected to, and nobody
  but the operator sees it.
