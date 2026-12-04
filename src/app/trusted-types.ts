/** The subset of the Trusted Types API this app uses (not yet in TypeScript's DOM types). */
interface TrustedTypesFactory {
  /** Registers a named policy; the browser routes script URL sinks through its rules. */
  createPolicy: (name: string, rules: TrustedScriptUrlRules) => unknown;
}

/** Rules of the app's Trusted Types policy: only script URLs are ever created. */
interface TrustedScriptUrlRules {
  /** Returns the URL unchanged when it may be loaded; throws to refuse it. */
  createScriptURL: (input: string) => string;
}

/** Same-origin script URLs the app may load: the service worker and built JS chunks (workers). */
const ALLOWED_SCRIPT_PATH = /^\/(?:sw\.js|assets\/[\w.-]+\.js)$/;

/**
 * Whether a script URL may be loaded: only same-origin, and only the service worker or a built JS
 * file under `/assets/` (e.g. the generator worker). Everything else is refused.
 */
export function isAllowedScriptUrl(input: string, origin: string = location.origin): boolean {
  let url: URL;

  try {
    url = new URL(input, origin);
  } catch {
    return false;
  }
  return url.origin === origin && url.search === "" && ALLOWED_SCRIPT_PATH.test(url.pathname);
}

/**
 * Installs the `default` Trusted Types policy that the production CSP
 * (`require-trusted-types-for 'script'`) consults for script URLs, e.g. when registering the service
 * worker or starting the generator worker. It throws for anything not allowed. Does nothing in
 * browsers without Trusted Types. Must run before any such URL is used.
 *
 * @see https://developer.mozilla.org/docs/Web/API/Trusted_Types_API
 */
export function installTrustedTypesPolicy(): void {
  const factory = (globalThis as { trustedTypes?: TrustedTypesFactory }).trustedTypes;
  if (!factory) return;

  factory.createPolicy("default", {
    createScriptURL: (input) => {
      if (isAllowedScriptUrl(input)) return input;
      throw new TypeError("Script URL not allowed.");
    },
  });
}
