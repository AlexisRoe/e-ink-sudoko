import type { Settings } from "@/settings/types/settings.types";
import type { Level } from "@/sudoku/types/sudoku.types";

/**
 * Lifecycle of a game. Only `in_progress` games can be played or continued. `auto_solved` games were
 * finished by the "Solve puzzle" menu action: the board shows the solution, but the game never
 * counts as completed (no statistics, best times or streaks).
 */
export type GameStatus = "in_progress" | "completed" | "abandoned" | "auto_solved";

/**
 * Outcome of the "Check board" menu action: `good` when every number on the board matches the
 * solution (empty cells do not count), `bad` when at least one does not.
 */
export type CheckResult = "good" | "bad";

/** What kind of player action a move was; decides what undo restores. */
export type MoveType = "place" | "clear" | "erase" | "note" | "hint";

/** A cell as it was before a move: its value (0 = empty) and its notes bitmask (bit d-1 = digit d). */
export interface CellSnapshot {
  /** Index of the cell (0–80). */
  cell: number;
  /** Its value before the move; `0` = empty. */
  value: number;
  /** Its pencil marks before the move (bit d-1 = digit d). */
  notes: number;
}

/**
 * One entry of the undo history: the cells a move changed, as they were before it. Undoing a move
 * restores exactly these cells (including notes removed automatically) and, for a hint, unlocks the
 * revealed cell again. Counters (mistakes, hints used) are never refunded.
 */
export interface Move {
  /** What the player did. */
  type: MoveType;
  /** Every cell the move changed, as it was before; undo restores exactly these. */
  before: readonly CellSnapshot[];
}

/**
 * Everything stored about one game (concept §4.1). Boards are 81-character strings (`0` = empty);
 * `puzzle` and `solution` are the source of truth, `seed` is metadata.
 */
export interface GameRecord {
  /** `crypto.randomUUID()`. */
  id: string;
  /** Difficulty the puzzle was generated for. */
  level: Level;
  /** Whether this is a daily puzzle. */
  isDaily: boolean;
  /** Local calendar date (`YYYY-MM-DD`) of a daily puzzle; `null` for other games. */
  dailyDate: string | null;
  /** The starting board; its non-zero cells are the givens. */
  puzzle: string;
  /** The unique solution; correctness is always checked against it. */
  solution: string;
  /** Generator seed, metadata only. */
  seed: number | null;
  /** Current board: givens plus the player's and hinted numbers. */
  board: string;
  /** Pencil marks per cell, as digit bitmasks (bit d-1 = digit d), 81 entries. */
  notes: readonly number[];
  /** Cells revealed by hints, locked like givens. */
  hintedCells: readonly number[];
  /** Undo history, oldest first. */
  moves: readonly Move[];
  /** Where the game is in its lifecycle; only `in_progress` games accept moves. */
  status: GameStatus;
  /** Active play time in milliseconds (only while the game screen is visible). */
  elapsedMs: number;
  /** Hints taken so far; never refunded by undo. */
  hintsUsed: number;
  /**
   * Numbers placed that differ from the solution, counted whatever the settings. Each wrong digit
   * counts once per cell: placing it there again (after erasing, undoing or restarting) adds nothing.
   */
  mistakes: number;
  /**
   * Per cell, the wrong digits already counted as mistakes (bitmask, bit d-1 = digit d), 81 entries.
   * Never cleared, like `mistakes`.
   */
  wrongDigits: readonly number[];
  /** Settings active during the game; `hints`, `showErrors` and `showConflicts` stay on once used. */
  settingsSnapshot: Settings;
  /** When the game was started (Unix ms). */
  createdAt: number;
  /** When the game last changed (Unix ms); decides which game Continue resumes. */
  updatedAt: number;
  /** When the game was completed or abandoned; `null` while in progress. */
  finishedAt: number | null;
}
