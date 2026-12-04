/**
 * Whether a value is a plain data object (e.g. from `JSON.parse` or IndexedDB), not null, an array,
 * a class instance or a function. The first check when validating untrusted input.
 */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/**
 * Whether an object has exactly the allowed keys: every required key present and nothing else.
 * Rejecting unknown keys (including `__proto__` or `constructor` smuggled in through JSON) keeps
 * tampered data out.
 *
 * @param optional - Keys that may be missing.
 */
export function hasExactKeys(
  value: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[] = [],
): boolean {
  const keys = Object.keys(value);
  if (!required.every((key) => Object.hasOwn(value, key))) return false;

  return keys.every((key) => required.includes(key) || optional.includes(key));
}

/** Whether a value is an integer within `[min, max]`. */
export function isIntegerInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

/** Whether a value is a Unix timestamp in milliseconds that is plausible for app data. */
export function isTimestamp(value: unknown): value is number {
  return isIntegerInRange(value, 0, MAX_TIMESTAMP_MS);
}

/** Upper bound for stored timestamps (year 2200), to reject absurd values. */
export const MAX_TIMESTAMP_MS = 7_258_118_400_000;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Whether a value is a lowercase UUID as produced by `crypto.randomUUID()`. */
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Whether a value is a real calendar date in `YYYY-MM-DD` form (e.g. rejects `2026-02-30`). */
export function isDateKey(value: unknown): value is string {
  if (typeof value !== "string") return false;

  const match = DATE_KEY_PATTERN.exec(value);
  if (!match) return false;

  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}
