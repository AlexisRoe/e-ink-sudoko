import { describe, expect, it } from "vitest";
import {
  CLASSIC_PUZZLE,
  CLASSIC_SOLUTION,
  TWO_SOLUTION_PUZZLE,
} from "@/sudoku/fixtures/sudoku.fixtures";
import {
  parseGeneratedPuzzle,
  parseGenerateResponse,
} from "@/sudoku/schema/generator-worker.schema";

const puzzle = { level: "beginner", puzzle: CLASSIC_PUZZLE, solution: CLASSIC_SOLUTION, seed: 5 };

describe("parseGeneratedPuzzle", () => {
  it("accepts a valid puzzle with or without seed", () => {
    expect(parseGeneratedPuzzle(puzzle)).toEqual(puzzle);
    const { seed: _, ...withoutSeed } = puzzle;
    expect(parseGeneratedPuzzle(withoutSeed)).toEqual(withoutSeed);
  });

  it.each([
    ["a wrong solution", { ...puzzle, solution: CLASSIC_SOLUTION.replace("5", "6") }],
    ["a puzzle with two solutions", { ...puzzle, puzzle: TWO_SOLUTION_PUZZLE }],
    ["an unknown level", { ...puzzle, level: "hard" }],
    ["a malformed puzzle", { ...puzzle, puzzle: "<img src=x onerror=alert(1)>" }],
    ["an extra key", { ...puzzle, extra: 1 }],
    ["a bad seed", { ...puzzle, seed: "5" }],
  ])("rejects %s", (_, value) => {
    expect(parseGeneratedPuzzle(value)).toBeNull();
  });
});

describe("parseGenerateResponse", () => {
  it("accepts generated and failed answers", () => {
    expect(parseGenerateResponse({ type: "generated", requestId: 1, puzzle })).toEqual({
      type: "generated",
      requestId: 1,
      puzzle,
    });
    expect(parseGenerateResponse({ type: "failed", requestId: 2 })).toEqual({
      type: "failed",
      requestId: 2,
    });
  });

  it.each([
    ["an invalid puzzle", { type: "generated", requestId: 1, puzzle: { ...puzzle, level: 1 } }],
    ["a failure with details", { type: "failed", requestId: 1, stack: "at x.ts:1" }],
    ["no request id", { type: "failed" }],
    ["an unknown type", { type: "progress", requestId: 1 }],
  ])("rejects %s", (_, value) => {
    expect(parseGenerateResponse(value)).toBeNull();
  });
});
