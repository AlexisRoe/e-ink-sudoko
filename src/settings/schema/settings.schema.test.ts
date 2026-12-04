import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "@/settings/constants/settings.constants";
import { migrateSettings, parseSettings } from "@/settings/schema/settings.schema";
import { SCHEMA_VERSION } from "@/shared/constants/storage.constants";

describe("parseSettings", () => {
  it.each(["beginner", "medium", "expert"] as const)("accepts the daily level %s", (dailyLevel) => {
    expect(parseSettings({ ...DEFAULT_SETTINGS, dailyLevel })?.dailyLevel).toBe(dailyLevel);
  });

  it("accepts complete settings and returns a copy", () => {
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
    [
      "a missing daily level and notes",
      { hints: true, showErrors: false, autoRemoveNotes: true, highlightSameNumber: true },
    ],
    ["a non-boolean notes value", { ...DEFAULT_SETTINGS, notes: "on" }],
    ["a non-boolean show-conflicts value", { ...DEFAULT_SETTINGS, showConflicts: 1 }],
    [
      "a missing show-conflicts value",
      Object.fromEntries(
        Object.entries(DEFAULT_SETTINGS).filter(([key]) => key !== "showConflicts"),
      ),
    ],
    ["an unknown daily level", { ...DEFAULT_SETTINGS, dailyLevel: "hard" }],
    ["a daily level of the wrong type", { ...DEFAULT_SETTINGS, dailyLevel: 2 }],
    ["a daily level with markup", { ...DEFAULT_SETTINGS, dailyLevel: "<script>alert(1)</script>" }],
    ["a daily level __proto__", { ...DEFAULT_SETTINGS, dailyLevel: "__proto__" }],
    ["a __proto__ key", JSON.parse(`{"__proto__":{},${JSON.stringify(DEFAULT_SETTINGS).slice(1)}`)],
  ])("rejects %s", (_, value) => {
    expect(parseSettings(value)).toBeNull();
  });
});

describe("migrateSettings", () => {
  const v1 = { hints: false, showErrors: true, autoRemoveNotes: false, highlightSameNumber: true };

  it("adds the daily level, notes and show-conflicts defaults to version-1 settings", () => {
    expect(parseSettings(migrateSettings(v1, 1))).toEqual({
      ...v1,
      dailyLevel: "medium",
      notes: true,
      showConflicts: false,
    });
  });

  it("adds only show conflicts, switched off, to version-2 settings", () => {
    const v2 = { ...v1, dailyLevel: "expert", notes: false };
    expect(parseSettings(migrateSettings(v2, 2))).toEqual({ ...v2, showConflicts: false });
  });

  it("keeps values of the new settings that are already there", () => {
    const stored = { ...v1, dailyLevel: "expert", notes: false, showConflicts: true };
    expect(migrateSettings(stored, 1)).toEqual(stored);
  });

  it("changes nothing for settings of the current version", () => {
    expect(parseSettings(migrateSettings(v1, SCHEMA_VERSION))).toBeNull();
  });

  it.each([
    ["null", null],
    ["a string", "hacked"],
    ["an array", []],
  ])("returns %s unchanged, so validation rejects it", (_name, value) => {
    expect(migrateSettings(value, 1)).toEqual(value);
    expect(parseSettings(migrateSettings(value, 1))).toBeNull();
  });

  it("does not let invalid version-1 settings through", () => {
    expect(parseSettings(migrateSettings({ ...v1, hints: "yes" }, 1))).toBeNull();
    expect(parseSettings(migrateSettings({ ...v1, admin: true }, 1))).toBeNull();
  });
});
