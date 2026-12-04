import { act, render } from "@testing-library/react";
import { App } from "@/app/app.component";
import type { AppServices } from "@/app/app.types";
import { loadAppServices } from "@/app/app-services";
import { createGameStore } from "@/game/game.store";
import type { GameRecord } from "@/game/game.types";
import { createSettingsStore } from "@/settings/settings.store";
import type { Settings } from "@/settings/settings.types";
import { HOME_ROUTE, useNavigation } from "@/shared/navigation/navigation.store";
import { openDatabase, transactionDone } from "@/shared/storage/indexed-db.utils";
import { KEY_VALUE_STORE, RECORD_STORE } from "@/shared/storage/storage.constants";
import { generatePuzzle } from "@/sudoku/generator.service";
import type { PuzzleGenerator } from "@/sudoku/puzzle-generator.client";
import { createPuzzleStockStore } from "@/sudoku/puzzle-stock.store";
import type { GeneratedPuzzle, Level } from "@/sudoku/sudoku.types";

let dbCounter = 0;
const cache = new Map<string, GeneratedPuzzle>();

/**
 * An in-process stand-in for the generator worker (the system boundary): real engine, real puzzles,
 * a few seeds cached so tests stay fast. Counts calls for assertions.
 */
export function createTestGenerator(): PuzzleGenerator & { calls: Level[] } {
  const calls: Level[] = [];
  return {
    calls,
    generate: async (level, seed) => {
      calls.push(level);
      const key = `${level}:${seed % 4}`;
      let puzzle = cache.get(key);
      if (!puzzle) {
        puzzle = generatePuzzle(level, seed % 4);
        cache.set(key, puzzle);
      }
      return { ...puzzle, seed };
    },
  };
}

/** Real stores on a fresh, isolated fake IndexedDB database, plus the test generator. */
export function createTestServices(dbName = `sudoblo-ui-test-${++dbCounter}`): AppServices & {
  dbName: string;
  generator: ReturnType<typeof createTestGenerator>;
} {
  const generator = createTestGenerator();
  return {
    dbName,
    generator,
    games: createGameStore({ dbName }),
    settings: createSettingsStore({ dbName }),
    puzzles: { stock: createPuzzleStockStore({ dbName }), generator },
  };
}

/** Options of {@link renderApp}. */
export interface RenderAppOptions {
  games?: GameRecord[];
  settings?: Partial<Settings>;
  /** Fill the puzzle stock up front so no background generation runs during the test. */
  fullStock?: boolean;
}

/** Loads the services like the app does, seeds data, and renders the whole app. */
export async function renderApp(options: RenderAppOptions = {}, services = createTestServices()) {
  await loadAppServices(services);
  if (options.games) services.games.getState().replaceGames(options.games);
  if (options.settings) {
    services.settings
      .getState()
      .replaceSettings({ ...services.settings.getState().settings, ...options.settings });
  }
  if (options.fullStock !== false) {
    for (const level of ["beginner", "medium", "expert"] as const) {
      for (let seed = 0; seed < 3; seed++) {
        services.puzzles.stock.getState().add(await services.generator.generate(level, seed));
      }
    }
    services.generator.calls.length = 0;
  }
  // Every launch starts at home, like the real app.
  useNavigation.setState({ route: HOME_ROUTE });
  let result: ReturnType<typeof render> | undefined;
  await act(async () => {
    result = render(<App services={services} />);
  });
  return { ...(result as ReturnType<typeof render>), services };
}

/** Waits until every queued IndexedDB write of a test database has committed. */
export async function flushWrites(dbName: string): Promise<void> {
  const db = await openDatabase(dbName);
  await transactionDone(db.transaction([RECORD_STORE, KEY_VALUE_STORE], "readwrite"));
}
