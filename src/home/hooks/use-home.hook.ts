import { useState } from "react";
import { useDaily } from "@/daily/hooks/use-daily.hook";
import { useStartGame } from "@/game/hooks/use-start-game.hook";
import { placedCount } from "@/game/services/game.service";
import { useGameStore } from "@/game/store/game-store.context";
import type { GameRecord } from "@/game/types/game.types";
import { latestUnfinishedGame, recentResults } from "@/game/utils/game-list.utils";
import {
  DAILY_STATUS_TEXT,
  HOME_DATE_FORMAT,
  HOME_DATE_LOCALE,
} from "@/home/constants/home.constants";
import type { ContinueCard, DailyCard } from "@/home/types/home.types";
import { useNavigate } from "@/shared/hooks/use-navigate.hook";
import { computeStreaks, dailyStreaks } from "@/stats/services/stats.service";
import type { Streaks } from "@/stats/types/stats.types";
import { CELL_COUNT, LEVEL_LABELS } from "@/sudoku/constants/sudoku.constants";
import type { Level } from "@/sudoku/types/sudoku.types";

/** What {@link useHome} returns. */
export interface UseHomeReturn {
  /** Today's date in the header, e.g. "Friday, 4 December 2026". */
  dateLabel: string;
  /** Current and best day streaks. */
  streaks: Streaks;
  /** Current run of days with a completed Daily. */
  dailyStreak: number;
  /** The game "Continue" resumes; `null` when every game is finished. */
  continueGame: ContinueCard | null;
  /** Today's Daily. */
  daily: DailyCard;
  /** Finished games, most recently finished first (at most `RECENT_RESULTS_COUNT`). */
  results: readonly GameRecord[];
  /**
   * Starts a new game of the level, or asks for confirmation first (sets `confirmLevel`) when an
   * unfinished regular game would be abandoned.
   */
  chooseLevel: (level: Level) => void;
  /** Level waiting for the player to confirm abandoning the unfinished game; `null` when none. */
  confirmLevel: Level | null;
  /** Confirms: starts the game of `confirmLevel`, abandoning the unfinished game. */
  confirmNewGame: () => void;
  /** Cancels the pending new game; nothing changes. */
  cancelNewGame: () => void;
  /** Whether a new puzzle is being prepared because the stock was empty. */
  preparing: boolean;
  /** Whether the last attempt to start a new game failed. */
  failed: boolean;
  /** Shows the history screen. */
  openHistory: () => void;
  /** Shows the settings; Back returns home. */
  openSettings: () => void;
  /** Shows How to play; Back returns home. */
  openHowToPlay: () => void;
}

/**
 * Everything the home screen shows and does: date, streaks, the game to continue, today's Daily,
 * recent results, new games by level (with confirmation before abandoning an unfinished game) and
 * navigation. Read on every render, so "today" follows the device's local calendar.
 *
 * @param now - Current time; injectable for tests. Defaults to `Date.now()`.
 * @example
 * const home = useHome();
 * <Button onClick={() => home.chooseLevel("medium")}>Medium</Button>
 */
export function useHome(now: () => number = Date.now): UseHomeReturn {
  const games = useGameStore((state) => state.games);
  const navigate = useNavigate();
  const { needsConfirmation, startGame, preparing, failed } = useStartGame();
  const daily = useDaily(now);
  const [confirmLevel, setConfirmLevel] = useState<Level | null>(null);

  const today = new Date(now());
  const unfinished = latestUnfinishedGame(games);
  const dailyDone = daily.status === "completed" || daily.status === "solved";

  return {
    dateLabel: today.toLocaleDateString(HOME_DATE_LOCALE, HOME_DATE_FORMAT),
    streaks: computeStreaks(Object.values(games), today),
    dailyStreak: dailyStreaks(Object.values(games), today).current,
    continueGame: unfinished && {
      text: `${unfinished.isDaily ? "Daily · " : ""}${LEVEL_LABELS[unfinished.level]} · ${placedCount(unfinished)}/${CELL_COUNT}`,
      open: () => navigate({ name: "game", gameId: unfinished.id }),
    },
    daily: {
      text: `${LEVEL_LABELS[daily.level]} · ${DAILY_STATUS_TEXT[daily.status]}`,
      buttonLabel: dailyDone ? "Done" : daily.status === "in_progress" ? "Continue" : "Play",
      disabled: dailyDone || daily.preparing,
      failed: daily.failed,
      play: () => void daily.playDaily(),
    },
    results: recentResults(games),
    chooseLevel: (level) => {
      if (needsConfirmation) setConfirmLevel(level);
      else void startGame(level);
    },
    confirmLevel,
    confirmNewGame: () => {
      setConfirmLevel(null);
      if (confirmLevel) void startGame(confirmLevel);
    },
    cancelNewGame: () => setConfirmLevel(null),
    preparing,
    failed,
    openHistory: () => navigate({ name: "history" }),
    openSettings: () => navigate({ name: "settings", returnTo: { name: "home" } }),
    openHowToPlay: () => navigate({ name: "how-to-play", returnTo: { name: "home" } }),
  };
}
