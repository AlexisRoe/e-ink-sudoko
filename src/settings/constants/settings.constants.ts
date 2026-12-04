import type { SettingKey, Settings, ToggleSettingKey } from "@/settings/types/settings.types";

/** Settings of a fresh install. */
export const DEFAULT_SETTINGS: Readonly<Settings> = {
  hints: true,
  showErrors: false,
  showConflicts: false,
  notes: true,
  autoRemoveNotes: true,
  highlightSameNumber: true,
  dailyLevel: "medium",
};

/** The on/off settings, in the order the settings screen lists them as toggles. */
export const TOGGLE_SETTING_KEYS = [
  "hints",
  "showErrors",
  "showConflicts",
  "notes",
  "autoRemoveNotes",
  "highlightSameNumber",
] as const satisfies readonly ToggleSettingKey[];

/** Every setting; a stored or imported settings object must have exactly these keys. */
export const SETTING_KEYS = [
  ...TOGGLE_SETTING_KEYS,
  "dailyLevel",
] as const satisfies readonly SettingKey[];

/** Labels and explanations shown on the settings screen. */
export const SETTING_TEXTS: Readonly<Record<SettingKey, { label: string; description: string }>> = {
  hints: { label: "Hints", description: "Shows the Hint button (3 per game)." },
  showErrors: { label: "Show errors", description: "Inverts wrong numbers on the board." },
  showConflicts: {
    label: "Show conflicts",
    description: "Strikes through numbers that repeat in a row, column or box.",
  },
  notes: { label: "Notes", description: "Shows the Notes button and pencil marks." },
  autoRemoveNotes: {
    label: "Auto-remove notes",
    description: "Placing a number clears it from related notes.",
  },
  highlightSameNumber: {
    label: "Highlight same number",
    description: "Emphasises equal numbers and notes.",
  },
  dailyLevel: {
    label: "Daily level",
    description: "Level of the next Daily puzzle. A started Daily keeps its level.",
  },
};

/** Name of the settings entry in IndexedDB. */
export const SETTINGS_STORAGE_NAME = "settings";

/**
 * How long each phase (black, then white) of the "Refresh screen" flash stays, in ms. Long enough
 * for an e-ink panel to fully redraw and clear ghosting.
 */
export const REFRESH_FLASH_PHASE_MS = 500;
