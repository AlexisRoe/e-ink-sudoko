import type { Rng } from "@/sudoku/types/sudoku.types";

/**
 * Creates a fast, seeded pseudo-random generator (mulberry32). The same seed always produces the
 * same sequence on every device and browser, which makes generation (e.g. the daily puzzle)
 * reproducible. Not suitable for anything security-related.
 *
 * @param seed - Any integer; only its lower 32 bits are used.
 * @example
 * const rng = createRng(42);
 * rng(); // always the same first value for seed 42
 */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Turns a string into a stable unsigned 32-bit seed (FNV-1a). Different strings give different
 * seeds with overwhelming probability; the same string always gives the same seed.
 *
 * @example
 * const seed = hashToSeed("daily:2026-12-04");
 */
export function hashToSeed(text: string): number {
  let hash = 0x811c9dc5;

  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }

  return hash >>> 0;
}

/**
 * Returns a new array with the items in random order, drawn from `rng` (Fisher–Yates). The input is
 * left untouched.
 */
export function shuffled<T>(items: readonly T[], rng: Rng): T[] {
  const result = items.slice();

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = result[i] as T;
    result[i] = result[j] as T;
    result[j] = tmp;
  }

  return result;
}

/** Returns a random 32-bit seed for non-reproducible generation (e.g. stock refills). */
export function randomSeed(): number {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);

  return buffer[0] ?? 0;
}
