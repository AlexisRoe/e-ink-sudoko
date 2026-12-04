/** Day streaks shown on the home screen. */
export interface Streaks {
  /** Consecutive days, up to today, with at least one completed game. */
  current: number;
  /** Longest such run ever. */
  best: number;
}

/** Totals for one level, over completed games only. */
export interface LevelStats {
  /** How many games of the level were completed. */
  completed: number;
  /** Fastest completion in ms; `null` without completed games. */
  bestMs: number | null;
  /** Mean completion time in ms, rounded; `null` without completed games. */
  averageMs: number | null;
}

/** How many games were started on one local calendar day; one bar of the history histogram. */
export interface DayCount {
  /** Local date, `YYYY-MM-DD`. */
  dateKey: string;
  /** Games started on that day. */
  count: number;
}
