import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useNavigate } from "@/shared/hooks/use-navigate.hook";
import { useNavigation } from "@/shared/store/navigation.store";

describe("useNavigate", () => {
  it("shows the screen it is called with", () => {
    const { result } = renderHook(() => useNavigate());
    act(() => result.current({ name: "history" }));
    expect(useNavigation.getState().route).toEqual({ name: "history" });
  });

  it("returns the same function on every render", () => {
    const { result, rerender } = renderHook(() => useNavigate());
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});
