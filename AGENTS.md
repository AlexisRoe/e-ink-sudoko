<!-- myskill:begin base content=3350a4504119 template=3350a4504119 -->
# AGENTS.md

This file tells coding agents (Claude Code and others) how to work in this repository. It applies to every
task, whether it is a feature, a fix or a refactor.

## What this is

**e-ink-sudoku**: An offline first pwa sudoku game, intended to be played on low-latency e-ink display in portrait mode

## Commands

```bash
npm ci             # install from the lockfile
npm run dev        # vite dev server
npm run build      # tsc -b && vite build
npm run typecheck  # tsc -b (incremental, both projects)
npm run lint       # biome check
npm run lint:fix   # biome check --write (apply safe fixes and formatting)
npm run format     # biome format --write .
npm test           # vitest run
npm run test:watch # vitest in watch mode
npm run test:changed  # vitest run --changed (only tests affected by uncommitted changes)
npm run coverage   # vitest run --coverage (fails below the thresholds)
npm run e2e:install  # download the Playwright browser (once)
npm run e2e        # playwright end-to-end tests
npm run screenshots  # retake the README screenshots (docs/screenshots/)
npm run icons      # redraw the app icons in public/
npm run security   # npm audit + npm audit signatures
npm run check      # lint + typecheck + coverage + build
```

Run a single test: `npx vitest run path/to/file.test.ts`

Always use these commands directly rather than reimplementing what they do, and use `gh` for GitHub
operations (PRs, issues, checks).

## How every task is done

1. **Understand the task.** Write down its acceptance criteria: what must be true when it is done. Note the
   security considerations (see Security by design). These become the tests and the pull request description.
2. **Branch**, then write the tests that prove the acceptance criteria (they fail first), then implement.
3. **Prove it.** Run `npm run check`; it must pass. Done means tests demonstrate that the task works. Files that
   exist or code that compiles prove nothing.
4. **Commit, push, open a pull request** as described under Git and Pull requests.
<!-- myskill:end base -->

<!-- myskill:begin security content=bfb2dda67c82 template=bfb2dda67c82 -->
## Security by design (non-negotiable)

Security is part of every task from the first design decision, for the architecture, the code **and** the
tooling. **When designing a feature or touching input handling, auth, data access, dependencies, CI or
containers, read [docs/agents/security-checklist.md](docs/agents/security-checklist.md) first.**

- Note the threat model of each feature (data, who can reach it, what an attacker would try) in the PR.
- Least privilege and deny by default, for users, services, tokens, processes and CI jobs.
- All input is untrusted (user, files, env, network, persisted data, LLM output): validate at the boundary
  against an allowlist and reject invalid data.
- No injection: parameterized queries; no string-built SQL, shell, HTML or paths; no `eval`.
- Authorization on the server for every request; every data access scoped to its owner.
- Fail closed; errors never leak internals. Secrets never in code, commits, logs, errors or URLs.
- Pin exact dependency versions, install from the lockfile, justify every new dependency, run the audit.
- Security behaviour gets tests like any other behaviour.
<!-- myskill:end security -->

<!-- myskill:begin code-conventions-ts content=0ed2c6edbd8a template=0ed2c6edbd8a -->
## Code structure and naming

Code is organized **by domain** (the business concept it serves), then **by kind** inside each domain; every
file name says what is inside. Enforced by `src/test/code-conventions.test.ts`
([ADR 0006](docs/decisions/0006-code-structure-and-documentation.md)).

```
src/
  app/                          entry, app.component.tsx (composition root), config/*.config.ts, types/
  <domain>/                     e.g. game/, settings/
    game.view.tsx               route screen at the domain root (+ .view.css, .view.test.tsx)
    components/<name>/          <name>.component.tsx (+ .component.css, .component.test.tsx)
    hooks/                      use-<name>.hook.ts: all UI state, orchestration and data access
    services/                   <name>.service.ts: business rules, pure and framework-free
    store/                      <name>.store.ts (zustand) and <name>-store.context.ts
    types/ constants/ schema/ utils/ errors/ fixtures/ clients/ workers/   one kind per folder
    <name>.integration.test.ts  tests across modules
  shared/                       hooks/, store/, types/, utils/, constants/ (never imports a domain)
  ui/                           index.ts (only UI import point), candidates/<name>/
```

