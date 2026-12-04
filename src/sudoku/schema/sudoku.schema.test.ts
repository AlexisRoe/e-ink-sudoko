import { describe, expect, it } from "vitest";
import { isLevel } from "@/sudoku/schema/sudoku.schema";

describe("isLevel", () => {
  it.each(["beginner", "medium", "expert"])("accepts the level %s", (level) => {
    expect(isLevel(level)).toBe(true);
  });

  it.each([
    ["an unknown level", "hard"],
    ["a capitalised level", "Medium"],
    ["an empty string", ""],
    ["a number", 1],
    ["null", null],
    ["an object", { level: "medium" }],
    ["a prototype key", "__proto__"],
    ["markup", "<script>alert(1)</script>"],
  ])("rejects %s", (_name, value) => {
    expect(isLevel(value)).toBe(false);
  });
});
