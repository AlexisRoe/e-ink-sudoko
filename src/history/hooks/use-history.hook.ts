import { useState } from "react";
import { useGameStore } from "@/game/store/game-store.context";
import type { GameRecord } from "@/game/types/game.types";
import { gamesNewestFirst } from "@/game/utils/game-list.utils";
import { ALL_LEVELS } from "@/history/constants/history.constants";
import type { HistoryFilter, LevelStatsRow } from "@/history/types/history.types";
import { useNavigate } from "@/shared/hooks/use-navigate.hook";
import { HISTOGRAM_DAYS } from "@/stats/constants/stats.constants";
import { daysByWeek, gamesPerDay, heatLevel, levelStats } from "@/stats/services/stats.service";
import type { DayCount, WeekOfDays } from "@/stats/types/stats.types";
import { LEVELS } from "@/sudoku/constants/sudoku.constants";
import { isLevel } from "@/sudoku/schema/sudoku.schema";
import type { HeatmapCell } from "@/ui/index";

/** What {@link useHistory} returns. */
export interface UseHistoryReturn {
  /** The level filter in effect; every level at first. */
  filter: HistoryFilter;
  /**
   * Changes the filter to a level id or `ALL_LEVELS`, as reported by the filter control. Any other
   * value is ignored, so the filter always stays valid.
   */
  setFilter: (id: string) => void;
  /** Games of the filter, newest started first. */
  games: readonly GameRecord[];
  /** Statistics per level of the filter, in level order. */
  levelRows: readonly LevelStatsRow[];
  /** Games of the filter started per day over the last `HISTOGRAM_DAYS` days, oldest first. */
  perDay: readonly DayCount[];
  /**
   * The same days as heatmap columns: one Monday-to-Sunday week per column, oldest left, each cell
   * shaded by its game count (5 or more is darkest) and labelled e.g. `2026-12-04: 3 games`. Days
   * outside the period are hidden placeholders.
   */
  heatmapColumns: readonly (readonly HeatmapCell[])[];
  /** How many games of the filter were started in that period. */
  playedInPeriod: number;
  /** The most games of the filter started on one day of that period; `0` without games. */
  mostOnOneDay: number;
  /** Opens a game (Continue on an in-progress game). */
  openGame: (gameId: string) => void;
  /** Shows the home screen. */
  goHome: () => void;
}

/**
 * Everything the history screen shows and does: every game ever started, filterable by level, with
 * per-level statistics over completed games and the games started per day.
 *
 * @param now - Current time; injectable for tests. Defaults to `Date.now()`.
 * @example
 * const history = useHistory();
 * history.setFilter("expert");
 */
export function useHistory(now: () => number = Date.now): UseHistoryReturn {
  const allGames = useGameStore((state) => state.games);
  const navigate = useNavigate();
  const [filter, setFilterState] = useState<HistoryFilter>(ALL_LEVELS);
  const level = filter === ALL_LEVELS ? null : filter;
  const all = Object.values(allGames);
  const perDay = gamesPerDay(
    all.filter((game) => level === null || game.level === level),
    new Date(now()),
    HISTOGRAM_DAYS,
  );

  return {
    filter,
    setFilter: (id) => {
      if (id === ALL_LEVELS || isLevel(id)) setFilterState(id);
    },
    games: gamesNewestFirst(allGames, level),
    levelRows: (level === null ? LEVELS : [level]).map((row) => ({
      level: row,
      stats: levelStats(all, row),
    })),
    perDay,
    heatmapColumns: daysByWeek(perDay).map(toHeatmapColumn),
    playedInPeriod: perDay.reduce((sum, day) => sum + day.count, 0),
    mostOnOneDay: Math.max(0, ...perDay.map((day) => day.count)),
    openGame: (gameId) => navigate({ name: "game", gameId }),
    goHome: () => navigate({ name: "home" }),
  };
}

/** One heatmap column for a week; days outside the period become hidden cells with unique ids. */
function toHeatmapColumn(week: WeekOfDays, weekIndex: number): HeatmapCell[] {
  return week.map((day, dayIndex) =>
    day === null
      ? { id: `empty-${weekIndex}-${dayIndex}`, level: 0, label: "", hidden: true }
      : {
          id: day.dateKey,
          level: heatLevel(day.count),
          label: `${day.dateKey}: ${day.count} ${day.count === 1 ? "game" : "games"}`,
        },
  );
}
