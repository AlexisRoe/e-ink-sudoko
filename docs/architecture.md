# Architecture

Sudoku is a client-only, offline-first PWA (React 19, TypeScript, Vite). There is no server: all data stays in
the browser's IndexedDB. See [concept.md](concept.md) for what the app does and the decisions in
[decisions/](decisions/) for why it is built this way.

## Layers

```
view / component  ->  hook (use-*.hook.ts)  ->  service (pure rules)  ->  store (zustand) -> IndexedDB
```

- **Views and components** only render: they take UI from `src/ui/index.ts` (e-ink-ui-lib plus candidates)
  and everything they show or do from hooks. They never import services, stores or schemas.
- **Hooks** connect React to the stores (through context) and hold all orchestration: one hook per screen
  (`use-game-screen`, `use-home`, `use-history`, `use-data-transfer`, `use-preferences`) plus the game's input
  model (`game/hooks/use-game.hook.ts`).
- **Services** are pure and framework-free: puzzle engine (`sudoku/services/`), game rules
  (`game/services/game.service.ts`), stats, daily, import/export validation.
- **Stores** (zustand) hold state; `persist` writes it to IndexedDB through the storages in
  `shared/utils/persist-storage.utils.ts` and validates it on load ([ADR 0003](decisions/0003-state-and-storage.md)).

## Folder layout

Each domain keeps its screens (`*.view.tsx` with CSS and test) at its root and everything else in kind folders:
`components/<name>/`, `hooks/`, `services/`, `store/`, `schema/`, `types/`, `constants/`, `utils/`, `errors/`,
`fixtures/`, `clients/`, `workers/`, `config/`. Tests sit next to the file they test. Every type, property and
union variant has a JSDoc comment. `src/test/code-conventions.test.ts` enforces all of this
([ADR 0006](decisions/0006-code-structure-and-documentation.md)).

## Domains (`src/`)

| Folder          | What it holds                                                                    |
| --------------- | -------------------------------------------------------------------------------- |
| `app/`          | Entry (`main.tsx`), app shell and screen switch, services wiring, SW, Trusted Types |
| `sudoku/`       | Engine: techniques, solver, rater, seeded generator, worker, puzzle stock         |
| `game/`         | Game record, rules, store, game screen and its input model                        |
| `daily/`        | Daily seed, status and level                                                      |
| `stats/`        | Streaks, per-level completion rate and times, games per day                       |
| `home/`         | Home screen                                                                       |
| `history/`      | History screen                                                                    |
| `settings/`     | Settings store and screen, export/import                                          |
| `how-to-play/`  | Static guide                                                                      |
| `ui/`           | Only import point for UI; `candidates/` holds the board, number pad and screen frame |
| `shared/`       | Navigation and save-status stores, storage, validation and date helpers (never imports a domain) |

## Key flows

- **Start**: `main.tsx` installs the Trusted Types policy, creates the stores, awaits their rehydration
  (validated), renders, then registers the service worker. The puzzle stock refills in the generator worker.
- **Move**: a tap goes through `game/hooks/use-game.hook.ts` to a pure `game/services/game.service.ts` function; `updateGame` stores the
  result and `persist` writes that one game row (autosave), including play time counted so far.
- **New game**: a puzzle comes from the stock (instant) or the worker; any unfinished regular game is abandoned
  after confirmation; the stock refills in the background.
- **Update**: a new service worker installs in the background and waits; it serves the next launch
  ([ADR 0002](decisions/0002-pwa-update-strategy.md)).

## Deployment

Static files only: Cloudflare Workers serves `dist` on https://sudoku.mnrv.cc, and on the legacy
https://sudoko.mnrv.cc for already installed games, with the security headers from `public/_headers`;
Workers Builds deploys every push to `main` ([ADR 0004](decisions/0004-deploy-via-cloudflare-workers.md)).

## Threat model (summary)

| Asset / input                    | Risk                                   | Mitigation                                                                     |
| -------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------ |
| Persisted data (IndexedDB)       | Tampering, corruption, old schema      | Strict allowlist validation on load; invalid records skipped; migrations       |
| Import file                      | Malformed, oversized, hostile JSON     | Size cap, strict schema (exact keys, `__proto__` rejected), all-or-nothing     |
| Worker messages                  | Unexpected or forged messages          | Both directions validated; invalid answers never used                          |
| Scripts                          | Injection, third-party code            | Strict CSP, Trusted Types, no `innerHTML`/`eval`, no external resources        |
| Supply chain                     | Malicious or vulnerable dependency     | Exact pins, lockfile installs, `npm audit` (glob override for workbox-build)   |
