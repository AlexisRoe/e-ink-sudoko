import type { GameRecord } from "@/game/game.types";
import type { Settings } from "@/settings/settings.types";

/** Content of an export file: all games and settings, tagged with the app and schema version. */
export interface ExportFile {
  app: "sudoblo";
  schemaVersion: number;
  /** Unix ms. */
  exportedAt: number;
  settings: Settings;
  games: GameRecord[];
}

/** Why an import file was rejected. */
export type ImportErrorCode =
  | "too-large"
  | "not-json"
  | "wrong-format"
  | "unsupported-version"
  | "invalid-data";

/** Outcome of reading an import file: the data to restore, or why nothing will be changed. */
export type ImportResult =
  | { ok: true; settings: Settings; games: GameRecord[] }
  | { ok: false; code: ImportErrorCode; message: string };
