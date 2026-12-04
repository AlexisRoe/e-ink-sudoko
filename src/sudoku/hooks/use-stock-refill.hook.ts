import { useCallback } from "react";
import { type PuzzleSource, usePuzzleSource } from "@/sudoku/store/puzzle-source.context";
import { refillStock } from "@/sudoku/store/puzzle-stock.store";

const running = new WeakMap<PuzzleSource["stock"], Promise<void>>();

/**
 * Starts filling the puzzle stock in the background (in the generator worker). Calling it while a
 * refill is running joins that refill instead of starting a second one.
 *
 * @example
 * const refill = useStockRefill();
 * useEffect(() => void refill(), [refill]);
 */
export function useStockRefill(): () => Promise<void> {
  const { stock, generator } = usePuzzleSource();

  return useCallback(() => {
    const current = running.get(stock);
    if (current) return current;

    const refill = refillStock(stock, generator).finally(() => running.delete(stock));
    running.set(stock, refill);

    return refill;
  }, [stock, generator]);
}
