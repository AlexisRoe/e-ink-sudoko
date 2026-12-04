import type { GameRecord } from "@/game/types/game.types";
import { addDays, localDateKey } from "@/shared/utils/date.utils";
import type { DayCount, LevelStats, Streaks } from "@/stats/types/stats.types";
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

/** Completed count, best and average time for one level. Abandoned and unfinished games are ignored. */
export function levelStats(games: readonly GameRecord[], level: Level): LevelStats {
  const times = games
    .filter((game) => game.level === level && game.status === "completed")
    .map((game) => game.elapsedMs);
  if (times.length === 0) return { completed: 0, bestMs: null, averageMs: null };
  const total = times.reduce((sum, ms) => sum + ms, 0);
  return {
    completed: times.length,
    bestMs: Math.min(...times),
    averageMs: Math.round(total / times.length),
  };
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
 * the history histogram. Counts every game by its `createdAt`, whatever its status; days without a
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
