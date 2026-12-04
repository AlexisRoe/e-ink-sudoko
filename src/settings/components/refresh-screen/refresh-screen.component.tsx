import { useRefreshFlash } from "@/settings/hooks/use-refresh-flash.hook";
import { cx } from "@/shared/utils/cx.utils";
import "@/settings/components/refresh-screen/refresh-screen.component.css";

/** Props accepted by {@link RefreshScreen}. */
export interface RefreshScreenProps {
  /** Starts the flash; it runs once and then calls `onDone`. */
  active: boolean;
  /** Called once the flash has finished; pass a stable function, a new one restarts the flash. */
  onDone: () => void;
}

/**
 * Full black, then full white flash over the whole screen to clear e-ink ghosting. Started only by
 * the player (Settings › Refresh screen); it is the one deliberate redraw without further input.
 */
export function RefreshScreen({ active, onDone }: RefreshScreenProps) {
  const phase = useRefreshFlash(active, onDone);

  if (!active) return null;
  return (
    <div
      className={cx("eink-refresh-screen", ["eink-refresh-screen--black", phase === "black"])}
      data-phase={phase}
      aria-hidden="true"
    />
  );
}
