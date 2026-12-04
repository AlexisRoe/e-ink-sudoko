import { afterEach, describe, expect, it, vi } from "vitest";
import { openDatabase, requestPersistentStorage } from "@/shared/storage/indexed-db.utils";
import { KEY_VALUE_STORE, RECORD_STORE } from "@/shared/storage/storage.constants";

describe("openDatabase", () => {
  it("creates the record and key-value stores and reuses one connection", async () => {
    const db = await openDatabase("sudoblo-test-open");
    expect([...db.objectStoreNames].sort()).toEqual([KEY_VALUE_STORE, RECORD_STORE].sort());
    expect(await openDatabase("sudoblo-test-open")).toBe(db);
  });

  it("rejects when IndexedDB is unavailable", async () => {
    vi.stubGlobal("indexedDB", undefined);
    await expect(openDatabase("sudoblo-test-missing")).rejects.toThrow("not available");
    vi.unstubAllGlobals();
  });
});

describe("requestPersistentStorage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("asks the browser to persist the app's data", async () => {
    const persist = vi.fn(async () => true);
    vi.stubGlobal("navigator", { storage: { persist, persisted: async () => false } });
    await expect(requestPersistentStorage()).resolves.toBe(true);
    expect(persist).toHaveBeenCalledOnce();
  });

  it("does not ask again when storage is already persistent", async () => {
    const persist = vi.fn(async () => true);
    vi.stubGlobal("navigator", { storage: { persist, persisted: async () => true } });
    await expect(requestPersistentStorage()).resolves.toBe(true);
    expect(persist).not.toHaveBeenCalled();
  });

  it("resolves false where unsupported or failing, without throwing", async () => {
    vi.stubGlobal("navigator", {});
    await expect(requestPersistentStorage()).resolves.toBe(false);
    vi.stubGlobal("navigator", {
      storage: { persist: () => Promise.reject(new Error("denied")), persisted: async () => false },
    });
    await expect(requestPersistentStorage()).resolves.toBe(false);
  });
});
