import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "@/settings/settings.constants";
import { parseSettings } from "@/settings/settings.schema";

describe("parseSettings", () => {
  it("accepts complete boolean settings and returns a copy", () => {
    const parsed = parseSettings({ ...DEFAULT_SETTINGS });
    expect(parsed).toEqual(DEFAULT_SETTINGS);
    expect(parsed).not.toBe(DEFAULT_SETTINGS);
  });

  it.each([
    ["null", null],
    ["an array", []],
    ["a missing setting", { hints: true, showErrors: false, autoRemoveNotes: true }],
    ["a non-boolean value", { ...DEFAULT_SETTINGS, hints: 1 }],
    ["a string value", { ...DEFAULT_SETTINGS, showErrors: "false" }],
    ["an unknown setting", { ...DEFAULT_SETTINGS, darkMode: true }],
    ["a __proto__ key", JSON.parse(`{"__proto__":{},${JSON.stringify(DEFAULT_SETTINGS).slice(1)}`)],
  ])("rejects %s", (_, value) => {
    expect(parseSettings(value)).toBeNull();
  });
});
