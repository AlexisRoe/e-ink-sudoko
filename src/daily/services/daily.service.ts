import { DAILY_GRACE_DAYS, DAILY_SEED_ATTEMPTS } from "@/daily/constants/daily.constants";
import type { DailyStatus } from "@/daily/types/daily.types";
import type { GameRecord } from "@/game/types/game.types";
import { addDays, localDateKey } from "@/shared/utils/date.utils";
import type { Level } from "@/sudoku/types/sudoku.types";
import { hashToSeed } from "@/sudoku/utils/prng.utils";

/**
 * The generator seed of the daily puzzle for a local date. The same date (and attempt) gives the
 * same seed on every device; different dates give different seeds. The puzzle also depends on the
 * level, which comes from each device's "Daily level" setting: devices share a Daily only when they
 * play it at the same level.
 *
 * @param dateKey - Local date as `YYYY-MM-DD`.
 * @param attempt - Which of the day's seeds, from `0` (the Daily) up to `DAILY_SEED_ATTEMPTS - 1`
 *   (fallbacks for when generation from the earlier seeds fails). Defaults to `0`.
 * @throws {RangeError} when `attempt` is not an integer in that range.
 * @example
 * const seed = dailySeed("2026-12-04"); // today's Daily
 * const fallback = dailySeed("2026-12-04", 1); // if the first one cannot be generated
 */
export function dailySeed(dateKey: string, attempt = 0): number {
  if (!Number.isInteger(attempt) || attempt < 0 || attempt >= DAILY_SEED_ATTEMPTS) {
    throw new RangeError(`Daily seed attempt must be 0 to ${DAILY_SEED_ATTEMPTS - 1}.`);
  }
  // The first seed keeps its original form, so Dailies started before fallbacks existed are unchanged.
  const suffix = attempt === 0 ? "" : `:${attempt}`;
  // The app's former name stays in the seed: changing it would change the puzzle of every Daily.
  return hashToSeed(`sudoblo:daily:${dateKey}${suffix}`);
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

/**
 * Whether a Daily dated `dailyDate` may no longer stay open on `todayKey`: its date lies more than
 * `DAILY_GRACE_DAYS` before today. Yesterday's and today's dates (and later ones) are still open.
 * Use it to close Dailies at startup and when importing a backup.
 *
 * @param dailyDate - The Daily's local date as `YYYY-MM-DD`.
 * @param todayKey - Today's local date as `YYYY-MM-DD`.
 * @example
 * isDailyDateClosed("2026-12-02", "2026-12-04"); // true
 * isDailyDateClosed("2026-12-03", "2026-12-04"); // false
 */
export function isDailyDateClosed(dailyDate: string, todayKey: string): boolean {
  const [year, month, day] = todayKey.split("-").map(Number);
  const lastOpenDay = localDateKey(
    addDays(new Date(year ?? 0, (month ?? 1) - 1, day ?? 1), -DAILY_GRACE_DAYS),
  );
  // `YYYY-MM-DD` keys sort like the dates they stand for.
  return dailyDate < lastOpenDay;
}

/**
 * Whether a game is a Daily left unfinished for longer than `DAILY_GRACE_DAYS` after its date, so
 * it should be closed as abandoned: it can no longer count for its day, it would otherwise take
 * over "Continue", and every startup re-validates open games. Yesterday's Daily is not stale yet.
 * Finished games, regular games and Dailies dated today or later are never stale.
 *
 * @param todayKey - Today's local date as `YYYY-MM-DD`.
 * @example
 * isStaleDaily(game, "2026-12-04"); // true for an open Daily of 2026-12-02 or earlier
 */
export function isStaleDaily(game: GameRecord, todayKey: string): boolean {
  if (!game.isDaily || game.status !== "in_progress" || game.dailyDate === null) return false;
  return isDailyDateClosed(game.dailyDate, todayKey);
}
