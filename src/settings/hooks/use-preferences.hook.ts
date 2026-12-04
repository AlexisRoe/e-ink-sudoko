import { useSettingsStore } from "@/settings/store/settings-store.context";
import type { Settings, ToggleSettingKey } from "@/settings/types/settings.types";
import { isLevel } from "@/sudoku/schema/sudoku.schema";

/** What {@link usePreferences} returns. */
export interface UsePreferencesReturn {
  /** The current settings. */
  settings: Settings;
  /** Switches an on/off setting; applied and saved immediately, also mid-game. */
  setToggle: (key: ToggleSettingKey, value: boolean) => void;
  /**
   * Sets the level of new Daily puzzles from a form control's value. Values that are not a known
   * level are ignored, so a tampered control cannot store an invalid setting.
   */
  setDailyLevel: (value: unknown) => void;
}

/**
 * The player's preferences as the settings screen edits them. Changes apply and are saved
 * immediately.
 *
 * @example
 * const { settings, setToggle } = usePreferences();
 * <Toggle checked={settings.hints} onChange={(on) => setToggle("hints", on)} />
 */
export function usePreferences(): UsePreferencesReturn {
  const settings = useSettingsStore((state) => state.settings);
  const setSetting = useSettingsStore((state) => state.setSetting);

  return {
    settings,
    setToggle: (key, value) => setSetting(key, value),
    setDailyLevel: (value) => {
      if (isLevel(value)) setSetting("dailyLevel", value);
    },
  };
}
