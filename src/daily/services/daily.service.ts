import type { DailyStatus } from "@/daily/types/daily.types";
import type { GameRecord } from "@/game/types/game.types";
import type { Level } from "@/sudoku/types/sudoku.types";
import { hashToSeed } from "@/sudoku/utils/prng.utils";

/**
 * The generator seed of the daily puzzle for a local date. The same date gives the same seed (and
 * thus the same puzzle) on every device; different dates give different seeds.
 *
 * @param dateKey - Local date as `YYYY-MM-DD`.
 */
export function dailySeed(dateKey: string): number {
  return hashToSeed(`sudoblo:daily:${dateKey}`);
}

/** All games played for the Daily of a date (restarts after abandoning included). */
export function dailyGamesFor(games: readonly GameRecord[], dateKey: string): GameRecord[] {
  return games.filter((game) => game.isDaily && game.dailyDate === dateKey);
}

/**
 * Status of a date's Daily: `completed` once any attempt was completed (it can be completed only
 * once per day), `solved` once an attempt was solved automatically (its solution is known, so it is
 * done for the day too), `in_progress` while an attempt is open, otherwise `not_started` (also after
 * an abandoned attempt, which may be restarted).
 */
export function dailyStatus(games: readonly GameRecord[], dateKey: string): DailyStatus {
  const attempts = dailyGamesFor(games, dateKey);
  if (attempts.some((game) => game.status === "completed")) return "completed";
  if (attempts.some((game) => game.status === "auto_solved")) return "solved";
  if (attempts.some((game) => game.status === "in_progress")) return "in_progress";
  return "not_started";
}

/** The open attempt at a date's Daily, to continue it; `null` if there is none. */
export function openDailyGame(games: readonly GameRecord[], dateKey: string): GameRecord | null {
  return dailyGamesFor(games, dateKey).find((game) => game.status === "in_progress") ?? null;
}

/**
 * The level of a date's Daily as the home screen shows it: the level of the completed attempt, else
 * of the automatically solved one, else of the open attempt, else `preferred` (the "Daily level" setting) for a Daily not started yet.
 * Changing the setting therefore never changes a Daily that is already under way or done.
 */
export function dailyLevel(games: readonly GameRecord[], dateKey: string, preferred: Level): Level {
  const attempts = dailyGamesFor(games, dateKey);
  const attempt =
    attempts.find((game) => game.status === "completed") ??
    attempts.find((game) => game.status === "auto_solved") ??
    attempts.find((game) => game.status === "in_progress");
  return attempt?.level ?? preferred;
}
