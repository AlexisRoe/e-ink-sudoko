import { BOARD_SIZE, BOX_SIZE, CELL_COUNT } from "@/sudoku/constants/sudoku.constants";
import type { Grid } from "@/sudoku/types/sudoku.types";

/** Row (0–8) of a cell index. */
export function rowOf(cell: number): number {
  return Math.floor(cell / BOARD_SIZE);
}

/** Column (0–8) of a cell index. */
export function colOf(cell: number): number {
  return cell % BOARD_SIZE;
}

/** Box (0–8, row-major) of a cell index. */
export function boxOf(cell: number): number {
  return Math.floor(rowOf(cell) / BOX_SIZE) * BOX_SIZE + Math.floor(colOf(cell) / BOX_SIZE);
}

function range(length: number): number[] {
  return Array.from({ length }, (_, i) => i);
}

/** The 9 rows, each as its 9 cell indices. */
export const ROWS: readonly (readonly number[])[] = range(BOARD_SIZE).map((r) =>
  range(BOARD_SIZE).map((c) => r * BOARD_SIZE + c),
);

/** The 9 columns, each as its 9 cell indices. */
export const COLS: readonly (readonly number[])[] = range(BOARD_SIZE).map((c) =>
  range(BOARD_SIZE).map((r) => r * BOARD_SIZE + c),
);

/** The 9 boxes, each as its 9 cell indices. */
export const BOXES: readonly (readonly number[])[] = range(BOARD_SIZE).map((b) =>
  range(CELL_COUNT).filter((cell) => boxOf(cell) === b),
);

/** All 27 units (rows, then columns, then boxes); each must hold the digits 1–9 exactly once. */
export const UNITS: readonly (readonly number[])[] = [...ROWS, ...COLS, ...BOXES];

/** Per cell, the 20 other cells that share its row, column or box. */
export const PEERS: readonly (readonly number[])[] = range(CELL_COUNT).map((cell) =>
  range(CELL_COUNT).filter(
    (other) =>
      other !== cell &&
      (rowOf(other) === rowOf(cell) ||
        colOf(other) === colOf(cell) ||
        boxOf(other) === boxOf(cell)),
  ),
);

/** Whether two different cells share a row, column or box. */
export function isPeer(a: number, b: number): boolean {
  return a !== b && (rowOf(a) === rowOf(b) || colOf(a) === colOf(b) || boxOf(a) === boxOf(b));
}

/** Bitmask with every digit 1–9 set. */
export const ALL_DIGITS_MASK = 0x1ff;

/** Bitmask with only `digit` (1–9) set. */
export function digitBit(digit: number): number {
  return 1 << (digit - 1);
}

/** Number of digits set in a candidate bitmask. */
export function bitCount(mask: number): number {
  let count = 0;
  let rest = mask;

  while (rest) {
    rest &= rest - 1;
    count++;
  }

  return count;
}

/** The digits (ascending) set in a candidate bitmask. */
export function digitsOf(mask: number): number[] {
  const digits: number[] = [];

  for (let d = 1; d <= BOARD_SIZE; d++) {
    if (mask & digitBit(d)) digits.push(d);
  }

  return digits;
}

const PUZZLE_PATTERN = /^[0-9]{81}$/;
const SOLUTION_PATTERN = /^[1-9]{81}$/;

/**
 * Whether `text` is a well-formed puzzle string: exactly 81 characters, each `0`–`9`. Says nothing
 * about whether the puzzle is consistent or solvable.
 */
export function isPuzzleString(text: unknown): text is string {
  return typeof text === "string" && PUZZLE_PATTERN.test(text);
}

/** Whether `text` is a well-formed, fully filled board string: 81 characters, each `1`–`9`. */
export function isSolutionString(text: unknown): text is string {
  return typeof text === "string" && SOLUTION_PATTERN.test(text);
}

/**
 * Parses an 81-character board string into a grid.
 * @throws {RangeError} when the string is not exactly 81 characters of `0`–`9`.
 * @example
 * const grid = parseGrid(game.puzzle);
 */
export function parseGrid(text: string): Grid {
  if (!isPuzzleString(text)) {
    throw new RangeError("A board must be 81 characters of 0-9.");
  }

  return Array.from(text, Number);
}

/** Serializes a grid into the 81-character string form used for storage (`0` = empty). */
export function serializeGrid(grid: Grid): string {
  return grid.join("");
}

/**
 * Whether no digit repeats within any row, column or box. Empty cells are ignored, so a partially
 * filled board can be consistent.
 */
export function isConsistent(grid: Grid): boolean {
  return UNITS.every((unit) => {
    let seen = 0;
    for (const cell of unit) {
      const value = grid[cell] ?? 0;

      if (value === 0) continue;
      const bit = digitBit(value);

      if (seen & bit) return false;
      seen |= bit;
    }

    return true;
  });
}

/** Whether the grid is completely filled and follows the rules. */
export function isCompleteSolution(grid: Grid): boolean {
  return grid.length === CELL_COUNT && grid.every((v) => v >= 1 && v <= 9) && isConsistent(grid);
}

/**
 * Whether `solution` is a valid, complete solution of `puzzle`: every given of the puzzle is kept
 * and the board follows the rules. Used to validate stored and imported games.
 */
export function isSolutionOf(puzzle: string, solution: string): boolean {
  if (!isPuzzleString(puzzle) || !isSolutionString(solution)) return false;

  for (let i = 0; i < CELL_COUNT; i++) {
    const given = puzzle.charAt(i);
    if (given !== "0" && given !== solution.charAt(i)) return false;
  }

  return isCompleteSolution(parseGrid(solution));
}
