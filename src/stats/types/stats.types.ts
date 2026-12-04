/** Day streaks shown on the home screen. */
export interface Streaks {
  /** Consecutive days, up to today, with at least one completed game. */
  current: number;
  /** Longest such run ever. */
  best: number;
}

/** Totals for one level: times over completed games, the rate over finished games. */
export interface LevelStats {
  /** How many games of the level were completed. */
  completed: number;
  /** Fastest completion in ms; `null` without completed games. */
  bestMs: number | null;
  /** Mean completion time in ms, rounded; `null` without completed games. */
  averageMs: number | null;
  /**
   * Share of finished games (completed, abandoned or solved automatically) that were completed, as a
   * whole percentage 0–100; `null` without finished games. Games in progress do not count.
   */
  completionPercent: number | null;
}

/** How many games were started on one local calendar day; one cell of the history heatmap. */
export interface DayCount {
  /** Local date, `YYYY-MM-DD`. */
  dateKey: string;
  /** Games started on that day. */
  count: number;
}

/** Shade of a heatmap day: 0 is no game, `HEAT_LEVEL_MAX` (5) is the strongest. */
export type HeatLevel = 0 | 1 | 2 | 3 | 4 | 5;

/**
 * One Monday-to-Sunday column of the history heatmap: always seven entries, `null` for a day outside
 * the covered period.
 */
export type WeekOfDays = (DayCount | null)[];
