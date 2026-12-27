/** Domain the production app is served on (Cloudflare custom domain, see `wrangler.jsonc`). */
export const PRODUCTION_DOMAIN = "sudoku.mnrv.cc";

/**
 * The first, misspelled domain. It keeps serving the same app, without a redirect: browsers bind
 * saved games and the installed app to the domain, so players who installed it there would lose both.
 */
export const LEGACY_DOMAIN = "sudoko.mnrv.cc";

/**
 * Content Security Policy of the production build. Everything is same-origin: the app makes no
 * network requests, loads no external fonts or assets, and every script URL handed to a DOM sink
 * must pass the Trusted Types policy in `src/app/trusted-types.ts`.
 * The build puts it into `index.html` as a meta tag (dev excluded: the dev server injects inline
 * scripts for hot reloading); Cloudflare sends it as a header too (`public/_headers`), where it
 * additionally gets `frame-ancestors 'none'`, which a meta tag cannot carry. Keep both in sync.
 */
export const CONTENT_SECURITY_POLICY_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "require-trusted-types-for 'script'",
  "trusted-types default",
] as const;
