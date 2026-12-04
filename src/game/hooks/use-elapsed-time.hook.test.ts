import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useElapsedTime } from "@/game/hooks/use-elapsed-time.hook";

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}

describe("useElapsedTime", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setVisibility("visible");
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("counts time while the game screen is visible", () => {
    const { result } = renderHook(() => useElapsedTime({ active: true, onFlush: vi.fn() }));
    vi.advanceTimersByTime(5000);
    expect(result.current.takeElapsed()).toBe(5000);
    vi.advanceTimersByTime(2000);
    expect(result.current.takeElapsed()).toBe(2000);
  });

  it("pauses while the page is hidden and flushes the time counted so far", () => {
    const onFlush = vi.fn();
    const { result } = renderHook(() => useElapsedTime({ active: true, onFlush }));
    vi.advanceTimersByTime(3000);
    setVisibility("hidden");
    expect(onFlush).toHaveBeenCalledWith(3000);
    vi.advanceTimersByTime(60_000);
    setVisibility("visible");
    vi.advanceTimersByTime(1000);
    expect(result.current.takeElapsed()).toBe(1000);
  });

  it("flushes when the game screen is left", () => {
    const onFlush = vi.fn();
    const { unmount } = renderHook(() => useElapsedTime({ active: true, onFlush }));
    vi.advanceTimersByTime(4000);
    unmount();
    expect(onFlush).toHaveBeenCalledWith(4000);
  });

  it("does not count while inactive", () => {
    const onFlush = vi.fn();
    const { result, unmount } = renderHook(() => useElapsedTime({ active: false, onFlush }));
    vi.advanceTimersByTime(4000);
    expect(result.current.takeElapsed()).toBe(0);
    unmount();
    expect(onFlush).not.toHaveBeenCalled();
  });

  it("never re-renders on its own", () => {
    let renders = 0;
    renderHook(() => {
      renders++;
      return useElapsedTime({ active: true, onFlush: vi.fn() });
    });
    const before = renders;
    vi.advanceTimersByTime(120_000);
    expect(renders).toBe(before);
  });
});
