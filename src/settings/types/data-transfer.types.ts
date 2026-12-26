import type { GameRecord } from "@/game/types/game.types";
import type { Settings } from "@/settings/types/settings.types";

/** Content of an export file: all games and settings, tagged with the app and schema version. */
export interface ExportFile {
  /**
   * Marks the file as a backup of this app; anything else is rejected. It keeps the app's former name so
   * that backups made before the rename can still be imported.
   */
  app: "sudoblo";
  /** `SCHEMA_VERSION` the data was written with; newer versions are rejected, older ones migrated. */
  schemaVersion: number;
  /** Unix ms. */
  exportedAt: number;
  /** The settings at export time. */
  settings: Settings;
  /** Every game at export time. */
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
  | {
      /** The file is a valid backup. */
      ok: true;
      /** The backup's settings, validated and migrated to the current schema. */
      settings: Settings;
      /** The backup's games, validated and migrated to the current schema. */
      games: GameRecord[];
    }
  | {
      /** The file was rejected; nothing may be changed. */
      ok: false;
      /** Why it was rejected, for tests and logic. */
      code: ImportErrorCode;
      /** Explanation for the player, free of internal details. */
      message: string;
    };
