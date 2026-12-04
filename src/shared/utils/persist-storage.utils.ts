import type { PersistStorage, StorageValue } from "zustand/middleware";
import { DB_NAME, KEY_VALUE_STORE, RECORD_STORE } from "@/shared/constants/storage.constants";
import { openDatabase, requestResult, transactionDone } from "@/shared/utils/indexed-db.utils";

/** Called when a write to IndexedDB fails, so the app can tell the player progress was not saved. */
export type StorageErrorHandler = (error: unknown) => void;

/** Options shared by the IndexedDB-backed zustand storages. */
export interface IndexedDbStorageOptions {
  /** Database name; tests pass a unique name. Defaults to `DB_NAME`. */
  dbName?: string;
  /** Receives write failures. Reads never call it: they reject and the store starts empty. */
  onError?: StorageErrorHandler;
}

/**
 * A zustand `persist` storage that keeps a store's whole persisted state as one IndexedDB value,
 * stored by structured clone (no JSON round-trip). Use it for small state such as settings.
 * What it returns on load is untrusted: the store's `merge` must validate it.
 *
 * @example
 * persist(creator, { name: "settings", storage: createKeyValueStorage(), version: SCHEMA_VERSION })
 */
export function createKeyValueStorage<S>(
  options: IndexedDbStorageOptions = {},
): PersistStorage<S, Promise<void>> {
  const dbName = options.dbName ?? DB_NAME;
  return {
    async getItem(name) {
      const db = await openDatabase(dbName);
      const store = db.transaction(KEY_VALUE_STORE, "readonly").objectStore(KEY_VALUE_STORE);
      const value: unknown = await requestResult(store.get(name));
      return toStorageValue<S>(value);
    },
    async setItem(name, value) {
      try {
        const db = await openDatabase(dbName);
        const transaction = db.transaction(KEY_VALUE_STORE, "readwrite");
        transaction.objectStore(KEY_VALUE_STORE).put(value, name);
        await transactionDone(transaction);
      } catch (error) {
        options.onError?.(error);
      }
    },
    async removeItem(name) {
      try {
        const db = await openDatabase(dbName);
        const transaction = db.transaction(KEY_VALUE_STORE, "readwrite");
        transaction.objectStore(KEY_VALUE_STORE).delete(name);
        await transactionDone(transaction);
      } catch (error) {
        options.onError?.(error);
      }
    },
  };
}

/** A record kept in its own IndexedDB row: identified by `id`, changed whenever `updatedAt` changes. */
export interface StoredRecord {
  /** Primary key of the row. */
  id: string;
  /** Last change (Unix ms); a row is rewritten only when it changes. */
  updatedAt: number;
}

/** How a store's persisted state maps to individual records. */
export interface RecordStorageOptions<S, R extends StoredRecord> extends IndexedDbStorageOptions {
  /** The records inside the persisted state, keyed by id. */
  toRecords: (state: S) => Readonly<Record<string, R>>;
  /** Rebuilds the persisted state from loaded rows; rows are untrusted and not yet validated. */
  fromRows: (rows: readonly unknown[]) => S;
}

/**
 * A zustand `persist` storage that keeps every record (e.g. each game) in its own IndexedDB row, so a
 * save after a move writes only the records that changed instead of the whole history. Records the
 * store removed are deleted; rows the store never accepted (invalid on load) are left untouched.
 * All writes of one save happen in a single transaction.
 *
 * Changes are detected by object identity (stores update records immutably) and, right after
 * loading, by `updatedAt`.
 *
 * @example
 * createRecordStorage<GamesPersisted, GameRecord>({
 *   toRecords: (state) => state.games,
 *   fromRows: (rows) => ({ games: Object.fromEntries(rows.map((row) => [row.id, row])) }),
 * })
 */
