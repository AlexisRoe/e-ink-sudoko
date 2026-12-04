import {
  DB_NAME,
  DB_STRUCTURE_VERSION,
  KEY_VALUE_STORE,
  RECORD_STORE,
} from "@/shared/constants/storage.constants";

const openDatabases = new Map<string, Promise<IDBDatabase>>();

/**
 * Opens (and on first use creates) the app's IndexedDB database. Repeated calls share one connection.
 *
 * @param name - Database name; tests pass a unique name to stay isolated. Defaults to `DB_NAME`.
 * @throws when IndexedDB is unavailable or blocked (e.g. private browsing on some browsers); the
 *   returned promise rejects and the app keeps running in memory.
 * @example
 * const db = await openDatabase();
 */
export function openDatabase(name: string = DB_NAME): Promise<IDBDatabase> {
  const existing = openDatabases.get(name);
  if (existing) return existing;

  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available."));
      return;
    }

    const request = indexedDB.open(name, DB_STRUCTURE_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(RECORD_STORE)) db.createObjectStore(RECORD_STORE);
      if (!db.objectStoreNames.contains(KEY_VALUE_STORE)) db.createObjectStore(KEY_VALUE_STORE);
    };
    request.onsuccess = () => {
      const db = request.result;
      // Another tab upgrading the structure: step aside instead of blocking it.
      db.onversionchange = () => {
        db.close();
        openDatabases.delete(name);
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error ?? new Error("IndexedDB could not be opened."));
    request.onblocked = () => reject(new Error("IndexedDB is blocked by another tab."));
  });

  openDatabases.set(name, opening);
  opening.catch(() => openDatabases.delete(name));

  return opening;
}

/** Resolves with the request's result, or rejects with its error. */
export function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

/**
 * Resolves when the transaction has committed, rejects when it aborts. Every write in a transaction
 * is applied together or not at all.
 */
export function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("IndexedDB write failed."));
    transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB write aborted."));
  });
}

/**
 * Asks the browser to keep the app's data even under storage pressure, so games and settings are
 * not evicted. Resolves with whether persistence is granted; never throws (unsupported browsers
 * resolve `false`).
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator === "undefined" || !navigator.storage?.persist) return false;
    if (await navigator.storage.persisted?.()) return true;

    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
