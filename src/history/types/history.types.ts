import type { ALL_LEVELS } from "@/history/constants/history.constants";
import type { LevelStats } from "@/stats/types/stats.types";
import type { Level } from "@/sudoku/types/sudoku.types";

/** Level filter of the history screen: one level, or every level. */
export type HistoryFilter = Level | typeof ALL_LEVELS;

/** The statistics of one level, one row of the history table. */
export interface LevelStatsRow {
  /** The level the row is about. */
  level: Level;
  /** Its totals over completed games. */
  stats: LevelStats;
}
