import { createContext, useContext } from "react";
import { useStore } from "zustand";
import type { SettingsState, SettingsStore } from "@/settings/store/settings.store";
import type { Settings } from "@/settings/types/settings.types";

/** Provides the app's settings store; the app sets it once, tests pass their own. */
export const SettingsStoreContext = createContext<SettingsStore | null>(null);

/**
 * The settings store from context.
 * @throws {Error} when used outside a `SettingsStoreContext` provider (a wiring bug).
 */
export function useSettingsStoreApi(): SettingsStore {
  const store = useContext(SettingsStoreContext);
  if (!store) throw new Error("SettingsStoreContext is missing.");

  return store;
}

/** Reads from the settings store and re-renders when the selected value changes. */
export function useSettingsStore<T>(selector: (state: SettingsState) => T): T {
  return useStore(useSettingsStoreApi(), selector);
}

/** The current settings; changes apply immediately wherever they are read. */
export function useSettings(): Settings {
  return useSettingsStore((state) => state.settings);
}
