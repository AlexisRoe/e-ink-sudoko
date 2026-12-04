/**
 * The player's preferences. They apply immediately, also mid-game, and each game keeps a snapshot
 * of them for its history.
 */
export interface Settings {
  /** Shows the Hint button (with `HINTS_PER_GAME` hints per game). */
  hints: boolean;
  /** Inverts every user-filled number that differs from the solution. */
  showErrors: boolean;
  /** Placing a number removes it from the notes in its row, column and box. */
  autoRemoveNotes: boolean;
  /** Emphasises all cells and notes with the selected or tapped number. */
  highlightSameNumber: boolean;
}

/** Name of one setting. */
export type SettingKey = keyof Settings;
