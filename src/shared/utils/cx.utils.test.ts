import { describe, expect, it } from "vitest";
import { cx } from "@/shared/utils/cx.utils";

describe("cx", () => {
  it("keeps the base and the classes whose condition is true", () => {
    expect(cx("eink-a", ["eink-a--b", true], ["eink-a--c", false])).toBe("eink-a eink-a--b");
  });

  it("works without a base", () => {
    expect(cx(undefined, ["eink-x", true])).toBe("eink-x");
    expect(cx(undefined)).toBe("");
  });
});
