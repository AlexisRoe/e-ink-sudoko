import { describe, expect, it } from "vitest";
import {
  addDays,
  formatDate,
  formatDateTime,
  formatDuration,
  localDateKey,
} from "@/shared/utils/date.utils";

describe("localDateKey", () => {
  it("uses the local calendar date, zero-padded", () => {
    expect(localDateKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(localDateKey(new Date(2026, 11, 31, 0, 0))).toBe("2026-12-31");
  });
});

describe("addDays", () => {
  it("moves by calendar days across months and years", () => {
    expect(localDateKey(addDays(new Date(2026, 11, 31, 12), 1))).toBe("2027-01-01");
    expect(localDateKey(addDays(new Date(2026, 2, 1, 12), -1))).toBe("2026-02-28");
  });
});

describe("formatDuration", () => {
  it.each([
    [0, "0:00"],
    [999, "0:00"],
    [65_000, "1:05"],
    [3_729_000, "1:02:09"],
    [-5, "0:00"],
  ])("formats %i ms as %s", (ms, text) => {
    expect(formatDuration(ms)).toBe(text);
  });
});

describe("formatDate", () => {
  it("formats a short English date", () => {
    expect(formatDate(new Date(2026, 11, 4, 12).getTime())).toBe("4 Dec 2026");
  });
});

describe("formatDateTime", () => {
  it("formats a short English date with the local 24-hour time", () => {
    expect(formatDateTime(new Date(2026, 11, 4, 13, 5).getTime())).toBe("4 Dec 2026, 13:05");
  });
});
