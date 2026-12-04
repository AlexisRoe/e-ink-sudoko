import type { ImportErrorCode } from "@/settings/types/data-transfer.types";

/** Largest import file accepted, in bytes (10 MB, far above years of play). */
export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;

/** Most games accepted in one import. */
export const MAX_IMPORT_GAMES = 50_000;

/**
 * How many days after the import date an unfinished Daily may be dated: 1 accepts a backup made on
 * a device whose time zone is already a day ahead. Later dates cannot come from the app.
 */
export const MAX_IMPORT_DAILY_DAYS_AHEAD = 1;

/** Most unfinished regular games in one import; the app never keeps more than one. */
export const MAX_IMPORT_UNFINISHED_REGULAR_GAMES = 1;

/** File name of an export, completed with the local date. */
export const EXPORT_FILE_PREFIX = "sudoblo-backup";

/** Messages shown when an import is rejected. They never contain file content or internals. */
export const IMPORT_ERROR_MESSAGES: Readonly<Record<ImportErrorCode, string>> = {
  "too-large": "This file is too large to be a Sudoblo backup. Nothing was changed.",
  "not-json": "This file is not a Sudoblo backup. Nothing was changed.",
  "wrong-format": "This file is not a Sudoblo backup. Nothing was changed.",
  "unsupported-version":
    "This backup comes from a different version of Sudoblo and cannot be imported. Nothing was changed.",
  "invalid-data": "This backup is damaged or was modified. Nothing was changed.",
};

/** Oldest backup schema version that can still be imported; older backups are migrated on import. */
export const MIN_IMPORT_SCHEMA_VERSION = 1;
