import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { usePreferences } from "@/settings/hooks/use-preferences.hook";
import { renderAppHook } from "@/test/app-test.utils";

describe("usePreferences", () => {
  it("switches an on/off setting and saves it in the store", async () => {
    const { result, services } = await renderAppHook(() => usePreferences());
    expect(result.current.settings.showErrors).toBe(false);
    await act(async () => result.current.setToggle("showErrors", true));
    expect(result.current.settings.showErrors).toBe(true);
    expect(services.settings.getState().settings.showErrors).toBe(true);
  });

  it("sets the daily level to a known level", async () => {
    const { result } = await renderAppHook(() => usePreferences());
    await act(async () => result.current.setDailyLevel("expert"));
    expect(result.current.settings.dailyLevel).toBe("expert");
  });

  it.each([
    ["Expert"],
    [""],
    ["hard"],
    [["expert"]],
    [null],
    [3],
    ["<img src=x onerror=alert(1)>"],
  ])("ignores the invalid daily level %j", async (value) => {
    const { result } = await renderAppHook(() => usePreferences());
    await act(async () => result.current.setDailyLevel(value));
    expect(result.current.settings.dailyLevel).toBe("medium");
  });
});
