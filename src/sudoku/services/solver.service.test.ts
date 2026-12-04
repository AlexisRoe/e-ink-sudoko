import { describe, expect, it } from "vitest";
import {
  CLASSIC_PUZZLE,
  CLASSIC_SOLUTION,
  TWO_SOLUTION_PUZZLE,
} from "@/sudoku/fixtures/sudoku.fixtures";
import {
  applyStep,
  countSolutions,
  createCandidateState,
  findHint,
  findNextStep,
  hasUniqueSolution,
  ratePuzzle,
  solveLogically,
  solveUnique,
} from "@/sudoku/services/solver.service";
import { digitBit, parseGrid } from "@/sudoku/utils/grid.utils";

const puzzle = parseGrid(CLASSIC_PUZZLE);
const solution = parseGrid(CLASSIC_SOLUTION);

describe("createCandidateState", () => {
  it("allows each empty cell exactly the digits its peers do not use", () => {
    const state = createCandidateState(puzzle);
    // Cell 2 (row 0, col 2) sees 5,3,7 (row), 8,9 (col) and 6,9,8 (box): 1, 2 and 4 remain.
    expect(state.candidates[2]).toBe(digitBit(1) | digitBit(2) | digitBit(4));
    expect(state.candidates[0]).toBe(0);
  });
});

describe("applyStep", () => {
  it("places a value and removes it from the peers without changing the input state", () => {
    const state = createCandidateState(puzzle);
    const next = applyStep(state, {
      technique: "naked-single",
      placement: { cell: 2, value: 4 },
      eliminations: [],
    });
    expect(next.values[2]).toBe(4);
    expect(next.candidates[2]).toBe(0);
    expect((next.candidates[3] ?? 0) & digitBit(4)).toBe(0);
    expect(state.values[2]).toBe(0);
  });
});

describe("findNextStep", () => {
  it("returns the easiest deduction first", () => {
    const step = findNextStep(createCandidateState(puzzle));
    expect(step?.technique).toBe("naked-single");
    expect(step?.placement && solution[step.placement.cell]).toBe(step?.placement?.value);
  });
});

describe("solveLogically", () => {
  it("solves the classic puzzle with singles only", () => {
    const result = solveLogically(puzzle);
    expect(result.solved).toBe(true);
    expect(result.grid).toEqual(solution);
    expect(["naked-single", "hidden-single"]).toContain(result.hardest);
  });

  it("reports an inconsistent board as unsolved", () => {
    const broken = puzzle.slice();
    broken[2] = 5; // a second 5 in row 0
    expect(solveLogically(broken).solved).toBe(false);
  });

  it("gets stuck on an empty board instead of guessing", () => {
    expect(solveLogically(new Array(81).fill(0)).solved).toBe(false);
  });
});

describe("ratePuzzle", () => {
  it("rates a singles-only puzzle as beginner", () => {
    expect(ratePuzzle(puzzle)).toBe("beginner");
  });

  it("returns null for a puzzle with several solutions", () => {
    expect(ratePuzzle(new Array(81).fill(0))).toBeNull();
  });
});

describe("countSolutions", () => {
  it("finds exactly one solution for a proper puzzle", () => {
    expect(countSolutions(puzzle)).toBe(1);
  });

  it("stops at the limit for a board with many solutions", () => {
    expect(countSolutions(new Array(81).fill(0), 2)).toBe(2);
  });

  it("finds no solution for a contradictory board", () => {
    const broken = puzzle.slice();
    broken[2] = 5;
    expect(countSolutions(broken)).toBe(0);
  });
});

describe("solveUnique", () => {
  it("returns the unique solution", () => {
    expect(solveUnique(puzzle)).toEqual(solution);
  });

  it("returns null when the solution is not unique", () => {
    expect(solveUnique(new Array(81).fill(0))).toBeNull();
  });
});

describe("findHint", () => {
  it("reveals the next logically deducible cell with its correct value", () => {
    const hint = findHint(puzzle, solution);
    const expected = findNextStep(createCandidateState(puzzle))?.placement;
    expect(hint).toMatchObject({ cell: expected?.cell, value: expected?.value });
    expect(hint && solution[hint.cell]).toBe(hint?.value);
  });

  it("ignores wrong entries when deducing", () => {
    const withWrong = puzzle.slice();
    const empty = withWrong.indexOf(0);
    withWrong[empty] = ((solution[empty] ?? 0) % 9) + 1; // a wrong digit
    expect(findHint(withWrong, solution)).toEqual(findHint(puzzle, solution));
  });

  it("can replace a wrong entry when that cell is the next deduction", () => {
    const first = findHint(puzzle, solution);
    if (!first) throw new Error("expected a hint");
    const withWrong = puzzle.slice();
    withWrong[first.cell] = ((first.value ?? 0) % 9) + 1;
    expect(findHint(withWrong, solution)).toMatchObject({
      cell: first.cell,
      value: first.value,
    });
  });

  it("returns null on a complete and correct board", () => {
    expect(findHint(solution, solution)).toBeNull();
  });

  it("reveals a cell even when logic gets stuck", () => {
    // Only 8 givens: no logical deduction, but a hint is still given from the solution.
    const sparse = solution.map((value, cell) => (cell < 8 ? value : 0));
    const hint = findHint(sparse, solution);
    expect(hint).not.toBeNull();
    expect(hint && solution[hint.cell]).toBe(hint?.value);
  });
});

describe("hasUniqueSolution", () => {
  it("is true for a proper puzzle and its solution", () => {
    expect(hasUniqueSolution(CLASSIC_PUZZLE, CLASSIC_SOLUTION)).toBe(true);
  });

  it("is false for a puzzle with two solutions, even when the solution given is one of them", () => {
    expect(countSolutions(parseGrid(TWO_SOLUTION_PUZZLE), 3)).toBe(2);
    expect(hasUniqueSolution(TWO_SOLUTION_PUZZLE, CLASSIC_SOLUTION)).toBe(false);
  });

  it.each([
    ["a solution that breaks a given", CLASSIC_PUZZLE, CLASSIC_SOLUTION.replace("5", "6")],
    ["an empty puzzle", "0".repeat(81), CLASSIC_SOLUTION],
    ["a malformed puzzle", "<script>", CLASSIC_SOLUTION],
    ["a malformed solution", CLASSIC_PUZZLE, "1".repeat(80)],
  ])("is false for %s", (_name, puzzleText, solutionText) => {
    expect(hasUniqueSolution(puzzleText, solutionText)).toBe(false);
  });
});
