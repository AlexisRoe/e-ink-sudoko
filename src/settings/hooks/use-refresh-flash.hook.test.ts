import { renderHook } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REFRESH_FLASH_PHASE_MS } from "@/settings/constants/settings.constants";
import { useRefreshFlash } from "@/settings/hooks/use-refresh-flash.hook";

describe("useRefreshFlash", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows black, then white, then reports the flash done once", () => {
    const onDone = vi.fn();
    const { result } = renderHook(() => useRefreshFlash(true, onDone));
    expect(result.current).toBe("black");
    act(() => vi.advanceTimersByTime(REFRESH_FLASH_PHASE_MS));
    expect(result.current).toBe("white");
    expect(onDone).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(REFRESH_FLASH_PHASE_MS));
    expect(onDone).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(REFRESH_FLASH_PHASE_MS * 10));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("does nothing while inactive", () => {
    const onDone = vi.fn();
    renderHook(() => useRefreshFlash(false, onDone));
    act(() => vi.advanceTimersByTime(REFRESH_FLASH_PHASE_MS * 4));
    expect(onDone).not.toHaveBeenCalled();
  });

  it("stops without reporting done when unmounted mid-flash", () => {
    const onDone = vi.fn();
    const { unmount } = renderHook(() => useRefreshFlash(true, onDone));
    act(() => vi.advanceTimersByTime(REFRESH_FLASH_PHASE_MS));
    unmount();
    act(() => vi.advanceTimersByTime(REFRESH_FLASH_PHASE_MS * 4));
    expect(onDone).not.toHaveBeenCalled();
  });
});
