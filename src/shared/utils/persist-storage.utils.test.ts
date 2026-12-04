import { describe, expect, it, vi } from "vitest";
import { KEY_VALUE_STORE, RECORD_STORE } from "@/shared/constants/storage.constants";
import { openDatabase, requestResult } from "@/shared/utils/indexed-db.utils";
import { createKeyValueStorage, createRecordStorage } from "@/shared/utils/persist-storage.utils";

let counter = 0;
const uniqueDb = () => `sudoblo-test-storage-${++counter}`;

interface Item {
  id: string;
  updatedAt: number;
  text: string;
}
type State = { items: Record<string, Item> };

function recordStorage(dbName: string, onError = vi.fn()) {
  return createRecordStorage<State, Item>({
    dbName,
    onError,
    toRecords: (state) => state.items,
    fromRows: (rows) => ({
      items: Object.fromEntries((rows as Item[]).map((row) => [row.id, row])),
    }),
  });
}

describe("createKeyValueStorage", () => {
  it("returns null before anything was saved, then the saved value", async () => {
    const storage = createKeyValueStorage<{ n: number }>({ dbName: uniqueDb() });
    expect(await storage.getItem("x")).toBeNull();
    await storage.setItem("x", { state: { n: 1 }, version: 1 });
    expect(await storage.getItem("x")).toEqual({ state: { n: 1 }, version: 1 });
    await storage.removeItem("x");
    expect(await storage.getItem("x")).toBeNull();
  });

  it("treats a stored non-object as missing", async () => {
    const dbName = uniqueDb();
    const db = await openDatabase(dbName);
    const tx = db.transaction(KEY_VALUE_STORE, "readwrite");
    tx.objectStore(KEY_VALUE_STORE).put("garbage", "x");
    await new Promise((resolve) => {
      tx.oncomplete = resolve;
    });
    expect(await createKeyValueStorage({ dbName }).getItem("x")).toBeNull();
  });
});

describe("createRecordStorage", () => {
  it("stores one row per record and the version, and loads them back", async () => {
    const dbName = uniqueDb();
    const storage = recordStorage(dbName);
    const items = {
      a: { id: "a", updatedAt: 1, text: "A" },
      b: { id: "b", updatedAt: 1, text: "B" },
    };
    await storage.setItem("things", { state: { items }, version: 3 });
    const db = await openDatabase(dbName);
    const keys = await requestResult(
      db.transaction(RECORD_STORE).objectStore(RECORD_STORE).getAllKeys(),
    );
    expect(keys.sort()).toEqual(["things:a", "things:b"]);
    expect(await recordStorage(dbName).getItem("things")).toEqual({ state: { items }, version: 3 });
  });

  it("rewrites only changed records and deletes removed ones", async () => {
    const dbName = uniqueDb();
    const storage = recordStorage(dbName);
    const a = { id: "a", updatedAt: 1, text: "A" };
    const b = { id: "b", updatedAt: 1, text: "B" };
    await storage.setItem("things", { state: { items: { a, b } }, version: 1 });
    const put = vi.spyOn(IDBObjectStore.prototype, "put");
    const del = vi.spyOn(IDBObjectStore.prototype, "delete");
    await storage.setItem("things", {
      state: { items: { a: { ...a, updatedAt: 2 } } },
      version: 1,
    });
    expect(put.mock.calls.map(([, key]) => key)).toEqual(["things:a"]);
    expect(del.mock.calls.map(([key]) => key)).toEqual(["things:b"]);
  });

  it("writes the version only when it changes", async () => {
    const dbName = uniqueDb();
    const storage = recordStorage(dbName);
    const a = { id: "a", updatedAt: 1, text: "A" };
    await storage.setItem("things", { state: { items: { a } }, version: 1 });
    const put = vi.spyOn(IDBObjectStore.prototype, "put");
    await storage.setItem("things", { state: { items: { a } }, version: 1 });
    expect(put).not.toHaveBeenCalled();
    await storage.setItem("things", { state: { items: { a } }, version: 2 });
    expect(put.mock.calls.map(([, key]) => key)).toEqual(["version:things"]);
    expect(await recordStorage(dbName).getItem("things")).toMatchObject({ version: 2 });
  });

  it("opens no write transaction when nothing changed", async () => {
    const dbName = uniqueDb();
    const storage = recordStorage(dbName);
    const a = { id: "a", updatedAt: 1, text: "A" };
    await storage.setItem("things", { state: { items: { a } }, version: 1 });
    const transaction = vi.spyOn(IDBDatabase.prototype, "transaction");
    await storage.setItem("things", { state: { items: { a } }, version: 1 });
    expect(transaction).not.toHaveBeenCalledWith(expect.anything(), "readwrite");
  });

  it("does not rewrite records unchanged since loading", async () => {
    const dbName = uniqueDb();
    const a = { id: "a", updatedAt: 1, text: "A" };
    await recordStorage(dbName).setItem("things", { state: { items: { a } }, version: 1 });
    const fresh = recordStorage(dbName);
    await fresh.getItem("things");
    const put = vi.spyOn(IDBObjectStore.prototype, "put");
    await fresh.setItem("things", { state: { items: { a: { ...a } } }, version: 1 });
    expect(put).not.toHaveBeenCalled();
  });

  it("keeps collections apart by name", async () => {
    const dbName = uniqueDb();
    const storage = recordStorage(dbName);
    await storage.setItem("one", {
      state: { items: { a: { id: "a", updatedAt: 1, text: "1" } } },
      version: 1,
    });
    await storage.setItem("two", {
      state: { items: { a: { id: "a", updatedAt: 1, text: "2" } } },
      version: 1,
    });
    const one = await recordStorage(dbName).getItem("one");
    expect(one?.state.items.a?.text).toBe("1");
  });

  it("reports a failed write and rewrites everything on the next save", async () => {
    const dbName = uniqueDb();
    const onError = vi.fn();
    const storage = recordStorage(dbName, onError);
    const a = { id: "a", updatedAt: 1, text: "A" };
    const failing = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    await storage.setItem("things", { state: { items: { a } }, version: 1 });
    expect(onError).toHaveBeenCalledOnce();
    failing.mockRestore();
    await storage.setItem("things", { state: { items: { a } }, version: 1 });
    expect((await recordStorage(dbName).getItem("things"))?.state.items.a).toEqual(a);
  });
});
