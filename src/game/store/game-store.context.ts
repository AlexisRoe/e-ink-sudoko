import { createContext, useContext } from "react";
import { useStore } from "zustand";
import type { GameState, GameStore } from "@/game/store/game.store";

/** Provides the app's game store; the app sets it once, tests pass their own. */
export const GameStoreContext = createContext<GameStore | null>(null);

/**
 * The game store from context.
 * @throws {Error} when used outside a `GameStoreContext` provider (a wiring bug).
 */
export function useGameStoreApi(): GameStore {
  const store = useContext(GameStoreContext);
  if (!store) throw new Error("GameStoreContext is missing.");

  return store;
}

/**
 * Reads from the game store and re-renders when the selected value changes.
 *
 * @example
 * const game = useGameStore((state) => state.games[id]);
 */
export function useGameStore<T>(selector: (state: GameState) => T): T {
  return useStore(useGameStoreApi(), selector);
}
