import {
  DEFAULT_SETTINGS,
  SETTING_KEYS,
  TOGGLE_SETTING_KEYS,
} from "@/settings/constants/settings.constants";
import type { Settings } from "@/settings/types/settings.types";
import { hasExactKeys, isPlainObject } from "@/shared/utils/validation.utils";
import { isLevel } from "@/sudoku/schema/sudoku.schema";

/** Schema version that added `dailyLevel` and `notes` to the settings. */
const SETTINGS_V2_SCHEMA_VERSION = 2;

/** Schema version that added `showConflicts` to the settings. */
const SETTINGS_V3_SCHEMA_VERSION = 3;

/** Settings added by each schema version; older data gets their defaults. */
const ADDED_IN: readonly { version: number; keys: readonly (keyof typeof DEFAULT_SETTINGS)[] }[] = [
  { version: SETTINGS_V2_SCHEMA_VERSION, keys: ["dailyLevel", "notes"] },
  { version: SETTINGS_V3_SCHEMA_VERSION, keys: ["showConflicts"] },
];

/**
 * Validates untrusted settings (from storage or an import file). Returns a clean copy, or `null`
 * when the value is not exactly a settings object: every on/off setting present as a boolean, a
 * known daily level, and no unknown keys.
 *
 * @example
 * const settings = parseSettings(JSON.parse(text).settings) ?? DEFAULT_SETTINGS;
 */
export function parseSettings(value: unknown): Settings | null {
  if (!isPlainObject(value) || !hasExactKeys(value, SETTING_KEYS)) return null;
  if (!TOGGLE_SETTING_KEYS.every((key) => typeof value[key] === "boolean")) return null;
  if (!isLevel(value.dailyLevel)) return null;
  return {
    hints: value.hints as boolean,
    showErrors: value.showErrors as boolean,
    showConflicts: value.showConflicts as boolean,
    notes: value.notes as boolean,
    autoRemoveNotes: value.autoRemoveNotes as boolean,
    highlightSameNumber: value.highlightSameNumber as boolean,
    dailyLevel: value.dailyLevel,
  };
}

/**
 * Brings settings saved by an older schema version up to the current shape by adding the settings
 * introduced since then with their defaults; values already present are kept. The result is still
 * untrusted and must go through {@link parseSettings}. Anything that is not a plain object is
 * returned unchanged (and then rejected by `parseSettings`).
 *
 * @param fromVersion - The `SCHEMA_VERSION` the value was saved or exported with.
 * @example
 * const settings = parseSettings(migrateSettings(stored.settings, storedVersion));
 */
export function migrateSettings(value: unknown, fromVersion: number): unknown {
  if (!isPlainObject(value)) return value;
  const migrated: Record<string, unknown> = { ...value };
  for (const { version, keys } of ADDED_IN) {
    if (fromVersion >= version) continue;
    for (const key of keys) {
      if (!Object.hasOwn(migrated, key)) migrated[key] = DEFAULT_SETTINGS[key];
    }
  }
  return migrated;
}
