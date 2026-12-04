/**
 * Difficulty level of a puzzle. A level is defined by the hardest solving technique a puzzle needs,
 * never by its number of givens (see `TECHNIQUE_LEVEL` in `sudoku.constants.ts`).
 */
export type Level = "beginner" | "medium" | "expert";

/**
 * A logical solving technique the engine knows, from easiest to hardest. Used to rate puzzles and to
 * find the next deduction for a hint.
 */
export type Technique =
  | "naked-single"
  | "hidden-single"
  | "naked-pair"
  | "hidden-pair"
  | "pointing"
  | "box-line"
  | "naked-triple"
  | "hidden-triple"
  | "x-wing"
  | "xy-wing"
  | "swordfish";

/**
 * A 9×9 board as 81 cell values in row-major order (index = row * 9 + column). `0` is an empty cell,
 * `1`–`9` a placed digit. Treated as immutable: functions return new grids instead of mutating.
 */
export type Grid = readonly number[];

/** A digit (1–9) belonging in a cell (index 0–80). */
export interface Placement {
  /** Index of the cell (0–80). */
  cell: number;
  /** The digit (1–9) that belongs there. */
  value: number;
}

/** A candidate digit (1–9) ruled out for a cell (index 0–80). */
export interface Elimination {
  /** Index of the cell (0–80). */
  cell: number;
  /** The candidate digit (1–9) ruled out. */
  value: number;
}

/**
 * One logical deduction on a board: either it proves a digit for a cell (`placement`), or it rules
 * out candidates (`eliminations`), never both.
 */
export interface SolveStep {
  /** The technique that made the deduction. */
  technique: Technique;
  /** The digit proven for a cell, if the step places one. */
  placement?: Placement;
  /** Candidates ruled out; empty when the step places a digit. */
  eliminations: readonly Elimination[];
}

/**
 * The state a logical solver works on: the placed values and, per cell, a bitmask of the digits that
 * are still possible (bit `d - 1` set means digit `d` is a candidate; placed cells have mask `0`).
 */
export interface CandidateState {
  /** Placed digits per cell (row-major); `0` = empty. */
  values: readonly number[];
  /** Per cell, bitmask of digits still possible (bit d-1 = digit d); `0` for placed cells. */
  candidates: readonly number[];
}

/**
 * Result of solving a puzzle with logic only. `solved` is false when the known techniques get stuck;
 * `hardest` is the most difficult technique that was needed (null when nothing had to be deduced).
 */
export interface LogicalSolveResult {
  /** Whether logic alone filled the whole grid. */
  solved: boolean;
  /** The grid as far as logic got. */
  grid: Grid;
  /** The hardest technique that was needed; `null` when nothing had to be deduced. */
  hardest: Technique | null;
  /** Every deduction in the order it was made. */
  steps: readonly SolveStep[];
}

/**
 * A random number source returning floats in `[0, 1)`, like `Math.random`. The engine always takes it
 * as a parameter so that generation is reproducible from a seed.
 */
export type Rng = () => number;

/**
 * A generated puzzle as stored in games: both boards are 81-character strings of digits, with `0`
 * for an empty cell in `puzzle`. They are the source of truth; `seed` is metadata only.
 */
export interface GeneratedPuzzle {
  /** Level the puzzle was rated at. */
  level: Level;
  /** The starting board, 81 digits, `0` = empty. */
  puzzle: string;
  /** The unique solution, 81 digits. */
  solution: string;
  /** Generator seed the puzzle came from; metadata only and optional. */
  seed?: number;
}
