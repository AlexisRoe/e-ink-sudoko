import { describe, expect, it } from "vitest";
import { generatePuzzle, generateSolution } from "@/sudoku/generator.service";
import { isCompleteSolution, isSolutionOf, parseGrid } from "@/sudoku/grid.utils";
import { createRng } from "@/sudoku/prng.utils";
import { countSolutions, ratePuzzle } from "@/sudoku/solver.service";
import { LEVELS, MIN_GIVENS } from "@/sudoku/sudoku.constants";

const SEEDS = [1, 2, 3, 42, 2026, 123456789];

describe("generateSolution", () => {
  it("creates a complete, valid board", () => {
    expect(isCompleteSolution(generateSolution(createRng(7)))).toBe(true);
  });

  it("is reproducible from the seed", () => {
    expect(generateSolution(createRng(7))).toEqual(generateSolution(createRng(7)));
    expect(generateSolution(createRng(7))).not.toEqual(generateSolution(createRng(8)));
  });
});

describe("generatePuzzle", () => {
  describe.each(LEVELS)("%s", (level) => {
    it.each(SEEDS)("seed %i has exactly one solution and is rated at the level", (seed) => {
      const generated = generatePuzzle(level, seed);
      const grid = parseGrid(generated.puzzle);
      expect(generated.level).toBe(level);
      expect(generated.seed).toBe(seed);
      expect(countSolutions(grid, 2)).toBe(1);
      expect(ratePuzzle(grid)).toBe(level);
      expect(isSolutionOf(generated.puzzle, generated.solution)).toBe(true);
      expect(grid.filter((v) => v !== 0).length).toBeGreaterThanOrEqual(MIN_GIVENS[level]);
    });
  });

  it("generates the same puzzle for the same level and seed", () => {
    expect(generatePuzzle("medium", 99)).toEqual(generatePuzzle("medium", 99));
  });

  it("generates different puzzles for different seeds", () => {
    expect(generatePuzzle("medium", 99).puzzle).not.toBe(generatePuzzle("medium", 100).puzzle);
  });
});
