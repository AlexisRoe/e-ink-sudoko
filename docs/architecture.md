# Architecture

Sudoblo is a client-only, offline-first PWA (React 19, TypeScript, Vite). There is no server: all data stays in
the browser's IndexedDB. See [concept.md](concept.md) for what the app does and the decisions in
[decisions/](decisions/) for why it is built this way.

## Layers

```
view / component  ->  hook (use-*.hook.ts)  ->  service (pure rules)  ->  store (zustand) -> IndexedDB
```

- **Views and components** render state from `src/ui/index.ts` (e-ink-ui-lib plus candidates) and call hooks.
- **Hooks** connect React to the stores (through context) and implement interaction (e.g. `use-game.hook.ts`
  is the input model of the game screen).
- **Services** are pure and framework-free: puzzle engine (`sudoku/`), game rules (`game/game.service.ts`),
  stats, daily, import/export validation.
- **Stores** (zustand) hold state; `persist` writes it to IndexedDB through the storages in `shared/storage/`
  and validates it on load ([ADR 0003](decisions/0003-state-and-storage.md)).

## Domains (`src/`)

| Folder          | What it holds                                                                    |
| --------------- | -------------------------------------------------------------------------------- |
| `app/`          | Entry (`main.tsx`), app shell and screen switch, services wiring, SW, Trusted Types |
| `sudoku/`       | Engine: techniques, solver, rater, seeded generator, worker, puzzle stock         |
| `game/`         | Game record, rules, store, game screen and its input model                        |
| `daily/`        | Daily seed, status and level                                                      |
| `stats/`        | Streaks, per-level best and average times, games per day                          |
| `home/`         | Home screen                                                                       |
| `history/`      | History screen                                                                    |
| `settings/`     | Settings store and screen, export/import                                          |
| `how-to-play/`  | Static guide                                                                      |
| `ui/`           | Only import point for UI; `candidates/` holds the board and number pad            |
| `shared/`       | Storage, navigation, validation and date helpers (never imports a domain)         |

## Key flows

- **Start**: `main.tsx` installs the Trusted Types policy, creates the stores, awaits their rehydration
  (validated), renders, then registers the service worker. The puzzle stock refills in the generator worker.
- **Move**: a tap goes through `use-game.hook.ts` to a pure `game.service.ts` function; `updateGame` stores the
  result and `persist` writes that one game row (autosave), including play time counted so far.
- **New game**: a puzzle comes from the stock (instant) or the worker; any unfinished regular game is abandoned
  after confirmation; the stock refills in the background.
- **Update**: a new service worker installs in the background and waits; it serves the next launch
  ([ADR 0002](decisions/0002-pwa-update-strategy.md)).

## Deployment

Static files only: Cloudflare Workers serves `dist` on https://sudoko.mnrv.cc with the security headers from
`public/_headers`; Workers Builds deploys every push to `main` ([ADR 0004](decisions/0004-deploy-via-cloudflare-workers.md)).

## Threat model (summary)

| Asset / input                    | Risk                                   | Mitigation                                                                     |
| -------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------ |
| Persisted data (IndexedDB)       | Tampering, corruption, old schema      | Strict allowlist validation on load; invalid records skipped; migrations       |
| Import file                      | Malformed, oversized, hostile JSON     | Size cap, strict schema (exact keys, `__proto__` rejected), all-or-nothing     |
| Worker messages                  | Unexpected or forged messages          | Both directions validated; invalid answers never used                          |
| Scripts                          | Injection, third-party code            | Strict CSP, Trusted Types, no `innerHTML`/`eval`, no external resources        |
| Supply chain                     | Malicious or vulnerable dependency     | Exact pins, lockfile installs, `npm audit` (glob override for workbox-build)   |
