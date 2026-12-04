import { describe, expect, it } from "vitest";
import { LEVELS, MIN_GIVENS } from "@/sudoku/constants/sudoku.constants";
import { generatePuzzle, generateSolution } from "@/sudoku/services/generator.service";
import { countSolutions, ratePuzzle, solveLogically } from "@/sudoku/services/solver.service";
import {
  isCompleteSolution,
  isSolutionOf,
  parseGrid,
  serializeGrid,
} from "@/sudoku/utils/grid.utils";
import { createRng } from "@/sudoku/utils/prng.utils";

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

  // A wider sweep than the seeds above: every generated puzzle must be fair, whatever the seed.
  it.each([
    ["beginner", 100],
    ["medium", 40],
    ["expert", 12],
  ] as const)(
    "every %s puzzle of %i seeds is solved uniquely, by search and by logic",
    (level, count) => {
      for (let n = 0; n < count; n++) {
        const seed = (n * 2_654_435_761) >>> 0;
        const generated = generatePuzzle(level, seed);
        const grid = parseGrid(generated.puzzle);
        const logical = solveLogically(grid);
        expect(countSolutions(grid, 2), `seed ${seed}`).toBe(1);
        expect(logical.solved, `seed ${seed}`).toBe(true);
        expect(serializeGrid(logical.grid), `seed ${seed}`).toBe(generated.solution);
        expect(ratePuzzle(grid), `seed ${seed}`).toBe(level);
      }
    },
  );

  it("generates the same puzzle for the same level and seed", () => {
    expect(generatePuzzle("medium", 99)).toEqual(generatePuzzle("medium", 99));
  });

  it("generates different puzzles for different seeds", () => {
    expect(generatePuzzle("medium", 99).puzzle).not.toBe(generatePuzzle("medium", 100).puzzle);
  });
});
