import { GENERATOR_STALL_TIMEOUT_MS } from "@/app/config/generator.config";
import type { AppServices } from "@/app/types/app.types";
import { isStaleDaily } from "@/daily/services/daily.service";
import { abandonGame } from "@/game/services/game.service";
import { createGameStore } from "@/game/store/game.store";
import { createSettingsStore } from "@/settings/store/settings.store";
import { useStorageStatus } from "@/shared/store/storage-status.store";
import { localDateKey } from "@/shared/utils/date.utils";
import { requestPersistentStorage } from "@/shared/utils/indexed-db.utils";
import { createWorkerGenerator } from "@/sudoku/clients/puzzle-generator.client";
import { createPuzzleStockStore } from "@/sudoku/store/puzzle-stock.store";

/**
 * Creates the app's real services: stores persisted to IndexedDB (save failures are reported to the
 * player) and the generator running in a Web Worker.
 */
export function createAppServices(): AppServices {
  const onError = () => useStorageStatus.getState().reportSaveFailure();

  return {
    games: createGameStore({ onError }),
    settings: createSettingsStore({ onError }),
    puzzles: {
      stock: createPuzzleStockStore({ onError }),
      generator: createWorkerGenerator(
        () =>
          new Worker(new URL("../sudoku/workers/generator.worker.ts", import.meta.url), {
            type: "module",
          }),
        { stallTimeoutMs: GENERATOR_STALL_TIMEOUT_MS },
      ),
    },
  };
}

/**
 * Loads all persisted data before the first render, and asks the browser to keep it. Never rejects:
 * a store that cannot be loaded starts empty and the app still runs.
 */
export async function loadAppServices(services: AppServices): Promise<void> {
  void requestPersistentStorage();

  await Promise.allSettled([
    services.games.persist.rehydrate(),
    services.settings.persist.rehydrate(),
    services.puzzles.stock.persist.rehydrate(),
  ]);
}

/**
 * Closes Dailies left unfinished for more than a day after their date (see `isStaleDaily`) by
 * marking them abandoned, finished `now`; their board and play time stay as they were. Run once at
 * startup, after {@link loadAppServices}. Yesterday's Daily and all other games are untouched.
 *
 * @param now - Current time, Unix ms; "today" follows the device's local calendar.
 * @example
 * await loadAppServices(services);
 * closeStaleDailies(services, Date.now());
 */
export function closeStaleDailies(services: AppServices, now: number): void {
  const today = localDateKey(new Date(now));
  const { games, updateGame } = services.games.getState();
  for (const game of Object.values(games)) {
    if (isStaleDaily(game, today)) updateGame(game.id, (g) => abandonGame(g, now));
  }
}
