import type { GameRecord } from "@/game/types/game.types";
import { addDays, localDateKey } from "@/shared/utils/date.utils";
import { isDateKey } from "@/shared/utils/validation.utils";
import { DAYS_PER_WEEK, HEAT_LEVEL_MAX, PERCENT } from "@/stats/constants/stats.constants";
import type {
  DayCount,
  HeatLevel,
  LevelStats,
  Streaks,
  WeekOfDays,
} from "@/stats/types/stats.types";
import type { Level } from "@/sudoku/types/sudoku.types";

/**
 * Computes the day streaks from completed games, by local calendar day. Several games on one day
 * count once. Today without a completed game does not break the streak yet: it only drops to 0 from
 * the next day on, if yesterday had a completed game.
 *
 * @param today - The current moment; its local date is "today".
 * @example
 * const { current, best } = computeStreaks(Object.values(games), new Date());
 */
export function computeStreaks(games: readonly GameRecord[], today: Date): Streaks {
  const days = new Set<string>();
  for (const game of games) {
    if (game.status === "completed" && game.finishedAt !== null) {
      days.add(localDateKey(new Date(game.finishedAt)));
    }
  }

  let current = 0;
  let cursor = new Date(today);
  if (!days.has(localDateKey(cursor))) cursor = addDays(cursor, -1);
  while (days.has(localDateKey(cursor))) {
    current++;
    cursor = addDays(cursor, -1);
  }

  let best = 0;
  for (const key of days) {
    const [year, month, day] = key.split("-").map(Number) as [number, number, number];
    const start = new Date(year, month - 1, day);
    if (days.has(localDateKey(addDays(start, -1)))) continue;
    let length = 0;
    let walk = start;
    while (days.has(localDateKey(walk))) {
      length++;
      walk = addDays(walk, 1);
    }
    best = Math.max(best, length);
  }
  return { current, best: Math.max(best, current) };
}

/**
 * Completed count, best and average time and completion rate for one level. Times come from
 * completed games only; the rate compares them with all finished games (abandoned and solved
 * automatically included). Games in progress are ignored.
 */
export function levelStats(games: readonly GameRecord[], level: Level): LevelStats {
  const ofLevel = games.filter((game) => game.level === level);
  const finished = ofLevel.filter((game) => game.status !== "in_progress").length;
  const times = ofLevel.filter((game) => game.status === "completed").map((game) => game.elapsedMs);
  const completionPercent = finished === 0 ? null : Math.round((times.length / finished) * PERCENT);
  if (times.length === 0) return { completed: 0, bestMs: null, averageMs: null, completionPercent };
  const total = times.reduce((sum, ms) => sum + ms, 0);
  return {
    completed: times.length,
    bestMs: Math.min(...times),
    averageMs: Math.round(total / times.length),
    completionPercent,
  };
}

/**
 * Day streaks of the Daily alone: like {@link computeStreaks}, but only days with a completed
 * Daily puzzle count.
 *
 * @example
 * const { current } = dailyStreaks(Object.values(games), new Date());
 */
export function dailyStreaks(games: readonly GameRecord[], today: Date): Streaks {
  return computeStreaks(
    games.filter((game) => game.isDaily),
    today,
  );
}

/**
 * Whether a completed game is the fastest completed game of its level, strictly faster than every
 * other one. The first completed game of a level counts as a new best.
 */
export function isNewBestTime(games: readonly GameRecord[], game: GameRecord): boolean {
  if (game.status !== "completed") return false;
  return games.every(
    (other) =>
      other.id === game.id ||
      other.level !== game.level ||
      other.status !== "completed" ||
      other.elapsedMs > game.elapsedMs,
  );
}

/**
 * How many games were started on each of the last `days` local calendar days, today included, for
 * the history heatmap. Counts every game by its `createdAt`, whatever its status; days without a
 * game are included with a count of 0. Returns an empty list when `days` is not a positive integer.
 *
 * @param today - The current moment; its local date is the last day.
 * @param days - Number of days to cover, e.g. `HISTOGRAM_DAYS`.
 * @example
 * const bars = gamesPerDay(Object.values(games), new Date(), HISTOGRAM_DAYS);
 */
export function gamesPerDay(games: readonly GameRecord[], today: Date, days: number): DayCount[] {
  if (!Number.isInteger(days) || days < 1) return [];
  const counts = new Map<string, number>();
  for (let offset = days - 1; offset >= 0; offset--) {
    counts.set(localDateKey(addDays(today, -offset)), 0);
  }
  for (const game of games) {
    const key = localDateKey(new Date(game.createdAt));
    const count = counts.get(key);
    if (count !== undefined) counts.set(key, count + 1);
  }
  return [...counts].map(([dateKey, count]) => ({ dateKey, count }));
}

/**
 * The heatmap shade for a day with `count` started games: the count itself, capped at
 * `HEAT_LEVEL_MAX`. Anything that is not a non-negative integer is shaded as an empty day.
 *
 * @example
 * heatLevel(2); // 2
 * heatLevel(9); // 5
 */
export function heatLevel(count: number): HeatLevel {
  if (!Number.isInteger(count) || count < 0) return 0;
  return Math.min(count, HEAT_LEVEL_MAX) as HeatLevel;
}

/**
 * Lays out consecutive days, oldest first (as returned by {@link gamesPerDay}), as Monday-first
 * weeks for the history heatmap. Days before the first and after the last day of their week are
 * `null`. Returns no weeks when there are no days or any date key is not a real `YYYY-MM-DD` date.
 *
 * @example
 * const weeks = daysByWeek(gamesPerDay(games, new Date(), HISTOGRAM_DAYS));
 */
export function daysByWeek(days: readonly DayCount[]): WeekOfDays[] {
  const [first] = days;
  if (first === undefined || !days.every((day) => isDateKey(day.dateKey))) return [];

  const weeks: WeekOfDays[] = [];
  let week: WeekOfDays = Array.from({ length: weekdayIndex(first.dateKey) }, () => null);
  for (const day of days) {
    if (week.length === DAYS_PER_WEEK) {
      weeks.push(week);
      week = [];
    }
    week.push(day);
  }
  while (week.length < DAYS_PER_WEEK) week.push(null);
  weeks.push(week);

  return weeks;
}

/** Position of a valid `YYYY-MM-DD` date in its week, Monday 0 to Sunday 6. */
function weekdayIndex(dateKey: string): number {
  const [year = 0, month = 1, day = 1] = dateKey.split("-").map(Number);
  // Sunday is 0 in `getDay`; shift so the week starts on Monday.
  return (new Date(year, month - 1, day).getDay() + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK;
}
