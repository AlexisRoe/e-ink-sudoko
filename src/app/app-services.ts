import type { AppServices } from "@/app/app.types";
import { createGameStore } from "@/game/game.store";
import { createSettingsStore } from "@/settings/settings.store";
import { requestPersistentStorage } from "@/shared/storage/indexed-db.utils";
import { useStorageStatus } from "@/shared/storage/storage-status.store";
import { createWorkerGenerator } from "@/sudoku/puzzle-generator.client";
import { createPuzzleStockStore } from "@/sudoku/puzzle-stock.store";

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
          new Worker(new URL("../sudoku/generator.worker.ts", import.meta.url), {
            type: "module",
          }),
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
