import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, SETTINGS_STORAGE_NAME } from "@/settings/constants/settings.constants";
import { createSettingsStore } from "@/settings/store/settings.store";
import { KEY_VALUE_STORE } from "@/shared/constants/storage.constants";
import { openDatabase, transactionDone } from "@/shared/utils/indexed-db.utils";

let dbCounter = 0;
const uniqueDb = () => `sudoblo-test-settings-${++dbCounter}`;

async function flush(dbName: string) {
  const db = await openDatabase(dbName);
  await transactionDone(db.transaction(KEY_VALUE_STORE, "readwrite"));
}

async function reopen(dbName: string) {
  const store = createSettingsStore({ dbName });
  await store.persist.rehydrate();
  return store;
}

describe("settings persistence", () => {
  it("starts with the defaults", async () => {
    const store = await reopen(uniqueDb());
    expect(store.getState().settings).toEqual(DEFAULT_SETTINGS);
  });

  it("keeps changed settings after an app restart", async () => {
    const dbName = uniqueDb();
    const store = await reopen(dbName);
    store.getState().setSetting("showErrors", true);
    store.getState().setSetting("hints", false);
    await flush(dbName);
    const restarted = await reopen(dbName);
    expect(restarted.getState().settings).toEqual({
      ...DEFAULT_SETTINGS,
      showErrors: true,
      hints: false,
    });
  });

  it("upgrades settings saved by schema version 1 and keeps the player's choices", async () => {
    const dbName = uniqueDb();
    const db = await openDatabase(dbName);
    const transaction = db.transaction(KEY_VALUE_STORE, "readwrite");
    const v1 = {
      hints: false,
      showErrors: true,
      autoRemoveNotes: false,
      highlightSameNumber: false,
    };
    transaction
      .objectStore(KEY_VALUE_STORE)
      .put({ state: { settings: v1 }, version: 1 }, SETTINGS_STORAGE_NAME);
    await transactionDone(transaction);
    const store = await reopen(dbName);
    expect(store.getState().settings).toEqual({
      ...v1,
      dailyLevel: "medium",
      notes: true,
      showConflicts: false,
    });
  });

  it("upgrades settings saved by schema version 2 with show conflicts switched off", async () => {
    const dbName = uniqueDb();
    const db = await openDatabase(dbName);
    const transaction = db.transaction(KEY_VALUE_STORE, "readwrite");
    const { showConflicts: _, ...v2 } = { ...DEFAULT_SETTINGS, hints: false, dailyLevel: "expert" };
    transaction
      .objectStore(KEY_VALUE_STORE)
      .put({ state: { settings: v2 }, version: 2 }, SETTINGS_STORAGE_NAME);
    await transactionDone(transaction);
    const store = await reopen(dbName);
    expect(store.getState().settings).toEqual({ ...v2, showConflicts: false });
  });

  it("keeps the chosen daily level after an app restart", async () => {
    const dbName = uniqueDb();
    const store = await reopen(dbName);
    store.getState().setSetting("dailyLevel", "expert");
    await flush(dbName);
    expect((await reopen(dbName)).getState().settings.dailyLevel).toBe("expert");
  });

  it.each([
    ["a string", "hacked"],
    ["wrong types", { state: { settings: { ...DEFAULT_SETTINGS, hints: "yes" } }, version: 1 }],
    ["an extra key", { state: { settings: { ...DEFAULT_SETTINGS, admin: true } }, version: 1 }],
    ["no settings", { state: {}, version: 1 }],
    [
      "an unknown daily level",
      { state: { settings: { ...DEFAULT_SETTINGS, dailyLevel: "x" } }, version: 2 },
    ],
  ])("falls back to the defaults when stored settings are %s", async (_, stored) => {
    const dbName = uniqueDb();
    const db = await openDatabase(dbName);
    const transaction = db.transaction(KEY_VALUE_STORE, "readwrite");
    transaction.objectStore(KEY_VALUE_STORE).put(stored, SETTINGS_STORAGE_NAME);
    await transactionDone(transaction);
    const store = await reopen(dbName);
    expect(store.getState().settings).toEqual(DEFAULT_SETTINGS);
  });
});