- Create a kind folder only when it has files. A test sits next to the file it tests (`foo.ts` <-> `foo.test.ts`).
- **Views and components only render.** They never import `*.service`, `*.store`, `*.context`, `*.schema`,
  `*.client` or `*.worker` modules; what they show and do comes from a hook. Pure UI state (an open menu page)
  may stay in the component. Business rules stay in pure services that hooks call.
- Filenames: lowercase kebab-case plus role suffix; hooks are `use-<something>.hook.ts`. Components and types
  PascalCase, functions camelCase, constants `SCREAMING_SNAKE_CASE`; `<Component>Props`, `Use<Hook>Return`.
- Types live in their domain's `types/*.types.ts` (only a component's own `Props` and a hook's own `Use<Hook>Return`
  stay in their file).
- No magic values: `<domain>/constants/`, `shared/constants/`, or `app/config/*.config.ts` for tunables.
- Dependencies point inward (view/component -> hook -> service -> store); domains use each other only through
  exported functions and types; `shared/` never imports from a domain.
- Direct imports, no `index.ts` barrels, `@/*` alias. Strict TypeScript: no `any`, `import type`, no enums
  (`as const` objects + unions). Biome lints and formats (2 spaces, double quotes, semicolons, 100 columns).
<!-- myskill:end code-conventions-ts -->

<!-- myskill:begin testing content=9f7d504d37e9 template=9f7d504d37e9 -->
## Testing: proof that the task is done

A task is done when tests prove the code does what the task asked. Name tests after the requirement they prove
(`rejects a transfer above the daily limit`), so the test list reads like the specification. Cover:

1. **The happy path**: the requested behaviour with realistic data.
2. **Every expected error case**, asserting the specific error (type, message or status), not just "it fails".
3. **Edge cases and hostile input**: empty and missing values, boundaries (0, 1, max, max + 1), wrong types,
   malformed formats (dates, JSON, encodings, unicode), oversized input, duplicates, and injection payloads
   (SQL, shell, HTML/script, path traversal) wherever input reaches such a sink.

Test on every level the change needs: **unit** for each function and method with logic, **UI** for what the
user sees and does (query by role and text), **integration** across real boundaries (database, HTTP, files;
real or in-memory implementations instead of mocking the code under test), **end-to-end** for user flows.

- Bugs first get a failing test that reproduces them.
- Mock only the system boundary (network, clock, randomness, third parties); tests are deterministic.
- Never weaken, skip or delete a test to make it pass; if a test looks wrong, say so.
<!-- myskill:end testing -->

<!-- myskill:begin testing-vitest content=bc9cf487031b template=bc9cf487031b -->
## Test tooling: Vitest

- Vitest + Testing Library + jsdom. Import from `vitest` explicitly.
- Tests are co-located: `foo.test.ts(x)` next to `foo.ts(x)`, 1:1 for every component, hook, service and util.
- Use `it.each` for tables of edge cases and invalid input.
- Query as a user would (`getByRole`, `getByText`); use `userEvent` for interaction.
- Integration tests that cross modules live in `<domain>/<name>.integration.test.ts`; end-to-end tests use
  Playwright in `e2e/`.
- When moving files, also update the string specifiers in `vi.mock("...")` calls; tooling won't.
<!-- myskill:end testing-vitest -->

<!-- myskill:begin documentation content=e41b7aadea10 template=e41b7aadea10 -->
## Documentation: intention, not implementation

Doc comments explain **what something is for and how to use it**, so a human or AI reviewer can judge whether
the code does what it should without reading it. Examples: [docs/agents/documentation.md](docs/agents/documentation.md).

- Every exported or public type, constant, function, method, hook, component and class states what it
  represents or does and why, when to use it, and its contract: results per situation, errors and when, side
  effects.
- **Every** type and interface (exported or not), **every** property and method signature, every component prop
  and every field of every union variant has its own JSDoc comment. Name inline object types instead of nesting them.
