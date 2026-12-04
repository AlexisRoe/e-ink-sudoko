import { describe, expect, it } from "vitest";
import {
  HIDDEN_SINGLE_CELL,
  HIDDEN_SINGLE_EXAMPLE,
  RULES_EXAMPLE,
} from "@/how-to-play/how-to-play.constants";
import { isConsistent, parseGrid } from "@/sudoku/grid.utils";
import { countSolutions, createCandidateState } from "@/sudoku/solver.service";
import { findHiddenSingle } from "@/sudoku/techniques.service";

describe("How to play examples", () => {
  it("uses a proper puzzle for the rules", () => {
    expect(countSolutions(parseGrid(RULES_EXAMPLE))).toBe(1);
  });

  it("shows a real hidden single for 5 in the framed cell", () => {
    const grid = parseGrid(HIDDEN_SINGLE_EXAMPLE);
    expect(isConsistent(grid)).toBe(true);
    expect(findHiddenSingle(createCandidateState(grid))?.placement).toEqual({
      cell: HIDDEN_SINGLE_CELL,
      value: 5,
    });
  });
});
