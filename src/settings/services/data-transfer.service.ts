import { migrateGameRecord, parseGameRecord } from "@/game/schema/game.schema";
import type { GameRecord } from "@/game/types/game.types";
import {
  IMPORT_ERROR_MESSAGES,
  MAX_IMPORT_BYTES,
  MAX_IMPORT_GAMES,
  MIN_IMPORT_SCHEMA_VERSION,
} from "@/settings/constants/data-transfer.constants";
import { migrateSettings, parseSettings } from "@/settings/schema/settings.schema";
import type {
  ExportFile,
  ImportErrorCode,
  ImportResult,
} from "@/settings/types/data-transfer.types";
import type { Settings } from "@/settings/types/settings.types";
import { SCHEMA_VERSION } from "@/shared/constants/storage.constants";
import {
  hasExactKeys,
  isIntegerInRange,
  isPlainObject,
  isTimestamp,
} from "@/shared/utils/validation.utils";

/**
 * Builds the export of all data. Games are sorted by start time so the same data always exports to
 * the same file content.
 *
 * @param now - `Date.now()`, recorded as `exportedAt`.
 * @example
 * downloadFile(serializeExport(createExport(settings, Object.values(games), Date.now())), ...);
 */
export function createExport(
  settings: Settings,
  games: readonly GameRecord[],
  now: number,
): ExportFile {
  return {
    app: "sudoblo",
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now,
    settings: { ...settings },
    games: [...games].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)),
  };
}

/** Serializes an export as JSON text for download. */
export function serializeExport(file: ExportFile): string {
  return JSON.stringify(file);
}

function reject(code: ImportErrorCode): ImportResult {
  return { ok: false, code, message: IMPORT_ERROR_MESSAGES[code] };
}

/**
 * Validates the text of an import file strictly. Either everything is valid and returned for
 * restoring, or the result says why the file was rejected and nothing must change. Any invalid game
 * rejects the whole file; there is no partial import. Backups of an older schema version (from
 * `MIN_IMPORT_SCHEMA_VERSION` on) are migrated before they are validated.
 *
 * @example
 * const result = parseImport(await file.text());
 * if (result.ok) restore(result.settings, result.games); else notify(result.message);
 */
export function parseImport(text: string): ImportResult {
  if (text.length > MAX_IMPORT_BYTES) return reject("too-large");
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return reject("not-json");
  }
  if (!isPlainObject(data) || data.app !== "sudoblo") return reject("wrong-format");
  const version = data.schemaVersion;
  if (!isIntegerInRange(version, MIN_IMPORT_SCHEMA_VERSION, SCHEMA_VERSION)) {
    return reject("unsupported-version");
  }
  if (!hasExactKeys(data, ["app", "schemaVersion", "exportedAt", "settings", "games"])) {
    return reject("wrong-format");
  }
  if (!isTimestamp(data.exportedAt)) return reject("invalid-data");
  const settings = parseSettings(migrateSettings(data.settings, version));
  if (!settings) return reject("invalid-data");
  if (!Array.isArray(data.games) || data.games.length > MAX_IMPORT_GAMES) {
    return reject("invalid-data");
  }
  const games: GameRecord[] = [];
  const ids = new Set<string>();
  for (const candidate of data.games) {
    const game = parseGameRecord(migrateGameRecord(candidate, version));
    if (!game || ids.has(game.id)) return reject("invalid-data");
    ids.add(game.id);
    games.push(game);
  }
  return { ok: true, settings, games };
}

/**
 * Reads and validates an import file chosen by the player. Oversized files are rejected before
 * reading them.
 */
export async function readImportFile(file: Blob): Promise<ImportResult> {
  if (file.size > MAX_IMPORT_BYTES) return reject("too-large");
  let text: string;
  try {
    text = await file.text();
  } catch {
    return reject("not-json");
  }
  return parseImport(text);
}
