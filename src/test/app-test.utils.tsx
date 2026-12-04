import { act, type RenderHookResult, render, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { App } from "@/app/app.component";
import { loadAppServices } from "@/app/app-services";
import type { AppServices } from "@/app/types/app.types";
import { createGameStore } from "@/game/store/game.store";
import { GameStoreContext } from "@/game/store/game-store.context";
import type { GameRecord } from "@/game/types/game.types";
import { createSettingsStore } from "@/settings/store/settings.store";
import { SettingsStoreContext } from "@/settings/store/settings-store.context";
import type { Settings } from "@/settings/types/settings.types";
import { KEY_VALUE_STORE, RECORD_STORE } from "@/shared/constants/storage.constants";
import { HOME_ROUTE, useNavigation } from "@/shared/store/navigation.store";
import { openDatabase, transactionDone } from "@/shared/utils/indexed-db.utils";
import type { PuzzleGenerator } from "@/sudoku/clients/puzzle-generator.client";
import { generatePuzzle } from "@/sudoku/services/generator.service";
import { PuzzleSourceContext } from "@/sudoku/store/puzzle-source.context";
import { createPuzzleStockStore } from "@/sudoku/store/puzzle-stock.store";
import type { GeneratedPuzzle, Level } from "@/sudoku/types/sudoku.types";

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
  /** Games stored before the app starts; none by default. */
  games?: GameRecord[];
  /** Settings changed from the defaults before the app starts. */
  settings?: Partial<Settings>;
  /** Fill the puzzle stock up front so no background generation runs during the test. */
  fullStock?: boolean;
}

/** Loads the services like the app does and seeds the data and puzzle stock of the options. */
async function prepareServices(
  options: RenderAppOptions,
  services: ReturnType<typeof createTestServices>,
): Promise<void> {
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
}

/** Loads the services like the app does, seeds data, and renders the whole app. */
export async function renderApp(options: RenderAppOptions = {}, services = createTestServices()) {
  await prepareServices(options, services);
  let result: ReturnType<typeof render> | undefined;
  await act(async () => {
    result = render(<App services={services} />);
  });
  return { ...(result as ReturnType<typeof render>), services };
}

/**
 * Renders a hook inside the app's providers on loaded, seeded test services, for hook tests that
 * need the real stores.
 *
 * @example
 * const { result } = await renderAppHook(() => useHome(), { games: [makeGame()] });
 */
export async function renderAppHook<T>(
  hook: () => T,
  options: RenderAppOptions = {},
  services = createTestServices(),
): Promise<RenderHookResult<T, unknown> & { services: ReturnType<typeof createTestServices> }> {
  await prepareServices(options, services);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SettingsStoreContext value={services.settings}>
      <GameStoreContext value={services.games}>
        <PuzzleSourceContext value={services.puzzles}>{children}</PuzzleSourceContext>
      </GameStoreContext>
    </SettingsStoreContext>
  );
  let result: RenderHookResult<T, unknown> | undefined;
  await act(async () => {
    result = renderHook(hook, { wrapper });
  });
  return { ...(result as RenderHookResult<T, unknown>), services };
}

/** Waits until every queued IndexedDB write of a test database has committed. */
export async function flushWrites(dbName: string): Promise<void> {
  const db = await openDatabase(dbName);
  await transactionDone(db.transaction([RECORD_STORE, KEY_VALUE_STORE], "readwrite"));
}
