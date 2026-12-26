/**
 * Name of the app's IndexedDB database. All app data lives there; nothing in localStorage. It keeps the
 * app's former name on purpose: another name would open an empty database and lose every saved game.
 */
export const DB_NAME = "sudoblo";

/**
 * Version of the database structure (object stores). Bump it only when stores are added or removed;
 * data shape changes are handled by `SCHEMA_VERSION` and the stores' `migrate` functions.
 */
export const DB_STRUCTURE_VERSION = 1;

/**
 * Version of the persisted data shape. Every persisted store writes it with its data; loading data
 * with another version runs the store's migration. Bump it with every schema change.
 */
export const SCHEMA_VERSION = 4;

/** Object store with one row per record (e.g. games), keyed by the record's `id`. */
export const RECORD_STORE = "records";

/** Object store for single values (settings, puzzle stock, versions), keyed by name. */
export const KEY_VALUE_STORE = "kv";
