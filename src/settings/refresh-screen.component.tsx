import { useEffect, useState } from "react";
import { REFRESH_FLASH_PHASE_MS } from "@/settings/settings.constants";
import { cx } from "@/shared/utils/cx.utils";
import "@/settings/refresh-screen.component.css";

/** Props accepted by {@link RefreshScreen}. */
export interface RefreshScreenProps {
  /** Starts the flash; it runs once and then calls `onDone`. */
  active: boolean;
  onDone: () => void;
}

/**
 * Full black, then full white flash over the whole screen to clear e-ink ghosting. Started only by
 * the player (Settings › Refresh screen); it is the one deliberate redraw without further input.
 */
export function RefreshScreen({ active, onDone }: RefreshScreenProps) {
  const [phase, setPhase] = useState<"black" | "white">("black");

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

  if (!active) return null;
  return (
    <div
      className={cx("eink-refresh-screen", ["eink-refresh-screen--black", phase === "black"])}
      data-phase={phase}
      aria-hidden="true"
    />
  );
}
