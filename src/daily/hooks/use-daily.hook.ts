import { useCallback, useEffect, useState } from "react";
import { DAILY_SEED_ATTEMPTS } from "@/daily/constants/daily.constants";
import { dailyLevel, dailySeed, dailyStatus, openDailyGame } from "@/daily/services/daily.service";
import type { DailyStatus } from "@/daily/types/daily.types";
import { createGame } from "@/game/services/game.service";
import { useGameStore, useGameStoreApi } from "@/game/store/game-store.context";
import { useSettingsStore, useSettingsStoreApi } from "@/settings/store/settings-store.context";
import { useNavigation } from "@/shared/store/navigation.store";
import { localDateKey, msUntilNextLocalDay } from "@/shared/utils/date.utils";
import { usePuzzleSource } from "@/sudoku/store/puzzle-source.context";
import type { GeneratedPuzzle, Level } from "@/sudoku/types/sudoku.types";

/** What {@link useDaily} returns. */
export interface UseDailyReturn {
  /** Today's local date, `YYYY-MM-DD`. */
  dateKey: string;
  /** Where today's Daily stands; decides the home screen's button and text. */
  status: DailyStatus;
  /** Level of today's Daily: the started attempt's level, else the "Daily level" setting. */
  level: Level;
  /**
   * Opens the Daily of the day it is called (not of the last render): continues the open attempt,
   * or generates the day's puzzle at this device's "Daily level" setting and starts it. Devices
   * share the puzzle only at the same level. When a seed cannot be generated, the day's next seed
   * is tried (`DAILY_SEED_ATTEMPTS` in all). Does nothing once the Daily is completed or solved
   * automatically. Resolves `false` when no seed could be generated.
   */
  playDaily: () => Promise<boolean>;
  /** Whether today's puzzle is being generated. */
  preparing: boolean;
  /** Whether the last attempt to start it failed. */
  failed: boolean;
}

/**
 * Today's Daily puzzle: its status for the home screen and the action to play it. "Today" follows
 * the device's local calendar. It moves on at local midnight and when the app becomes visible
 * again, re-rendering only when the date actually changed (one e-ink refresh a day at most).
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
  const [dateKey, setDateKey] = useState(() => localDateKey(new Date(now())));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => setDateKey(localDateKey(new Date(now())));
    const scheduleMidnight = () => {
      timer = setTimeout(
        () => {
          refresh();
          scheduleMidnight();
        },
        msUntilNextLocalDay(new Date(now())),
      );
    };
    // A sleeping device delays timers, so waking up checks the date as well.
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") refresh();
    };
    scheduleMidnight();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [now]);

  const status = useGameStore((state) => dailyStatus(Object.values(state.games), dateKey));
  const preferredLevel = useSettingsStore((state) => state.settings.dailyLevel);
  const level = useGameStore((state) =>
    dailyLevel(Object.values(state.games), dateKey, preferredLevel),
  );

  /** Generates the day's puzzle from its first seed that works; rejects when none does. */
  const generateDaily = useCallback(
    async (level: Level, day: string): Promise<GeneratedPuzzle> => {
      let lastError: unknown;
      for (let attempt = 0; attempt < DAILY_SEED_ATTEMPTS; attempt++) {
        try {
          return await generator.generate(level, dailySeed(day, attempt));
        } catch (error) {
          lastError = error;
        }
      }
      throw lastError;
    },
    [generator],
  );

  const playDaily = useCallback(async () => {
    const today = localDateKey(new Date(now()));
    setDateKey(today);
    const all = Object.values(games.getState().games);
    const current = dailyStatus(all, today);
    if (current === "completed" || current === "solved") return false;

    const open = openDailyGame(all, today);

    if (open) {
      navigate({ name: "game", gameId: open.id });
      return true;
    }

    setFailed(false);
    setPreparing(true);

    try {
      const generated = await generateDaily(settings.getState().settings.dailyLevel, today);
      const game = createGame({
        id: crypto.randomUUID(),
        generated,
        dailyDate: today,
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
  }, [games, settings, navigate, generateDaily, now]);

  return { dateKey, status, level, playDaily, preparing, failed };
}
