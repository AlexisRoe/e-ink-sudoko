import type { Settings } from "@/settings/settings.types";
import type { Level } from "@/sudoku/sudoku.types";

/**
 * Lifecycle of a game. Only `in_progress` games can be played or continued. `auto_solved` games were
 * finished by the "Solve puzzle" menu action: the board shows the solution, but the game never
 * counts as completed (no statistics, best times or streaks).
 */
export type GameStatus = "in_progress" | "completed" | "abandoned" | "auto_solved";

/** What kind of player action a move was; decides what undo restores. */
export type MoveType = "place" | "clear" | "erase" | "note" | "hint";

/** A cell as it was before a move: its value (0 = empty) and its notes bitmask (bit d-1 = digit d). */
export interface CellSnapshot {
  cell: number;
  value: number;
  notes: number;
}

/**
 * One entry of the undo history: the cells a move changed, as they were before it. Undoing a move
 * restores exactly these cells (including notes removed automatically) and, for a hint, unlocks the
 * revealed cell again. Counters (mistakes, hints used) are never refunded.
 */
export interface Move {
  type: MoveType;
  before: readonly CellSnapshot[];
}

/**
 * Everything stored about one game (concept §4.1). Boards are 81-character strings (`0` = empty);
 * `puzzle` and `solution` are the source of truth, `seed` is metadata.
 */
export interface GameRecord {
  /** `crypto.randomUUID()`. */
  id: string;
  level: Level;
  /** Whether this is a daily puzzle. */
  isDaily: boolean;
  /** Local calendar date (`YYYY-MM-DD`) of a daily puzzle; `null` for other games. */
  dailyDate: string | null;
  puzzle: string;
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
  status: GameStatus;
  /** Active play time in milliseconds (only while the game screen is visible). */
  elapsedMs: number;
  hintsUsed: number;
  /** Numbers placed that differ from the solution, counted whatever the settings. */
  mistakes: number;
  /** Settings active during the game; `hints` and `showErrors` stay on once used. */
  settingsSnapshot: Settings;
  createdAt: number;
  updatedAt: number;
  /** When the game was completed or abandoned; `null` while in progress. */
  finishedAt: number | null;
}
