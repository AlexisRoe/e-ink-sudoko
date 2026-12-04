import { useCallback, useEffect, useRef } from "react";

/** Options of {@link useElapsedTime}. */
export interface UseElapsedTimeOptions {
  /** Whether time should count (e.g. only while the game is in progress). */
  active: boolean;
  /** Receives the time counted so far when counting pauses (screen hidden, game screen left). */
  onFlush: (ms: number) => void;
}

/** What {@link useElapsedTime} returns. */
export interface UseElapsedTimeReturn {
  /** Returns the milliseconds counted since the last take or flush, and starts counting anew. */
  takeElapsed: () => number;
}

/**
 * Silently measures active play time: it counts only while the component is mounted, `active` is
 * true and the page is visible. It pauses on `visibilitychange` and unmount, handing the counted time
 * to `onFlush`. It never renders anything and never re-renders on its own, as e-ink requires.
 *
 * @example
 * const { takeElapsed } = useElapsedTime({ active, onFlush: (ms) => saveTime(ms) });
 * const onMove = () => save(addElapsed(game, takeElapsed(), Date.now()));
 */
export function useElapsedTime({ active, onFlush }: UseElapsedTimeOptions): UseElapsedTimeReturn {
  const startedAt = useRef<number | null>(null);
  const counted = useRef(0);
  const onFlushRef = useRef(onFlush);
  onFlushRef.current = onFlush;

  const pause = useCallback(() => {
    if (startedAt.current !== null) {
      counted.current += Math.max(0, Date.now() - startedAt.current);
      startedAt.current = null;
    }
  }, []);

  const resume = useCallback(() => {
    if (active && startedAt.current === null && document.visibilityState === "visible") {
      startedAt.current = Date.now();
    }
  }, [active]);

  const flush = useCallback(() => {
    pause();
    const ms = counted.current;
    counted.current = 0;
    if (ms > 0) onFlushRef.current(ms);
  }, [pause]);

  useEffect(() => {
    resume();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") resume();
      else flush();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [resume, flush]);

  const takeElapsed = useCallback(() => {
    pause();
    const ms = counted.current;
    counted.current = 0;
    resume();
    return ms;
  }, [pause, resume]);

  return { takeElapsed };
}
