import { createContext, useContext } from "react";
import type { PuzzleGenerator } from "@/sudoku/puzzle-generator.client";
import type { PuzzleStockStore } from "@/sudoku/puzzle-stock.store";

/** Where new puzzles come from: the stock of pre-generated puzzles and the off-thread generator. */
export interface PuzzleSource {
  stock: PuzzleStockStore;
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
