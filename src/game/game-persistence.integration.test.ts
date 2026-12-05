import { describe, expect, it, vi } from "vitest";
import { makeCompletedGame, makeGame, TEST_NOW } from "@/game/fixtures/game.fixtures";
import { addElapsed, placeNumber, takeHint, toggleNote } from "@/game/services/game.service";
import { createGameStore } from "@/game/store/game.store";
import { DEFAULT_SETTINGS } from "@/settings/constants/settings.constants";
import {
  KEY_VALUE_STORE,
  RECORD_STORE,
  SCHEMA_VERSION,
} from "@/shared/constants/storage.constants";
import { openDatabase, requestResult, transactionDone } from "@/shared/utils/indexed-db.utils";

let dbCounter = 0;
const uniqueDb = () => `sudoblo-test-games-${++dbCounter}`;

/** Waits until queued IndexedDB writes have committed. */
async function flushWrites(dbName: string): Promise<void> {
  const db = await openDatabase(dbName);
  await transactionDone(db.transaction(RECORD_STORE, "readwrite"));
}

async function reopen(dbName: string) {
  const store = createGameStore({ dbName });
  await store.persist.rehydrate();
  return store;
}

describe("game persistence (IndexedDB)", () => {
  it("restores the exact board, notes, undo history and elapsed time after a restart", async () => {
    const dbName = uniqueDb();
    const store = await reopen(dbName);
    const game = makeGame();
    store.getState().addGame(game);
    store.getState().updateGame(game.id, (g) => toggleNote(g, 3, 4, TEST_NOW));
    store
      .getState()
      .updateGame(game.id, (g) => placeNumber(g, 2, 4, { autoRemoveNotes: true }, TEST_NOW));
    store.getState().updateGame(game.id, (g) => takeHint(g, DEFAULT_SETTINGS, TEST_NOW).game);
    store.getState().updateGame(game.id, (g) => addElapsed(g, 42_000, TEST_NOW + 1));
    const saved = store.getState().games[game.id];
    await flushWrites(dbName);

    const restarted = await reopen(dbName);
    expect(restarted.getState().games[game.id]).toEqual(saved);
  });

  it("autosaves after every move", async () => {
    const dbName = uniqueDb();
    const store = await reopen(dbName);
    const game = makeGame();
    store.getState().addGame(game);
    for (const cell of [2, 3, 5]) {
      store.getState().updateGame(game.id, (g) => toggleNote(g, cell, 1, TEST_NOW));
      await flushWrites(dbName);
      const restarted = await reopen(dbName);
      expect(restarted.getState().games[game.id]?.notes[cell]).toBe(1);
    }
  });

  it("writes only the game that changed", async () => {
    const dbName = uniqueDb();
    const store = await reopen(dbName);
    const games = [makeGame(), makeGame(), makeCompletedGame()];
    for (const game of games) store.getState().addGame(game);
    await flushWrites(dbName);

    const putSpy = vi.spyOn(IDBObjectStore.prototype, "put");
    const target = games[0]?.id ?? "";
    store.getState().updateGame(target, (g) => toggleNote(g, 2, 1, TEST_NOW));
    await flushWrites(dbName);
    const recordPuts = putSpy.mock.calls.filter(([, key]) => String(key).startsWith("games:"));
    expect(recordPuts.map(([, key]) => key)).toEqual([`games:${target}`]);
  });

  it("does not write when an update changes nothing", async () => {
    const dbName = uniqueDb();
    const store = await reopen(dbName);
    const game = makeGame();
    store.getState().addGame(game);
    await flushWrites(dbName);
    const listener = vi.fn();
    store.subscribe(listener);
    store.getState().updateGame(game.id, (g) => g);
    store.getState().updateGame("missing", (g) => toggleNote(g, 2, 1, TEST_NOW));
    expect(listener).not.toHaveBeenCalled();
  });

  it("skips invalid stored records without crashing and keeps the valid ones", async () => {
    const dbName = uniqueDb();
    const valid = makeGame();
    const db = await openDatabase(dbName);
    const transaction = db.transaction(RECORD_STORE, "readwrite");
    const records = transaction.objectStore(RECORD_STORE);
    records.put(valid, `games:${valid.id}`);
    records.put({ ...makeGame(), board: "garbage" }, "games:broken-1");
    records.put("<script>alert(1)</script>", "games:broken-2");
    records.put(null, "games:broken-3");
    await transactionDone(transaction);

    const store = await reopen(dbName);
    expect(Object.keys(store.getState().games)).toEqual([valid.id]);

    // The broken rows are left alone, not deleted, when the store saves again.
    store.getState().updateGame(valid.id, (g) => toggleNote(g, 2, 1, TEST_NOW));
    await flushWrites(dbName);
    const keys = await requestResult(
      (await openDatabase(dbName)).transaction(RECORD_STORE).objectStore(RECORD_STORE).getAllKeys(),
    );
    expect(keys).toHaveLength(4);
  });

  it("starts empty on first launch", async () => {
    const store = await reopen(uniqueDb());
    expect(store.getState().games).toEqual({});
  });

  it("replaces all games at once and deletes the removed ones", async () => {
    const dbName = uniqueDb();
    const store = await reopen(dbName);
    const old = makeGame();
    store.getState().addGame(old);
    const replacement = [makeCompletedGame(), makeGame()];
    store.getState().replaceGames(replacement);
    await flushWrites(dbName);
    const restarted = await reopen(dbName);
    expect(Object.values(restarted.getState().games)).toEqual(expect.arrayContaining(replacement));
    expect(restarted.getState().games[old.id]).toBeUndefined();
  });

  it("reports write failures instead of failing silently", async () => {
    const onError = vi.fn();
    const store = createGameStore({ dbName: uniqueDb(), onError });
    await store.persist.rehydrate();
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    store.getState().addGame(makeGame());
    await vi.waitFor(() => expect(onError).toHaveBeenCalled());
  });

  it("migrates data saved by an older schema version and stores it with the current version", async () => {
    const dbName = uniqueDb();
    const game = makeGame();
    const db = await openDatabase(dbName);
    const transaction = db.transaction([RECORD_STORE, KEY_VALUE_STORE], "readwrite");
    transaction.objectStore(RECORD_STORE).put(game, `games:${game.id}`);
    transaction.objectStore(KEY_VALUE_STORE).put(0, "version:games");
    await transactionDone(transaction);

    const store = await reopen(dbName);
    expect(store.getState().games[game.id]).toEqual(game);
    await flushWrites(dbName);
    const version = await requestResult(
      (await openDatabase(dbName))
        .transaction(KEY_VALUE_STORE)
        .objectStore(KEY_VALUE_STORE)
        .get("version:games"),
    );
    expect(version).toBe(SCHEMA_VERSION);
  });

  it("keeps games saved by schema version 3 and counts no earlier wrong digits", async () => {
    const dbName = uniqueDb();
    const game = makeGame({ mistakes: 2 });
    const { wrongDigits: _, ...v3Game } = game;
    const db = await openDatabase(dbName);
    const transaction = db.transaction([RECORD_STORE, KEY_VALUE_STORE], "readwrite");
    transaction.objectStore(RECORD_STORE).put(v3Game, `games:${game.id}`);
    transaction.objectStore(KEY_VALUE_STORE).put(3, "version:games");
    await transactionDone(transaction);

    const store = await reopen(dbName);
    expect(store.getState().games[game.id]).toEqual(game);
  });

  it("keeps games saved by schema version 1 and upgrades their settings snapshot", async () => {
    const dbName = uniqueDb();
    const game = makeCompletedGame();
    const { dailyLevel: _level, notes: _notes, ...v1Snapshot } = game.settingsSnapshot;
    const db = await openDatabase(dbName);
    const transaction = db.transaction([RECORD_STORE, KEY_VALUE_STORE], "readwrite");
    transaction
      .objectStore(RECORD_STORE)
      .put({ ...game, settingsSnapshot: v1Snapshot }, `games:${game.id}`);
    transaction.objectStore(KEY_VALUE_STORE).put(1, "version:games");
    await transactionDone(transaction);

    const store = await reopen(dbName);
    expect(store.getState().games[game.id]).toEqual({
      ...game,
      settingsSnapshot: {
        ...v1Snapshot,
        dailyLevel: DEFAULT_SETTINGS.dailyLevel,
        notes: DEFAULT_SETTINGS.notes,
      },
    });
  });
});