- **Never describe the inner structure** (steps, loops, helper calls) and **never restate the types**; document
  a parameter only when it means more than its type says (unit, format, range, default).
- Non-trivial functions include a usage example. Link `@see <url>` for external libraries.
- Inline comments only explain **why** something non-obvious is done, never what.
- Architectural and tooling decisions get an ADR in `docs/decisions/NNNN-title.md`; keep `README.md` current.
<!-- myskill:end documentation -->

<!-- myskill:begin css-bem content=f4e2980f88bf template=f4e2980f88bf -->
## CSS conventions

- **BEM** classes prefixed `eink-`: block `.eink-button`, element
  `.eink-button__icon`, modifier `.eink-button--filled`. Never use raw or generic class names.
- **Never hardcode** sizes, colors, borders or fonts: use design tokens (`var(--eink-size-*)`,
  `var(--eink-color-*)`, `var(--eink-border-*)`). Add a token instead of a one-off literal.
- One `<name>.component.css` per component, imported directly by its `<name>.component.tsx`.
- App-level CSS is for layout only (grid/flex, spacing, positioning).
- Merge conditional classes with the shared `cx` helper; never reimplement `.filter(Boolean).join(" ")`.
<!-- myskill:end css-bem -->

<!-- myskill:begin e-ink-ui content=f4582677f9e3 template=f4582677f9e3 -->
## E-ink UI constraints (non-negotiable for UI changes)

- **No animations or CSS transitions**: e-ink refresh causes visible ghosting and lag.
- High-contrast black and white only (`#000000` / `#FFFFFF`), sharp borders, no gradients or shadows.
- UI comes exclusively from `e-ink-ui-lib`, imported only through `src/ui/index.ts`. A component the lib
  lacks is first built in `src/ui/candidates/<name>/` following the lib's conventions, so it can move into
  the lib later.
- Lib fonts only, no external font or asset loading.
- Keep the feature surface small and distraction-free. Don't add features or polish beyond what's asked.
<!-- myskill:end e-ink-ui -->

<!-- myskill:begin local-first-pwa content=aa28403d153e template=aa28403d153e -->
## Local-first PWA

- All data stays on the device (IndexedDB); the app makes **no network requests** for core features.
- Treat persisted data as untrusted: validate on hydrate. Schema changes need a migration and a bumped
  `SCHEMA_VERSION`.
- IDs are `crypto.randomUUID()`; timestamps are `Date.now()` (Unix ms) as `createdAt` / `updatedAt`.
<!-- myskill:end local-first-pwa -->

<!-- myskill:begin git content=8e287ea0b05f template=8e287ea0b05f -->
## Git and pull requests

- **One task, one commit**, message per [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/):
  `<type>[(scope)][!]: <description>`, optional body (why) and footers. Types: `feat`, `fix`, `build`, `chore`,
  `ci`, `docs`, `perf`, `refactor`, `revert`, `style`, `test`. The description is imperative, lowercase, specific
  (`fix(auth): reject expired refresh tokens`, not `fix: bug`). Breaking changes: `!` and/or a
  `BREAKING CHANGE:` footer. Run `npm run check` before committing.
- Each task on its own branch (`feat/<short-name>`, `fix/<short-name>`); never commit to `main`.
- **After the first commit, push** (`git push -u origin <branch>`) **and open a pull request** against `main`
  with `gh pr create`; later commits for the task go to the same PR.
- **Before opening or updating a PR, read [docs/agents/pull-requests.md](docs/agents/pull-requests.md)**: the
  description must quote the task and list what was implemented, the proof per requirement and how it was verified.
- **Every merged change is released**: after the merge, update `CHANGELOG.md` and the release notes, then `git tag`
  the version and publish it with `gh release create`, as described in
  [docs/agents/releases.md](docs/agents/releases.md).
- Git hooks and the PR checks enforce this; never bypass them with `--no-verify`.
- Never force-push, rebase or amend pushed commits unless asked; never edit files under `.git/`.
<!-- myskill:end git -->
