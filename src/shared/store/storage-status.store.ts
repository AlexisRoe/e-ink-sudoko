import { create } from "zustand";

/** Whether saving to the device failed, so the player can be told progress may be lost. */
export interface StorageStatusState {
  /** Whether a save failed and the player has not dismissed the message yet. */
  saveFailed: boolean;
  /** Records a failed save. */
  reportSaveFailure: () => void;
  /** Hides the message after the player has read it. */
  dismiss: () => void;
}

/**
 * App-wide save status, set by the stores' storage error handlers and shown as an inline message
 * (not a timed notification, which would redraw the e-ink screen on its own).
 */
export const useStorageStatus = create<StorageStatusState>()((set) => ({
  saveFailed: false,
  reportSaveFailure: () => set({ saveFailed: true }),
  dismiss: () => set({ saveFailed: false }),
}));
