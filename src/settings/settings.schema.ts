import { SETTING_KEYS } from "@/settings/settings.constants";
import type { Settings } from "@/settings/settings.types";
import { hasExactKeys, isPlainObject } from "@/shared/utils/validation.utils";

/**
 * Validates untrusted settings (from storage or an import file). Returns a clean copy, or `null`
 * when the value is not exactly a settings object: every setting present as a boolean and no
 * unknown keys.
 *
 * @example
 * const settings = parseSettings(JSON.parse(text).settings) ?? DEFAULT_SETTINGS;
 */
export function parseSettings(value: unknown): Settings | null {
  if (!isPlainObject(value) || !hasExactKeys(value, SETTING_KEYS)) return null;
  if (!SETTING_KEYS.every((key) => typeof value[key] === "boolean")) return null;

  return {
    hints: value.hints as boolean,
    showErrors: value.showErrors as boolean,
    autoRemoveNotes: value.autoRemoveNotes as boolean,
    highlightSameNumber: value.highlightSameNumber as boolean,
  };
}
