/**
 * Reads Cloudflare's `_headers` file (`public/_headers`), so the deployment tests and the local
 * preview server (`vite preview`, used by the end-to-end tests) apply exactly the headers production
 * sends. Without them the preview would hide header-only breakage, such as a Content Security
 * Policy that stops the service worker from working.
 *
 * @see https://developers.cloudflare.com/workers/static-assets/headers/
 */

/** One block of a `_headers` file: a URL path pattern and the headers sent for matching paths. */
export interface StaticHeaderRule {
  /** Path pattern as written in the file, e.g. `/*` or `/assets/*`; `*` matches any characters. */
  pattern: string;
  /** Header name (lowercase) to value. */
  headers: Map<string, string>;
}

/**
 * Parses the text of a `_headers` file into its rules, in file order. A line starting without
 * whitespace opens a rule for that path pattern; indented `Name: value` lines below it add headers.
 * Blank lines, `#` comments and indented lines without a rule or a colon are ignored.
 *
 * @example
 * parseStaticHeaders("/sw.js\n  Cache-Control: no-cache\n");
 * // [{ pattern: "/sw.js", headers: Map { "cache-control" => "no-cache" } }]
 */
export function parseStaticHeaders(text: string): StaticHeaderRule[] {
  const rules: StaticHeaderRule[] = [];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      rules.push({ pattern: trimmed, headers: new Map() });
      continue;
    }
    const separator = trimmed.indexOf(":");
    const rule = rules.at(-1);
    if (!rule || separator <= 0) continue;
    rule.headers.set(
      trimmed.slice(0, separator).trim().toLowerCase(),
      trimmed.slice(separator + 1).trim(),
    );
  }
  return rules;
}

function matchesPattern(pattern: string, path: string): boolean {
  const [first = "", ...rest] = pattern.split("*");
  if (rest.length === 0) return path === first;
  if (!path.startsWith(first)) return false;
  let position = first.length;
  for (const [index, part] of rest.entries()) {
    const isLast = index === rest.length - 1;
    if (isLast) return path.length - part.length >= position && path.endsWith(part);
    const found = path.indexOf(part, position);
    if (found < 0) return false;
    position = found + part.length;
  }
  return true;
}

/**
 * Returns the headers Cloudflare sends for a URL path (without query string): those of every
 * matching rule. Like Cloudflare, a header set by several matching rules gets their values joined
 * with `", "`. Returns an empty map when no rule matches.
 *
 * @example
 * headersForPath(parseStaticHeaders(file), "/sw.js").get("cache-control"); // "no-cache"
 */
export function headersForPath(
  rules: readonly StaticHeaderRule[],
  path: string,
): Map<string, string> {
  const result = new Map<string, string>();
  for (const rule of rules) {
    if (!matchesPattern(rule.pattern, path)) continue;
    for (const [name, value] of rule.headers) {
      const existing = result.get(name);
      result.set(name, existing === undefined ? value : `${existing}, ${value}`);
    }
  }
  return result;
}
