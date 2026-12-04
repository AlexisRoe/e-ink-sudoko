import { createContext, useContext } from "react";
import type { PuzzleGenerator } from "@/sudoku/clients/puzzle-generator.client";
import type { PuzzleStockStore } from "@/sudoku/store/puzzle-stock.store";

/** Where new puzzles come from: the stock of pre-generated puzzles and the off-thread generator. */
export interface PuzzleSource {
  /** Pre-generated puzzles per level, used first so starting a game is instant. */
  stock: PuzzleStockStore;
  /** Generates puzzles off the main thread when the stock is empty. */
  generator: PuzzleGenerator;
}

/** Provides the app's puzzle source; the app sets it once, tests pass an in-process generator. */
export const PuzzleSourceContext = createContext<PuzzleSource | null>(null);

/**
 * The puzzle source from context.
 * @throws {Error} when used outside a `PuzzleSourceContext` provider (a wiring bug).
 */
export function usePuzzleSource(): PuzzleSource {
  const source = useContext(PuzzleSourceContext);
  if (!source) throw new Error("PuzzleSourceContext is missing.");

  return source;
}
