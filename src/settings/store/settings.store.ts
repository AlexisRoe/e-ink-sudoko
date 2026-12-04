import { createStore, type StoreApi } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_SETTINGS, SETTINGS_STORAGE_NAME } from "@/settings/constants/settings.constants";
import { migrateSettings, parseSettings } from "@/settings/schema/settings.schema";
import type { SettingKey, Settings } from "@/settings/types/settings.types";
import { SCHEMA_VERSION } from "@/shared/constants/storage.constants";
import {
  createKeyValueStorage,
  type IndexedDbStorageOptions,
} from "@/shared/utils/persist-storage.utils";

/** Settings state and the actions that change it. Every change is persisted to IndexedDB. */
export interface SettingsState {
  /** The current settings, valid and complete. */
  settings: Settings;
  /** Changes one setting, e.g. turns a toggle on or off or picks the daily level. */
  setSetting: <K extends SettingKey>(key: K, value: Settings[K]) => void;
  /** Replaces all settings at once (used by data import). */
  replaceSettings: (settings: Settings) => void;
}

/** The persisted part of the settings store. */
type PersistedSettings = Pick<SettingsState, "settings">;

/** A settings store with its persistence API (`store.persist.rehydrate()` loads saved settings). */
export type SettingsStore = ReturnType<typeof createSettingsStore>;

/**
 * Creates the settings store, persisted to IndexedDB. Saved settings are validated on load; invalid
 * or missing data falls back to `DEFAULT_SETTINGS`. Loading happens when the app calls
 * `store.persist.rehydrate()`, so it can wait for it before the first render.
 *
 * @example
 * const store = createSettingsStore();
 * await store.persist.rehydrate();
 * store.getState().setSetting("showErrors", true);
 */
export function createSettingsStore(options: IndexedDbStorageOptions = {}) {
  return createStore<SettingsState>()(
    persist(
      (set) => ({
        settings: { ...DEFAULT_SETTINGS },
        setSetting: (key, value) =>
          set((state) => ({ settings: { ...state.settings, [key]: value } })),
        replaceSettings: (settings) => set({ settings: { ...settings } }),
      }),
      {
        name: SETTINGS_STORAGE_NAME,
        storage: createKeyValueStorage<PersistedSettings>(options),
        version: SCHEMA_VERSION,
        skipHydration: true,
        partialize: (state): PersistedSettings => ({ settings: state.settings }),
        migrate: (persisted, version) =>
          ({
            settings: migrateSettings(
              (persisted as { settings?: unknown } | null)?.settings,
              version,
            ),
          }) as PersistedSettings,
        merge: (persisted, current) => {
          const settings = parseSettings((persisted as { settings?: unknown } | null)?.settings);
          return settings ? { ...current, settings } : current;
        },
      },
    ),
  );
}

/** The plain store API, for code that only reads or subscribes. */
export type SettingsStoreApi = StoreApi<SettingsState>;
