import type { Level } from "@/sudoku/types/sudoku.types";

/**
 * The player's preferences. They apply immediately, also mid-game, and each game keeps a snapshot
 * of them for its history.
 */
export interface Settings {
  /** Shows the Hint button (with `HINTS_PER_GAME` hints per game). */
  hints: boolean;
  /** Inverts every user-filled number that differs from the solution. */
  showErrors: boolean;
  /**
   * Strikes through every number that repeats in its row, column or box. Unlike `showErrors` it
   * only points out what the board already shows, never compares with the solution.
   */
  showConflicts: boolean;
  /**
   * Offers pencil marks: shows the Notes button and the notes on the board. When off, notes mode
   * ends and existing notes are hidden, not deleted; they reappear when it is turned on again.
   */
  notes: boolean;
  /** Placing a number removes it from the notes in its row, column and box. */
  autoRemoveNotes: boolean;
  /** Emphasises all cells and notes with the selected or tapped number. */
  highlightSameNumber: boolean;
  /** Level a new Daily puzzle is generated with; an already started Daily keeps its level. */
  dailyLevel: Level;
}

/** Name of one setting. */
export type SettingKey = keyof Settings;

/** Name of a setting that is switched on or off (shown as a toggle). */
export type ToggleSettingKey = {
  [K in SettingKey]: Settings[K] extends boolean ? K : never;
}[SettingKey];

/** The colour the whole screen shows during a refresh flash (Settings › Refresh screen). */
export type RefreshFlashPhase = "black" | "white";
