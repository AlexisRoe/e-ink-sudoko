import { describe, expect, it, vi } from "vitest";
import { KEY_VALUE_STORE } from "@/shared/constants/storage.constants";
import { openDatabase, transactionDone } from "@/shared/utils/indexed-db.utils";
import type { PuzzleGenerator } from "@/sudoku/clients/puzzle-generator.client";
import { LEVELS, STOCK_SIZE } from "@/sudoku/constants/sudoku.constants";
import { GenerationFailedError } from "@/sudoku/errors/sudoku.errors";
import { CLASSIC_SOLUTION, TWO_SOLUTION_PUZZLE } from "@/sudoku/fixtures/sudoku.fixtures";
import { generatePuzzle } from "@/sudoku/services/generator.service";
import {
  createPuzzleStockStore,
  obtainPuzzle,
  refillStock,
  STOCK_STORAGE_NAME,
} from "@/sudoku/store/puzzle-stock.store";

let dbCounter = 0;
const uniqueDb = () => `sudoblo-test-stock-${++dbCounter}`;

function inlineGenerator(): PuzzleGenerator & { calls: number } {
  const generator = {
    calls: 0,
    generate: async (level: (typeof LEVELS)[number], seed: number) => {
      generator.calls++;
      return generatePuzzle(level, seed);
    },
  };
  return generator;
}

async function reopen(dbName: string) {
  const store = createPuzzleStockStore({ dbName });
  await store.persist.rehydrate();
  return store;
}

async function flush(dbName: string) {
  const db = await openDatabase(dbName);
  await transactionDone(db.transaction(KEY_VALUE_STORE, "readwrite"));
}

describe("puzzle stock", () => {
  it("refills every level up to the stock size", async () => {
    const store = await reopen(uniqueDb());
    await refillStock(store, inlineGenerator());
    for (const level of LEVELS) {
      expect(store.getState().stock[level]).toHaveLength(STOCK_SIZE);
      for (const puzzle of store.getState().stock[level]) expect(puzzle.level).toBe(level);
    }
  });

  it("starts a new game from a filled stock without waiting for generation", async () => {
    const store = await reopen(uniqueDb());
    const stocked = generatePuzzle("expert", 5);
    store.getState().add(stocked);
    const generator = inlineGenerator();
    await expect(obtainPuzzle(store, generator, "expert")).resolves.toEqual(stocked);
    expect(generator.calls).toBe(0);
    expect(store.getState().stock.expert).toHaveLength(0);
  });

  it("generates on demand when the stock is empty", async () => {
    const store = await reopen(uniqueDb());
    const generator = inlineGenerator();
    const puzzle = await obtainPuzzle(store, generator, "beginner");
    expect(puzzle.level).toBe("beginner");
    expect(generator.calls).toBe(1);
  });

  it("never stocks more than the stock size", async () => {
    const store = await reopen(uniqueDb());
    for (let seed = 0; seed < STOCK_SIZE + 2; seed++) {
      store.getState().add(generatePuzzle("beginner", seed));
    }
    expect(store.getState().stock.beginner).toHaveLength(STOCK_SIZE);
  });

  it("stops refilling quietly when generation fails", async () => {
    const store = await reopen(uniqueDb());
    const failing: PuzzleGenerator = {
      generate: vi.fn(async () => {
        throw new GenerationFailedError("beginner");
      }),
    };
    await expect(refillStock(store, failing)).resolves.toBeUndefined();
    expect(failing.generate).toHaveBeenCalledTimes(1);
  });

  it("keeps the stock across restarts", async () => {
    const dbName = uniqueDb();
    const store = await reopen(dbName);
    const puzzle = generatePuzzle("medium", 3);
    store.getState().add(puzzle);
    await flush(dbName);
    expect((await reopen(dbName)).getState().stock.medium).toEqual([puzzle]);
  });

  it("drops invalid stored puzzles", async () => {
    const dbName = uniqueDb();
    const valid = generatePuzzle("beginner", 4);
    const db = await openDatabase(dbName);
    const transaction = db.transaction(KEY_VALUE_STORE, "readwrite");
    transaction.objectStore(KEY_VALUE_STORE).put(
      {
        state: {
          stock: {
            beginner: [
              valid,
              { ...valid, solution: "x" },
              { ...valid, puzzle: TWO_SOLUTION_PUZZLE, solution: CLASSIC_SOLUTION },
            ],
            medium: [{ ...valid }],
            expert: "nope",
          },
        },
        version: 1,
      },
      STOCK_STORAGE_NAME,
    );
    await transactionDone(transaction);
    const store = await reopen(dbName);
    expect(store.getState().stock).toEqual({ beginner: [valid], medium: [], expert: [] });
  });
});
