import type { Level, Technique } from "@/sudoku/types/sudoku.types";

/** Number of cells on a board. */
export const CELL_COUNT = 81;

/** Side length of the board, and the number of digits. */
export const BOARD_SIZE = 9;

/** Side length of one box. */
export const BOX_SIZE = 3;

/** All levels, from easiest to hardest; the order is used for display and for rating comparisons. */
export const LEVELS = ["beginner", "medium", "expert"] as const satisfies readonly Level[];

/** Human-readable level names for the UI. */
export const LEVEL_LABELS: Readonly<Record<Level, string>> = {
  beginner: "Beginner",
  medium: "Medium",
  expert: "Expert",
};

/** Every technique the solver tries, in the order it tries them (easiest first). */
export const TECHNIQUES = [
  "naked-single",
  "hidden-single",
  "naked-pair",
  "hidden-pair",
  "pointing",
  "box-line",
  "naked-triple",
  "hidden-triple",
  "x-wing",
  "xy-wing",
  "swordfish",
] as const satisfies readonly Technique[];

/** Names of the techniques as the player reads them, e.g. after a hint. */
export const TECHNIQUE_LABELS: Readonly<Record<Technique, string>> = {
  "naked-single": "Naked single",
  "hidden-single": "Hidden single",
  "naked-pair": "Naked pair",
  "hidden-pair": "Hidden pair",
  pointing: "Pointing pair",
  "box-line": "Box/line reduction",
  "naked-triple": "Naked triple",
  "hidden-triple": "Hidden triple",
  "x-wing": "X-Wing",
  "xy-wing": "XY-Wing",
  swordfish: "Swordfish",
};

/**
 * Which level a technique belongs to. A puzzle's level is the level of the hardest technique it
 * needs. Tune difficulty here.
 */
export const TECHNIQUE_LEVEL: Readonly<Record<Technique, Level>> = {
  "naked-single": "beginner",
  "hidden-single": "beginner",
  "naked-pair": "medium",
  "hidden-pair": "medium",
  pointing: "medium",
  "box-line": "medium",
  "naked-triple": "medium",
  "hidden-triple": "medium",
  "x-wing": "expert",
  "xy-wing": "expert",
  swordfish: "expert",
};

/**
 * Lowest number of givens the generator leaves per level. It keeps Beginner puzzles friendly; the
 * level itself is still decided by the techniques needed.
 */
export const MIN_GIVENS: Readonly<Record<Level, number>> = {
  beginner: 32,
  medium: 22,
  expert: 17,
};

/**
 * How many full generate-and-rate attempts the generator makes before giving up on a level. Expert
 * puzzles are rare among random minimal puzzles, so the cap is generous.
 */
export const MAX_GENERATION_ATTEMPTS = 500;

/** Hints available per game when hints are enabled. */
export const HINTS_PER_GAME = 3;

/** How many pre-generated puzzles to keep ready per level, so "New game" never waits. */
export const STOCK_SIZE = 3;
