import { useCallback, useState } from "react";
import { dailySeed, dailyStatus, openDailyGame } from "@/daily/daily.service";
import type { DailyStatus } from "@/daily/daily.types";
import { createGame } from "@/game/game.service";
import { useGameStore, useGameStoreApi } from "@/game/game-store.context";
import { useSettingsStoreApi } from "@/settings/settings-store.context";
import { useNavigation } from "@/shared/navigation/navigation.store";
import { localDateKey } from "@/shared/utils/date.utils";
import { usePuzzleSource } from "@/sudoku/puzzle-source.context";
import { DAILY_LEVEL } from "@/sudoku/sudoku.constants";

/** What {@link useDaily} returns. */
export interface UseDailyReturn {
  /** Today's local date, `YYYY-MM-DD`. */
  dateKey: string;
  status: DailyStatus;
  /**
   * Opens today's Daily: continues the open attempt, or generates today's puzzle (the same on every
   * device) and starts it. Does nothing once today's Daily is completed. Resolves `false` when the
   * puzzle could not be generated.
   */
  playDaily: () => Promise<boolean>;
  /** Whether today's puzzle is being generated. */
  preparing: boolean;
  /** Whether the last attempt to start it failed. */
  failed: boolean;
}

/**
 * Today's Daily puzzle: its status for the home screen and the action to play it. "Today" follows
 * the device's local calendar and is read on every render (a render always follows user input).
 *
 * @param now - Current time; injectable for tests. Defaults to `Date.now()`.
 */
export function useDaily(now: () => number = Date.now): UseDailyReturn {
  const games = useGameStoreApi();
  const settings = useSettingsStoreApi();
  const { generator } = usePuzzleSource();
  const navigate = useNavigation((state) => state.navigate);
  const [preparing, setPreparing] = useState(false);
  const [failed, setFailed] = useState(false);
  const dateKey = localDateKey(new Date(now()));
  const status = useGameStore((state) => dailyStatus(Object.values(state.games), dateKey));

  const playDaily = useCallback(async () => {
    const all = Object.values(games.getState().games);
    if (dailyStatus(all, dateKey) === "completed") return false;

    const open = openDailyGame(all, dateKey);

    if (open) {
      navigate({ name: "game", gameId: open.id });
      return true;
    }

    setFailed(false);
    setPreparing(true);

    try {
      const generated = await generator.generate(DAILY_LEVEL, dailySeed(dateKey));
      const game = createGame({
        id: crypto.randomUUID(),
        generated,
        dailyDate: dateKey,
        settings: settings.getState().settings,
        now: now(),
      });
      games.getState().addGame(game);
      navigate({ name: "game", gameId: game.id });
      return true;
    } catch {
      setFailed(true);
      return false;
    } finally {
      setPreparing(false);
    }
  }, [games, settings, generator, navigate, dateKey, now]);

  return { dateKey, status, playDaily, preparing, failed };
}
