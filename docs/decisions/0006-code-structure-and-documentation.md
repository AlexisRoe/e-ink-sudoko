# 0006: Code structure, logic in hooks and JSDoc on every type

- Status: accepted
- Date: 2026-12-04

## Context

After v1.0.0 the code was organised by domain, but each domain folder was flat: `src/game/` alone held 20+
views, components, hooks, services, stores, schemas and types side by side. Several screens also held logic.
`GameView` wrote abandon and auto-solve results to the store and computed new best times, `HomeView` computed
streaks and the new-game confirmation flow, `HistoryView` computed statistics, `SettingsView` ran export and
import, and `RefreshScreen` ran timers. Many types documented the type but not its properties (`GameRecord.status`,
`CellSnapshot.value`, the variants of `Route` and `ImportResult`, most component callbacks).

This code is reviewed by humans and written partly by coding agents. Both have to see, without reading
implementations, **where** something belongs, **what** a value means and **whether** a change keeps its
contract. Conventions that only live in a document drift. This ADR fixes the conventions and makes a test
enforce them.

## Decision

1. **Domain first, then kind.** `src/<domain>/` holds the domain's screens (`*.view.tsx`, with CSS and test)
   at its root and everything else in kind folders, created only when they have files:
   `components/<name>/`, `hooks/`, `services/`, `store/` (zustand stores and their React contexts),
   `schema/`, `types/`, `constants/`, `utils/`, `errors/`, `fixtures/`, `clients/`, `workers/`, `config/`.
   `shared/` uses the same kind folders (`hooks/`, `store/`, `types/`, `utils/`, `constants/`) and never imports
   a domain.
2. **Tests sit next to the code they test** (`foo.ts` ↔ `foo.test.ts`). Integration tests across modules sit at
   the domain root, or next to the store they cover.
3. **Views and components only render.** They never import services, stores, contexts, schemas, clients or
   workers. Everything they show and every action they trigger comes from a hook (`use-game-screen`,
   `use-home`, `use-history`, `use-data-transfer`, `use-preferences`, `use-refresh-flash`, `use-navigate`).
   UI-only state, such as which menu page is open, may stay in the component. `app/app.component.tsx` is the
   composition root and wires the stores into context.
4. **Rules stay pure.** Hooks orchestrate: they read stores, call services and save the results. The rules
   themselves (game rules, solver, stats, import validation) stay in framework-free `*.service.ts` functions, so
   they remain fast to unit-test and usable in the worker.
5. **Every type is documented.** Every `interface` and `type` (exported or not), every property and method
   signature, and every field of every union variant carries a JSDoc comment. The comment states what the value
   means and its contract (unit, range, what `null` means), never its TypeScript type
   ([documentation.md](../agents/documentation.md)). Inline object types become named, documented types.
6. **Enforced by a test.** `src/test/code-conventions.test.ts` parses `src/` with the oxc parser already shipped
   with Vite (`rolldown/utils`, now a pinned dev dependency) and fails on a misplaced file, a test without a
   source file next to it, a view or component importing logic, or a type, property or variant field without
   JSDoc. Each failure names the file and line.

## Why it matters

- **Reviewability.** A reviewer, human or agent, can judge a type or hook from its documentation alone. They
  can also find where a change belongs from the folder names, without reading implementations.
- **Testability.** Logic in hooks is tested with `renderHook` against real stores. Pure services are tested
  without React. Views reduce to markup, which the view tests cover by role and text.
- **E-ink constraints.** Views that only render are easier to keep free of timers, effects and unplanned
  redraws. The one deliberate redraw, the refresh flash, now lives in a single, tested hook.
- **No drift.** The convention test runs in `npm run check` and CI, so the rules cannot erode quietly.

## Consequences

- Paths are longer (`@/game/services/game.service`), and moving a file means updating its imports and any
  `vi.mock("…")` specifiers.
- New code must pick its kind folder and document its types up front, or `npm run check` fails.
- Earlier ADRs keep the paths that were current when they were written.
- No runtime behaviour changes. All existing view tests pass unchanged.
