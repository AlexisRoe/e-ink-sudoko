import { describe, expect, it } from "vitest";
import { createRng, hashToSeed, randomSeed, shuffled } from "@/sudoku/utils/prng.utils";

describe("createRng", () => {
  it("produces the same sequence for the same seed", () => {
    const a = createRng(123);
    const b = createRng(123);
    expect(Array.from({ length: 5 }, a)).toEqual(Array.from({ length: 5 }, b));
  });

  it("produces a known first value, so sequences match on every device", () => {
    expect(createRng(1)()).toBeCloseTo(0.6270739405881613, 12);
  });

  it("produces values in [0, 1)", () => {
    const rng = createRng(0);
    for (let i = 0; i < 1000; i++) {
      const value = rng();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe("hashToSeed", () => {
  it("is stable for the same text and differs between texts", () => {
    expect(hashToSeed("daily:2026-12-04")).toBe(hashToSeed("daily:2026-12-04"));
    expect(hashToSeed("daily:2026-12-04")).not.toBe(hashToSeed("daily:2026-12-05"));
  });

  it("returns an unsigned 32-bit integer, also for empty and unicode text", () => {
    for (const text of ["", "ä😀", "x".repeat(10_000)]) {
      const seed = hashToSeed(text);
      expect(Number.isInteger(seed)).toBe(true);
      expect(seed).toBeGreaterThanOrEqual(0);
      expect(seed).toBeLessThan(2 ** 32);
    }
  });
});

describe("shuffled", () => {
  it("keeps every item and leaves the input untouched", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const output = shuffled(input, createRng(5));
    expect([...output].sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});

describe("randomSeed", () => {
  it("returns an unsigned 32-bit integer", () => {
    const seed = randomSeed();
    expect(Number.isInteger(seed)).toBe(true);
    expect(seed).toBeGreaterThanOrEqual(0);
    expect(seed).toBeLessThan(2 ** 32);
  });
});
