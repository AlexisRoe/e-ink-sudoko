import { RECENT_RESULTS_COUNT } from "@/game/constants/game.constants";
import type { GameRecord } from "@/game/types/game.types";
import type { Level } from "@/sudoku/types/sudoku.types";

/** All games, keyed by id, as the game store holds them. */
type Games = Readonly<Record<string, GameRecord>>;

/**
 * The game "Continue" resumes: the unfinished game played most recently (daily or regular), or
 * `null` when every game is finished.
 */
export function latestUnfinishedGame(games: Games): GameRecord | null {
  let latest: GameRecord | null = null;

  for (const game of Object.values(games)) {
    if (game.status === "in_progress" && (!latest || game.updatedAt > latest.updatedAt)) {
      latest = game;
    }
  }

  return latest;
}

/**
 * The unfinished regular (non-daily) game, which starting a new game would abandon. Daily puzzles
 * are kept separately so a new regular game never throws away today's Daily.
 */
export function unfinishedRegularGames(games: Games): GameRecord[] {
  return Object.values(games).filter((game) => game.status === "in_progress" && !game.isDaily);
}

/** Finished games (completed or abandoned), most recently finished first, at most `limit`. */
export function recentResults(games: Games, limit: number = RECENT_RESULTS_COUNT): GameRecord[] {
  return Object.values(games)
    .filter((game) => game.status !== "in_progress")
    .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0))
    .slice(0, limit);
}

/** Every game, newest started first, optionally only one level (for the history screen). */
export function gamesNewestFirst(games: Games, level: Level | null = null): GameRecord[] {
  return Object.values(games)
    .filter((game) => level === null || game.level === level)
    .sort((a, b) => b.createdAt - a.createdAt);
}
