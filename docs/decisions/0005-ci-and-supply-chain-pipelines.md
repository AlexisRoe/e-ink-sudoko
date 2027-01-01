# 0005: Separate CI and security pipelines, supply-chain hardening

- Status: accepted
- Date: 2026-12-04

## Context

Before this decision, one `CI` workflow ran lint, typecheck, tests, build and e2e as a single job. A failure only
showed "CI" as red, so you couldn't tell which concern broke. Nothing checked `main` again when an advisory was
published without a code change. The workflow files were never audited. Gitleaks only scanned the commits of each
PR, and dependency updates were manual. The `main` ruleset lists no required status checks, so a red check didn't
block a merge, even though every merge is deployed (ADR 0004). The sibling project e-ink-backgammon already solved
this (its ADRs 0002 and 0012); this decision aligns both apps.

## Decision

Each concern gets its own workflow, so every check is a separate status that can be required on its own:

| Workflow                   | Jobs                                                                                                                                                                         | Runs on                                       |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `lint.yml` (Lint)          | Biome, TypeScript                                                                                                                                                            | PRs, pushes to `main`                         |
| `test.yml` (Test)          | Vitest with coverage thresholds                                                                                                                                              | PRs, pushes to `main`                         |
| `build.yml` (Build)        | Production build, then Playwright against that build (offline play, layout, keyboard, update on next launch)                                                                 | PRs, pushes to `main`                         |
| `security.yml` (Security)  | Dependency review (PRs only, fails on high), `npm audit` + `npm audit signatures`, gitleaks scan of the full history, zizmor audit of the workflows                           | PRs, pushes to `main`, weekly, manual         |
| `codeql.yml` (CodeQL)      | Static analysis of JavaScript/TypeScript                                                                                                                                     | PRs, pushes to `main`, weekly                 |
| `pr-checks.yml` (PR checks) | PR description sections, Conventional Commits, gitleaks over the PR's commits                                                                                               | PRs                                           |

- Actions are pinned to commit SHAs. Workflows default to `permissions: contents: read` and checkouts use
  `persist-credentials: false`. A job gets write scopes only when its action needs them (CodeQL
  `security-events`, dependency review `pull-requests`). Superseded runs of the same ref are cancelled.
- Playwright runs as a second job of `build.yml` (amended 2026-12-04). It downloads the build job's `dist/`
  artifact instead of building again (`E2E_PREBUILT=1`), restores Chromium from a cache keyed on the
  Playwright version, and uploads traces and the HTML report when it fails. The job keeps its name, so the
  required check `Playwright` is unchanged.
- Every job that runs npm scripts sets up through one composite action, `.github/actions/setup` (amended
  2026-12-05), referenced with the self-repository syntax `$/.github/actions/setup` so it always runs from the
  commit under test. It installs Node.js from `.nvmrc` and restores `node_modules` from a cache keyed on OS,
  architecture, Node version and the hash of `package-lock.json`; only on a cache miss does it run `npm ci`.
  The cache is written by the job that missed and is scoped by GitHub to its branch (main's cache is readable
  by PRs, a PR's cache never by main). The `npm audit and signatures` job verifies the installed packages, so it
  passes `cache-node-modules: "false"` and always installs fresh from the lockfile. The jobs stay separate, so
  the required checks are unchanged.
- zizmor is pinned to an exact version and fails the job on any finding. An intended exception is suppressed
  inline, with a reason.
- Dependabot proposes npm and GitHub Actions updates weekly, grouped by minor and patch. It waits 7 days after a
  release (`cooldown`), so a compromised version is usually withdrawn before it reaches a PR. Packages that must
  stay on the same version have their own group for every update type, so they arrive in one PR: `vitest` with
  `@vitest/*`, and `react` with `react-dom` and their types (amended 2026-12-05).
- `.github/CODEOWNERS` assigns every file to the maintainer.
- `.npmrc` sets `save-exact`, `engine-strict`, `audit`, `package-lock`. Unlike e-ink-backgammon, it does **not**
  set `ignore-scripts=true`, because that would also skip this project's own `prepare` script, which installs the
  husky commit hooks. Installs use `npm ci` from the lockfile in CI and in Cloudflare Workers Builds.
- `.npmrc` also sets **`min-release-age=7`** (supported by npm 11.13, bundled with the Node version in
  `.nvmrc`). When npm resolves versions (`npm install`, `npm update`), it only picks releases published at least
  7 days ago, the same cooldown Dependabot uses. Most malicious releases are detected and unpublished within days, so a fresh
  compromise doesn't land through a manual install either. `npm ci` installs the exact versions in the lockfile
  regardless of their age, so a reviewed Dependabot PR still installs. A newer version that is urgently needed
  (e.g. a security fix) can be installed on purpose with `npm install <pkg>@<version> --min-release-age=0`; say
  why in the PR.
- **`e-ink-ui-lib` is permanently exempt** from both cooldowns (`min-release-age-exclude` in `.npmrc`, `exclude` in
  `.github/dependabot.yml`), decided by the maintainer on 2027-01-01. The cooldown protects against compromised
  third-party releases; this library has the same maintainer as the app and is published by its own release workflow
  with provenance. Only the library itself is exempt, its dependencies still wait 7 days. The accepted risk: a
  compromised release of the library would not be held back, only caught by review, `npm audit` and the tests.
- `npm audit signatures` re-fetches the manifests of the locked versions and would apply the cooldown to them,
  failing for any locked package younger than 7 days. `npm run security` therefore runs it with
  `--min-release-age=0`: it verifies versions that are already locked and reviewed, it doesn't pick new ones.
- New dev dependency **`@vitest/coverage-v8`**, pinned exactly to Vitest's version. It is Vitest's official
  coverage provider from the same maintainers and repository, and it is MIT-licensed. It is only used to measure
  test coverage and never ships to users. `npm run check` and the Test workflow fail when coverage drops below
  80% lines, statements and functions or 70% branches.
- The individual jobs are required status checks in the `main` ruleset. Dependency review runs only on pull
  requests, so it stays informational.

## Consequences

- Six workflows install dependencies separately, which costs a few CI minutes; the npm cache keeps that short.
  A failing check names its concern directly.
- The weekly Security and CodeQL runs report new advisories and leaked secrets on `main` without waiting for a
  pull request.
- A renamed job must also be renamed in the ruleset's required checks, otherwise PRs wait forever for it.
- GitHub secret scanning with push protection stays on as an extra layer behind gitleaks.
