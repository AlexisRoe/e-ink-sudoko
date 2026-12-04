import { describe, expect, it } from "vitest";
import {
  hasExactKeys,
  isDateKey,
  isIntegerInRange,
  isPlainObject,
  isTimestamp,
  isUuid,
} from "@/shared/utils/validation.utils";

describe("isPlainObject", () => {
  it.each([
    [{}, true],
    [Object.create(null), true],
    [JSON.parse('{"a":1}'), true],
    [null, false],
    [[], false],
    [new Date(), false],
    ["x", false],
    [() => 1, false],
  ])("%j -> %s", (value, expected) => {
    expect(isPlainObject(value)).toBe(expected);
  });
});

describe("hasExactKeys", () => {
  it("requires every key and nothing else", () => {
    expect(hasExactKeys({ a: 1, b: 2 }, ["a", "b"])).toBe(true);
    expect(hasExactKeys({ a: 1 }, ["a", "b"])).toBe(false);
    expect(hasExactKeys({ a: 1, b: 2, c: 3 }, ["a", "b"])).toBe(false);
    expect(hasExactKeys({ a: 1, c: 3 }, ["a"], ["c"])).toBe(true);
  });

  it("rejects __proto__ and constructor keys from JSON", () => {
    expect(hasExactKeys(JSON.parse('{"a":1,"__proto__":{}}'), ["a"])).toBe(false);
    expect(hasExactKeys(JSON.parse('{"a":1,"constructor":{}}'), ["a"])).toBe(false);
  });
});

describe("isIntegerInRange", () => {
  it.each([
    [0, true],
    [10, true],
    [11, false],
    [-1, false],
    [1.5, false],
    [Number.NaN, false],
    ["5", false],
  ])("%s in [0, 10] -> %s", (value, expected) => {
    expect(isIntegerInRange(value, 0, 10)).toBe(expected);
  });
});

describe("isTimestamp", () => {
  it("accepts plausible Unix milliseconds only", () => {
    expect(isTimestamp(Date.now())).toBe(true);
    expect(isTimestamp(-1)).toBe(false);
    expect(isTimestamp(1e20)).toBe(false);
    expect(isTimestamp("2026")).toBe(false);
  });
});

describe("isUuid", () => {
  it("accepts crypto.randomUUID() output and rejects anything else", () => {
    expect(isUuid(crypto.randomUUID())).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
    expect(isUuid("00000000-0000-4000-8000-00000000000G")).toBe(false);
    expect(isUuid(`${crypto.randomUUID()}x`)).toBe(false);
  });
});

describe("isDateKey", () => {
  it.each([
    ["2026-12-04", true],
    ["2024-02-29", true],
    ["2026-02-29", false],
    ["2026-13-01", false],
    ["2026-1-1", false],
    ["04.12.2026", false],
    ["", false],
    [20261204, false],
  ])("%j -> %s", (value, expected) => {
    expect(isDateKey(value)).toBe(expected);
  });
});