export function createRecordStorage<S, R extends StoredRecord>(
  options: RecordStorageOptions<S, R>,
): PersistStorage<S, Promise<void>> {
  const dbName = options.dbName ?? DB_NAME;
  const written = new Map<string, R>();
  const loadedUpdatedAt = new Map<string, number>();
  /** The version known to be on disk; `undefined` until loaded or written. */
  let storedVersion: number | undefined;
  const rowKey = (name: string, id: string) => `${name}:${id}`;

  return {
    async getItem(name) {
      const db = await openDatabase(dbName);
      const transaction = db.transaction([RECORD_STORE, KEY_VALUE_STORE], "readonly");
      const prefix = `${name}:`;
      const range = IDBKeyRange.bound(prefix, `${prefix}￿`);
      const rows = await requestResult(transaction.objectStore(RECORD_STORE).getAll(range));
      const version: unknown = await requestResult(
        transaction.objectStore(KEY_VALUE_STORE).get(`version:${name}`),
      );
      if (rows.length === 0 && version === undefined) return null;
      written.clear();
      loadedUpdatedAt.clear();
      storedVersion = typeof version === "number" ? version : undefined;
      for (const row of rows as unknown[]) {
        if (isStoredRecordLike(row)) loadedUpdatedAt.set(row.id, row.updatedAt);
      }
      return {
        state: options.fromRows(rows as unknown[]),
        version: typeof version === "number" ? version : 0,
      };
    },
    async setItem(name, value) {
      try {
        const records = options.toRecords(value.state);
        const version = value.version ?? 0;
        // Saves may overlap: everything from here to the transaction runs synchronously, so each
        // save compares against the bookkeeping of the saves before it.
        const db = await openDatabase(dbName);
        const puts: [string, R][] = [];
        for (const [id, record] of Object.entries(records)) {
          if (written.get(id) === record) continue;
          if (!written.has(id) && loadedUpdatedAt.get(id) === record.updatedAt) {
            written.set(id, record);
            continue;
          }
          puts.push([id, record]);
        }
        const deletes = [...written.keys()].filter((id) => !(id in records));
        const versionChanged = storedVersion !== version;
        // A save after a move that changed nothing on disk (e.g. a no-op tap) opens no transaction.
        if (puts.length === 0 && deletes.length === 0 && !versionChanged) return;

        const transaction = db.transaction([RECORD_STORE, KEY_VALUE_STORE], "readwrite");
        const store = transaction.objectStore(RECORD_STORE);
        for (const [id, record] of puts) {
          store.put(record, rowKey(name, id));
          written.set(id, record);
        }
        for (const id of deletes) {
          store.delete(rowKey(name, id));
          written.delete(id);
          loadedUpdatedAt.delete(id);
        }
        if (versionChanged) {
          transaction.objectStore(KEY_VALUE_STORE).put(version, `version:${name}`);
        }
        storedVersion = version;
        await transactionDone(transaction);
      } catch (error) {
        // Unknown what reached the disk: forget the bookkeeping so the next save rewrites everything.
        written.clear();
        loadedUpdatedAt.clear();
        storedVersion = undefined;
        options.onError?.(error);
      }
    },
    async removeItem(name) {
      try {
        const db = await openDatabase(dbName);
        const transaction = db.transaction([RECORD_STORE, KEY_VALUE_STORE], "readwrite");
        const prefix = `${name}:`;
        transaction.objectStore(RECORD_STORE).delete(IDBKeyRange.bound(prefix, `${prefix}￿`));
        transaction.objectStore(KEY_VALUE_STORE).delete(`version:${name}`);
        await transactionDone(transaction);
        written.clear();
        loadedUpdatedAt.clear();
        storedVersion = undefined;
      } catch (error) {
        options.onError?.(error);
      }
    },
  };
}

function isStoredRecordLike(value: unknown): value is StoredRecord {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { id?: unknown }).id === "string" &&
    typeof (value as { updatedAt?: unknown }).updatedAt === "number"
  );
}

function toStorageValue<S>(value: unknown): StorageValue<S> | null {
  if (typeof value !== "object" || value === null || !("state" in value)) return null;
  const { state, version } = value as { state: unknown; version?: unknown };
  return { state: state as S, version: typeof version === "number" ? version : 0 };
}
