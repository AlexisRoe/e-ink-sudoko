import { useEffect, useState } from "react";
import { REFRESH_FLASH_PHASE_MS } from "@/settings/constants/settings.constants";
import type { RefreshFlashPhase } from "@/settings/types/settings.types";

/**
 * Runs one screen refresh flash: black for `REFRESH_FLASH_PHASE_MS`, then white for as long, then
 * calls `onDone`. Starts whenever `active` turns true; turning it false or unmounting stops the
 * timers without calling `onDone`. Pass a stable `onDone` (e.g. from `useCallback`), as a new
 * function restarts the flash.
 *
 * @example
 * const phase = useRefreshFlash(active, onDone);
 */
export function useRefreshFlash(active: boolean, onDone: () => void): RefreshFlashPhase {
  const [phase, setPhase] = useState<RefreshFlashPhase>("black");

  useEffect(() => {
    if (!active) return;
    setPhase("black");
    const toWhite = setTimeout(() => setPhase("white"), REFRESH_FLASH_PHASE_MS);
    const done = setTimeout(onDone, REFRESH_FLASH_PHASE_MS * 2);
    return () => {
      clearTimeout(toWhite);
      clearTimeout(done);
    };
  }, [active, onDone]);

  return phase;
}
