import { createStore } from "zustand";
import { persist } from "zustand/middleware";
import { GAMES_STORAGE_NAME } from "@/game/constants/game.constants";
import { migrateGameRecord, parseGameRecord } from "@/game/schema/game.schema";
import type { GameRecord } from "@/game/types/game.types";
import { SCHEMA_VERSION } from "@/shared/constants/storage.constants";
import {
  createRecordStorage,
  type IndexedDbStorageOptions,
} from "@/shared/utils/persist-storage.utils";

/** All games ever started, keyed by id, and the actions that change them. */
export interface GameState {
  /** Every game, keyed by its id. */
  games: Readonly<Record<string, GameRecord>>;
  /** Adds a new game (or overwrites one with the same id). */
  addGame: (game: GameRecord) => void;
  /**
   * Changes one game through a pure update (usually a `game.service` function). Nothing happens,
   * and nothing is saved, when the game does not exist or the update returns the same object.
   */
  updateGame: (id: string, update: (game: GameRecord) => GameRecord) => void;
  /** Replaces every game at once (data import). */
  replaceGames: (games: readonly GameRecord[]) => void;
}

/** The persisted part of the game store. */
interface PersistedGames {
  /** Every game, keyed by its id; saved one row per game. */
  games: Readonly<Record<string, GameRecord>>;
}

/** A game store with its persistence API (`store.persist.rehydrate()` loads saved games). */
export type GameStore = ReturnType<typeof createGameStore>;

/**
 * Keeps only records that pass validation, keyed by their own id. Invalid records are skipped so
 * one corrupted game never prevents the app from starting.
 */
export function validGames(candidates: readonly unknown[]): Record<string, GameRecord> {
  const games: Record<string, GameRecord> = {};

  for (const candidate of candidates) {
    const game = parseGameRecord(candidate);
    if (game) games[game.id] = game;
  }

  return games;
}

/**
 * Creates the store of all games, persisted to IndexedDB with one row per game, so the autosave
 * after every move only writes the game that changed. Saved games are validated on load and invalid
 * ones skipped. Loading happens when the app calls `store.persist.rehydrate()`.
 *
 * @example
 * const store = createGameStore({ onError: () => notify("Progress could not be saved.") });
 * await store.persist.rehydrate();
 * store.getState().updateGame(id, (game) => placeNumber(game, cell, 5, options, Date.now()));
 */
export function createGameStore(options: IndexedDbStorageOptions = {}) {
  return createStore<GameState>()(
    persist(
      (set) => ({
        games: {},
        addGame: (game) => set((state) => ({ games: { ...state.games, [game.id]: game } })),
        updateGame: (id, update) =>
          set((state) => {
            const game = state.games[id];
            if (!game) return state;
            const next = update(game);
            if (next === game) return state;
            return { games: { ...state.games, [id]: next } };
          }),
        replaceGames: (games) =>
          set({ games: Object.fromEntries(games.map((game) => [game.id, game])) }),
      }),
      {
        name: GAMES_STORAGE_NAME,
        storage: createRecordStorage<PersistedGames, GameRecord>({
          ...options,
          toRecords: (state) => state.games,
          // Raw, unvalidated rows travel to `merge` below, which validates every one of them.
          fromRows: (rows) => ({ games: rows as unknown as Record<string, GameRecord> }),
        }),
        version: SCHEMA_VERSION,
        skipHydration: true,
        partialize: (state): PersistedGames => ({ games: state.games }),
        migrate: (persisted, version) => {
          const rows = (persisted as { games?: unknown } | null)?.games;
          if (!Array.isArray(rows)) return persisted as PersistedGames;
          return {
            games: rows.map((row) => migrateGameRecord(row, version)),
          } as unknown as PersistedGames;
        },
        merge: (persisted, current) => {
          const rows = (persisted as { games?: unknown } | null)?.games;
          if (!Array.isArray(rows)) return current;
          return { ...current, games: validGames(rows) };
        },
      },
    ),
  );
}
