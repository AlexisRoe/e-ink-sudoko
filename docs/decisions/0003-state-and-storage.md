# 0003: zustand stores persisted to IndexedDB

- Status: accepted
- Date: 2026-12-04

## Context

All data stays on the device in IndexedDB (not localStorage), is autosaved after every move, is untrusted when
loaded, and schema changes need a migration and a bumped `SCHEMA_VERSION`. The project owner asked for
[zustand](https://github.com/pmndrs/zustand) for state management and persistence.

## Decision

- **zustand 5** (MIT, ~1 kB, no runtime dependencies, widely used) holds the client state: games
  (`game/game.store.ts`), settings (`settings/settings.store.ts`), the puzzle stock
  (`sudoku/puzzle-stock.store.ts`), and non-persisted app state (navigation, save status). Store actions delegate
  to pure services (e.g. `game.service.ts`), which hold all game rules.
- Persistence uses zustand's `persist` middleware with custom IndexedDB storages
  (`shared/storage/persist-storage.utils.ts`):
  - `createKeyValueStorage` keeps small state (settings, stock) as one value;
  - `createRecordStorage` keeps each game in its own row and writes only the records that changed, so the
    autosave after a move costs one row, not the whole history.
- `persist` options: `version: SCHEMA_VERSION`, `migrate` for older data, and a `merge` that validates every
  record with the schema validators (`*.schema.ts`) and drops invalid ones, so corrupted data never crashes the
  app. Stores use `skipHydration` and the app awaits `rehydrate()` before the first render.
- Stores are created by factories and handed to React through context, so tests use real stores on
  `fake-indexeddb` instead of mocks.

## Dependencies avoided

- No router: five screens, no URLs worth sharing; a tiny zustand navigation store is enough.
- No IndexedDB wrapper (`idb`, `localforage`): the needed API surface is three helpers.
- No schema library (zod, valibot): the allowlist validators are small, strict and fully tested.

## Consequences

- Import is validated completely before anything is written; the games and settings stores are then replaced.
  They live in separate transactions, but nothing is written unless the whole file is valid.
- Invalid rows found on load are skipped and left in place (not deleted), so a future migration could still
  recover them.
