import { useState } from "react";
import { useGameStoreApi } from "@/game/store/game-store.context";
import { EXPORT_FILE_PREFIX } from "@/settings/constants/data-transfer.constants";
import {
  createExport,
  readImportFile,
  serializeExport,
} from "@/settings/services/data-transfer.service";
import { useSettingsStoreApi } from "@/settings/store/settings-store.context";
import type { ImportResult } from "@/settings/types/data-transfer.types";
import { localDateKey } from "@/shared/utils/date.utils";
import { downloadFile } from "@/ui/index";

/** A validated backup waiting for the player to confirm that it replaces all data. */
/** A validated backup waiting for the player to confirm that it replaces all data. */
type PendingImport = Extract<ImportResult, { ok: true }>;

/** What {@link useDataTransfer} returns. */
export interface UseDataTransferReturn {
  /** Outcome of the last export or import for the player to read; `null` when there is none. */
  message: string | null;
  /** Number of games in the backup awaiting confirmation; `null` when no import is pending. */
  pendingGames: number | null;
  /** Downloads all games and settings as a JSON backup named after today's date. */
  exportData: () => void;
  /**
   * Reads and validates a chosen backup file completely. A valid file waits for confirmation
   * (`pendingGames`); a rejected one only sets `message`. Nothing is changed either way; without a
   * file nothing happens.
   */
  chooseImportFile: (file: Blob | undefined) => Promise<void>;
  /** Replaces all games and settings with the pending backup; does nothing without one. */
  confirmImport: () => void;
  /** Drops the pending backup; nothing is changed. */
  cancelImport: () => void;
}

/**
 * Export and import of all data on the settings screen. Imports are validated completely (see
 * `readImportFile`) and replace anything only after `confirmImport`, so a rejected or cancelled
 * file never changes the stored games or settings.
 *
 * @example
 * const transfer = useDataTransfer();
 * <input type="file" onChange={(e) => void transfer.chooseImportFile(e.target.files?.[0])} />
 */
export function useDataTransfer(): UseDataTransferReturn {
  const settingsStore = useSettingsStoreApi();
  const gameStore = useGameStoreApi();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingImport | null>(null);

  return {
    message,
    pendingGames: pending ? pending.games.length : null,
    exportData: () => {
      const file = createExport(
        settingsStore.getState().settings,
        Object.values(gameStore.getState().games),
        Date.now(),
      );
      downloadFile(
        serializeExport(file),
        `${EXPORT_FILE_PREFIX}-${localDateKey(new Date())}.json`,
        "application/json",
      );
      setMessage(`Exported ${file.games.length} games and your settings.`);
    },
    chooseImportFile: async (file) => {
      if (!file) return;
      const result = await readImportFile(file, Date.now());
      if (result.ok) {
        setMessage(null);
        setPending(result);
      } else {
        setMessage(result.message);
      }
    },
    confirmImport: () => {
      if (!pending) return;
      gameStore.getState().replaceGames(pending.games);
      settingsStore.getState().replaceSettings(pending.settings);
      setMessage(`Imported ${pending.games.length} games and the settings.`);
      setPending(null);
    },
    cancelImport: () => setPending(null),
  };
}
