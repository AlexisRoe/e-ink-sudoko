import type { SettingKey, Settings } from "@/settings/settings.types";

/** Settings of a fresh install. */
export const DEFAULT_SETTINGS: Readonly<Settings> = {
  hints: true,
  showErrors: false,
  autoRemoveNotes: true,
  highlightSameNumber: true,
};

/** Every setting, in the order the settings screen lists them. */
export const SETTING_KEYS = [
  "hints",
  "showErrors",
  "autoRemoveNotes",
  "highlightSameNumber",
] as const satisfies readonly SettingKey[];

/** Labels and explanations shown on the settings screen. */
export const SETTING_TEXTS: Readonly<Record<SettingKey, { label: string; description: string }>> = {
  hints: { label: "Hints", description: "Shows the Hint button (3 per game)." },
  showErrors: { label: "Show errors", description: "Inverts wrong numbers on the board." },
  autoRemoveNotes: {
    label: "Auto-remove notes",
    description: "Placing a number clears it from related notes.",
  },
  highlightSameNumber: {
    label: "Highlight same number",
    description: "Emphasises equal numbers and notes.",
  },
};

/** Name of the settings entry in IndexedDB. */
export const SETTINGS_STORAGE_NAME = "settings";

/**
 * How long each phase (black, then white) of the "Refresh screen" flash stays, in ms. Long enough
 * for an e-ink panel to fully redraw and clear ghosting.
 */
export const REFRESH_FLASH_PHASE_MS = 500;
