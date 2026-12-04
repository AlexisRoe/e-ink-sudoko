<!-- myskill:begin security-checklist content=5195568de7dc template=5195568de7dc -->
# Security checklist

Read before designing a feature or changing input handling, authentication, data access, dependencies, CI or
containers. Record the threat model and anything relevant from this list in the PR under "Security and risks".

## Architecture and code

- **Threat model**: which data and inputs the feature handles, who can reach it, what an attacker would try
  (tampering, data exposure, privilege escalation, denial of service), and how each risk is handled.
- **Least privilege**: users, services, tokens, processes and CI jobs get only the access they need. Deny by
  default.
- **Untrusted input**: user input, files, environment, network responses, persisted data and LLM output.
  Validate at the boundary (type, format, length, range) against an allowlist; reject instead of silently
  repairing.
- **Injection**: parameterized queries; no string-built SQL, shell commands, HTML or file paths. No `eval`,
  `new Function`, `dangerouslySetInnerHTML`, `pickle` / `yaml.load` on untrusted data, or `shell=True`. Encode
  output for its context (HTML, attribute, URL, SQL, shell).
- **Paths and URLs**: resolve and check paths stay inside their base directory; allowlist outbound hosts (SSRF).
- **Authentication and authorization**: checked on the server for every request; every data access is scoped
  to its owner (no "find by id" without the user or tenant).
- **Errors**: fail closed. Users never see stack traces, paths, queries or versions; log details server-side.
- **Secrets**: never in code, commits, logs, error messages or URLs. Load them from the environment or a secret
  store and redact them wherever they could be printed.
- **Secure defaults**: strict CSP and security headers, HTTPS only, secure and `HttpOnly` cookies, no CORS
  wildcard.
- **Data minimization**: collect, store and log only what the feature needs; define retention.

## Tooling and supply chain

- Pin exact dependency versions, commit the lockfile, install from it (`npm ci`, `uv sync --locked`,
  `cargo build --locked`).
- Prefer no new dependency. Justify each one (maintenance, adoption, license, known advisories) in the PR or an ADR.
- Run the dependency audit (`npm audit`, `pip-audit`, `cargo deny`) as part of the checks.
- GitHub Actions: pin actions to commit SHAs, least-privilege `permissions:`, `persist-credentials: false`, pass
  untrusted event data only through environment variables, never run fork code with secrets
  (`pull_request_target`).
- Containers and dev servers: non-root, bind to localhost by default, no secrets baked into images.
- `.env*` files are git-ignored; commit a `.env.template` instead.

## Tests for security behaviour

- Rejected injection payloads (SQL, shell, HTML/script, path traversal) wherever input reaches such a sink.
- Denied access: other users' data, missing or expired credentials, insufficient roles.
- Oversized, malformed and wrongly typed input is rejected with the expected error.
<!-- myskill:end security-checklist -->
