# Security policy

Sudoku is an offline-first PWA. It has no server, no accounts and no network requests for any
feature: all data (games, settings, puzzle stock) stays in the browser's IndexedDB on the player's device.

## Supported versions

Only the latest release gets security fixes. Fixes are released as a new version; there are no backports.

| Version        | Supported |
| -------------- | --------- |
| latest `1.x`   | yes       |
| older releases | no        |

An installed app picks up a fixed version on its next launch after it was published (see
[ADR 0002](docs/decisions/0002-pwa-update-strategy.md)).

## Reporting a vulnerability

**Please do not open a public issue, discussion or pull request for a security problem.**

Report it privately through GitHub:
[Security → Report a vulnerability](https://github.com/AlexisRoe/e-ink-sudoku/security/advisories/new).

Please include:

- the affected version (shown under Settings → About) and browser/device;
- what an attacker can achieve, and what they need (e.g. "the victim imports a crafted backup file");
- steps or a minimal proof of concept to reproduce it;
- a suggested fix, if you have one.

This is a small project maintained in spare time, so responses are best effort. The aim is to acknowledge a
report within a week, agree on the impact with you, and publish a fix and a GitHub security advisory before any
details are made public. Reporters are credited in the advisory unless they prefer otherwise.

## Scope

In scope: the code in this repository and the app as built from it, in particular:

- **Backup import**: a crafted file that crashes the app, corrupts or exfiltrates data, executes script, or gets
  past validation (imports are capped at 10 MB and validated completely before anything is written);
- **Persisted data**: tampered IndexedDB contents that are not rejected on load;
- **Script execution**: anything that bypasses the Content Security Policy or the Trusted Types policy;
- **Service worker and offline cache**: serving stale, foreign or attacker-controlled content, or forcing a
  reload during a game;
- **Puzzle generator worker**: forged messages that are accepted;
- **Supply chain**: a vulnerable or malicious dependency, or weaknesses in the CI workflow.

Out of scope:

- attacks that need full control of the device, the browser profile or its developer tools (whoever controls
  them can already edit the local data);
- the hosting of a deployment (TLS, HTTP headers) that is not configured by this repository;
- vulnerabilities in browsers or in third-party packages without an impact on this app (please report those
  upstream; tell us if a fix needs an update here);
- denial of service by filling the device's own storage.

## How the app is secured

- **No network surface**: after the first visit everything is served from the service worker's precache; the
  app loads no external fonts, scripts or assets and sends no data anywhere.
- **Strict Content Security Policy** in production builds: `default-src 'self'`, no inline scripts,
  `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`, and
  `require-trusted-types-for 'script'` with a default Trusted Types policy that only admits the app's own
  service worker and built worker scripts.
- **Security headers** on the deployment (https://sudoku.mnrv.cc and the legacy https://sudoko.mnrv.cc,
  `public/_headers`): the same CSP as a header plus `frame-ancestors 'none'`, HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`,
  `Cross-Origin-Opener-Policy` and a restrictive `Permissions-Policy`.
- **No HTML or code injection sinks**: React renders all text escaped; `dangerouslySetInnerHTML` and `eval`
  are lint errors, and in production Trusted Types makes the browser refuse any HTML or script string passed to
  a DOM sink such as `innerHTML`.
- **All persisted and imported data is untrusted**: it is validated against strict allowlists (exact keys,
  formats, ranges) on load and on import; invalid records are rejected, never repaired. An invalid backup is
  rejected as a whole and leaves existing data untouched.
- **Worker messages** are validated in both directions.
- **Supply chain**: exact-pinned dependencies installed from the lockfile, `npm audit` and registry signature
  verification in the checks, a 7-day release-age cooldown for npm installs (`min-release-age` in `.npmrc`)
  and for Dependabot updates (except for the maintainer's own `e-ink-ui-lib`), GitHub Actions pinned to commit SHAs,
  and a secret scan (gitleaks) before every commit.

## Automated checks

GitHub Actions run with read-only permissions by default and never keep the checkout credentials. Each concern
has its own workflow and status check ([ADR 0005](docs/decisions/0005-ci-and-supply-chain-pipelines.md)):

| Workflow  | What it checks                                                                                                                                          | When                                       |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Security  | Dependency review of new dependencies (fails on high severity), `npm audit` and npm signature verification, gitleaks over the full history, zizmor audit of the workflows | Pull requests, pushes to `main`, weekly, manually |
| CodeQL    | Static analysis of the JavaScript/TypeScript code                                                                                                       | Pull requests, pushes to `main`, weekly    |
| PR checks | Required PR description sections, Conventional Commits, gitleaks over the PR's commits                                                                  | Pull requests                              |
| Lint      | Biome and the TypeScript type check                                                                                                                     | Pull requests, pushes to `main`            |
| Test      | Vitest with coverage thresholds                                                                                                                         | Pull requests, pushes to `main`            |
| Build     | Production build                                                                                                                                        | Pull requests, pushes to `main`            |
| E2E       | Playwright: offline play and the update on next launch                                                                                                  | Pull requests, pushes to `main`            |

GitHub secret scanning with push protection is enabled as well. `.github/CODEOWNERS` assigns every file to the
maintainer.

The threat model is summarised in [docs/architecture.md](docs/architecture.md#threat-model-summary); how
security is handled in day-to-day work is described in
[docs/agents/security-checklist.md](docs/agents/security-checklist.md).
