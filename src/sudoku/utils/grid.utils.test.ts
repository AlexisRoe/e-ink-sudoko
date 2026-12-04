import { describe, expect, it } from "vitest";
import { CLASSIC_PUZZLE, CLASSIC_SOLUTION } from "@/sudoku/fixtures/sudoku.fixtures";
import {
  BOXES,
  bitCount,
  boxOf,
  COLS,
  colOf,
  digitBit,
  digitsOf,
  isCompleteSolution,
  isConsistent,
  isPeer,
  isPuzzleString,
  isSolutionOf,
  isSolutionString,
  PEERS,
  parseGrid,
  ROWS,
  rowOf,
  serializeGrid,
  UNITS,
} from "@/sudoku/utils/grid.utils";

describe("board geometry", () => {
  it.each([
    [0, 0, 0, 0],
    [8, 0, 8, 2],
    [40, 4, 4, 4],
    [80, 8, 8, 8],
    [30, 3, 3, 4],
  ])("cell %i is in row %i, column %i, box %i", (cell, row, col, box) => {
    expect(rowOf(cell)).toBe(row);
    expect(colOf(cell)).toBe(col);
    expect(boxOf(cell)).toBe(box);
  });

  it("has 27 units of 9 distinct cells", () => {
    expect(UNITS).toHaveLength(27);
    for (const unit of [...ROWS, ...COLS, ...BOXES]) expect(new Set(unit).size).toBe(9);
  });

  it("gives every cell exactly 20 peers, never itself", () => {
    PEERS.forEach((peers, cell) => {
      expect(peers).toHaveLength(20);
      expect(peers).not.toContain(cell);
    });
  });

  it("knows which cells see each other", () => {
    expect(isPeer(0, 8)).toBe(true);
    expect(isPeer(0, 72)).toBe(true);
    expect(isPeer(0, 20)).toBe(true);
    expect(isPeer(0, 40)).toBe(false);
    expect(isPeer(0, 0)).toBe(false);
  });
});

describe("candidate bitmasks", () => {
  it("round-trips digits through a mask", () => {
    const mask = digitBit(1) | digitBit(5) | digitBit(9);
    expect(bitCount(mask)).toBe(3);
    expect(digitsOf(mask)).toEqual([1, 5, 9]);
  });
});

describe("board strings", () => {
  it("parses and serializes an 81-character board", () => {
    expect(serializeGrid(parseGrid(CLASSIC_PUZZLE))).toBe(CLASSIC_PUZZLE);
  });

  it.each([
    ["empty", ""],
    ["too short", "0".repeat(80)],
    ["too long", "0".repeat(82)],
    ["letters", `${"0".repeat(80)}a`],
    ["dots", `${"0".repeat(80)}.`],
    ["script payload", `<script>alert(1)</script>${"0".repeat(56)}`],
    ["unicode digit", `${"0".repeat(80)}٣`],
  ])("rejects a %s board", (_, text) => {
    expect(isPuzzleString(text)).toBe(false);
    expect(() => parseGrid(text)).toThrow(RangeError);
  });

  it.each([null, undefined, 81, ["0"], {}])("rejects non-string %j", (value) => {
    expect(isPuzzleString(value)).toBe(false);
    expect(isSolutionString(value)).toBe(false);
  });

  it("requires a solution to have no empty cell", () => {
    expect(isSolutionString(CLASSIC_SOLUTION)).toBe(true);
    expect(isSolutionString(CLASSIC_PUZZLE)).toBe(false);
  });
});

describe("rule checks", () => {
  it("accepts a partial board without repeats", () => {
    expect(isConsistent(parseGrid(CLASSIC_PUZZLE))).toBe(true);
  });

  it.each([
    ["row", 1, 5],
    ["column", 9, 5],
    ["box", 10, 5],
  ])("rejects a repeated digit in a %s", (_, cell, value) => {
    const grid = parseGrid(CLASSIC_PUZZLE).slice();
    grid[cell] = value;
    expect(isConsistent(grid)).toBe(false);
  });

  it("recognises a complete solution", () => {
    expect(isCompleteSolution(parseGrid(CLASSIC_SOLUTION))).toBe(true);
    expect(isCompleteSolution(parseGrid(CLASSIC_PUZZLE))).toBe(false);
  });

  it("checks that a solution keeps every given of its puzzle", () => {
    expect(isSolutionOf(CLASSIC_PUZZLE, CLASSIC_SOLUTION)).toBe(true);
    const otherGiven = `6${CLASSIC_PUZZLE.slice(1)}`;
    expect(isSolutionOf(otherGiven, CLASSIC_SOLUTION)).toBe(false);
  });

  it("rejects a solution that breaks the rules", () => {
    const swapped = `${CLASSIC_SOLUTION[1]}${CLASSIC_SOLUTION[0]}${CLASSIC_SOLUTION.slice(2)}`;
    expect(isSolutionOf("0".repeat(81), swapped)).toBe(false);
  });
});
