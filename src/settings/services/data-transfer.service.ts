import { isDailyDateClosed } from "@/daily/services/daily.service";
import { migrateGameRecord, parseGameRecord } from "@/game/schema/game.schema";
import type { GameRecord } from "@/game/types/game.types";
import {
  IMPORT_ERROR_MESSAGES,
  MAX_IMPORT_BYTES,
  MAX_IMPORT_DAILY_DAYS_AHEAD,
  MAX_IMPORT_GAMES,
  MAX_IMPORT_UNFINISHED_REGULAR_GAMES,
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
import { addDays, localDateKey } from "@/shared/utils/date.utils";
import {
  hasExactKeys,
  isDateKey,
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

/** Whether an untrusted record claims to be an unfinished Daily with a well-formed date. */
function isOpenDaily(
  candidate: unknown,
): candidate is Record<string, unknown> & { dailyDate: string } {
  return (
    isPlainObject(candidate) &&
    candidate.isDaily === true &&
    candidate.status === "in_progress" &&
    isDateKey(candidate.dailyDate)
  );
}

/** Marks an untrusted, still unvalidated Daily abandoned when its date is closed, as startup does. */
function closeIfStale(candidate: unknown, todayKey: string, now: number): unknown {
  if (!isOpenDaily(candidate) || !isDailyDateClosed(candidate.dailyDate, todayKey))
    return candidate;
  return { ...candidate, status: "abandoned", finishedAt: now };
}

/**
 * Whether the unfinished games could come from the app: at most one regular game, at most one Daily
 * per date and none dated after `latestDailyKey`. Checked before any record is validated, because
 * validating an unfinished game solves its puzzle, which a crafted file could make very slow.
 */
function hasPossibleUnfinishedGames(
  candidates: readonly unknown[],
  latestDailyKey: string,
): boolean {
  let regular = 0;
  const dailyDates = new Set<string>();
  for (const candidate of candidates) {
    if (!isPlainObject(candidate) || candidate.status !== "in_progress") continue;
    if (isOpenDaily(candidate)) {
      if (candidate.dailyDate > latestDailyKey || dailyDates.has(candidate.dailyDate)) return false;
      dailyDates.add(candidate.dailyDate);
    } else if (++regular > MAX_IMPORT_UNFINISHED_REGULAR_GAMES) {
      return false;
    }
  }
  return true;
}

/**
 * Validates the text of an import file strictly. Either everything is valid and returned for
 * restoring, or the result says why the file was rejected and nothing must change. Any invalid game
 * rejects the whole file; there is no partial import. Backups of an older schema version (from
 * `MIN_IMPORT_SCHEMA_VERSION` on) are migrated before they are validated.
 *
 * Unfinished Dailies dated before yesterday are imported as abandoned (finished `now`), as the app
 * closes them at startup. A file with unfinished games the app could not have produced (more than
 * one regular game, two Dailies of one date, a Daily dated after tomorrow) is rejected as
 * `invalid-data` before any puzzle is checked, so a crafted file cannot freeze the app.
 *
 * @param text - The file's content; more than `MAX_IMPORT_BYTES` bytes in UTF-8 is `too-large`.
 * @param now - When the import happens, Unix ms; "today" follows the device's local calendar.
 * @example
 * const result = parseImport(await file.text(), Date.now());
 * if (result.ok) restore(result.settings, result.games); else notify(result.message);
 */
export function parseImport(text: string, now: number): ImportResult {
  // Cheap bound first: UTF-8 needs at least one byte per UTF-16 unit and at most three.
  if (text.length > MAX_IMPORT_BYTES) return reject("too-large");
  if (
    text.length * 3 > MAX_IMPORT_BYTES &&
    new TextEncoder().encode(text).length > MAX_IMPORT_BYTES
  ) {
    return reject("too-large");
  }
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
  const todayKey = localDateKey(new Date(now));
  const latestDailyKey = localDateKey(addDays(new Date(now), MAX_IMPORT_DAILY_DAYS_AHEAD));
  const candidates = data.games.map((candidate: unknown) =>
    closeIfStale(migrateGameRecord(candidate, version), todayKey, now),
  );
  if (!hasPossibleUnfinishedGames(candidates, latestDailyKey)) return reject("invalid-data");
  const games: GameRecord[] = [];
  const ids = new Set<string>();
  for (const candidate of candidates) {
    const game = parseGameRecord(candidate);
    if (!game || ids.has(game.id)) return reject("invalid-data");
    ids.add(game.id);
    games.push(game);
  }
  return { ok: true, settings, games };
}

/**
 * Reads and validates an import file chosen by the player (see {@link parseImport}). Oversized
 * files are rejected before reading them.
 *
 * @param now - When the import happens, Unix ms.
 */
export async function readImportFile(file: Blob, now: number): Promise<ImportResult> {
  if (file.size > MAX_IMPORT_BYTES) return reject("too-large");
  let text: string;
  try {
    text = await file.text();
  } catch {
    return reject("not-json");
  }
  return parseImport(text, now);
}
