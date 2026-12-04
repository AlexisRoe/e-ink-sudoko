/** The unfinished game the home screen offers to continue. */
export interface ContinueCard {
  /** Level and progress, e.g. "Daily · Medium · 31/81". */
  text: string;
  /** Opens the game. */
  open: () => void;
}

/** Today's Daily as the home screen shows it. */
export interface DailyCard {
  /** Level and status, e.g. "Medium · Not started". */
  text: string;
  /** Label of the play button: "Play", "Continue" or "Done". */
  buttonLabel: string;
  /** Whether the play button is disabled: the Daily is done for today or being prepared. */
  disabled: boolean;
  /** Whether today's puzzle could not be prepared. */
  failed: boolean;
  /** Opens today's Daily, preparing it first if needed. */
  play: () => void;
}
