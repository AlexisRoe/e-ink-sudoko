/** Day streaks shown on the home screen. */
export interface Streaks {
  /** Consecutive days, up to today, with at least one completed game. */
  current: number;
  /** Longest such run ever. */
  best: number;
}

/** Totals for one level, over completed games only. */
export interface LevelStats {
  completed: number;
  /** Fastest completion in ms; `null` without completed games. */
  bestMs: number | null;
  /** Mean completion time in ms, rounded; `null` without completed games. */
  averageMs: number | null;
}
