import { describe, expect, it } from "vitest";
import { DAILY_SEED_ATTEMPTS } from "@/daily/constants/daily.constants";
import {
  dailyLevel,
  dailySeed,
  dailyStatus,
  isDailyDateClosed,
  isStaleDaily,
  openDailyGame,
} from "@/daily/services/daily.service";
import { makeCompletedGame, makeGame } from "@/game/fixtures/game.fixtures";
import { DEFAULT_SETTINGS } from "@/settings/constants/settings.constants";
import { generatePuzzle } from "@/sudoku/services/generator.service";
import { hashToSeed } from "@/sudoku/utils/prng.utils";

const DAY = "2026-12-04";

describe("dailySeed", () => {
  it("gives the same puzzle for the same date", () => {
    expect(generatePuzzle(DEFAULT_SETTINGS.dailyLevel, dailySeed(DAY))).toEqual(
      generatePuzzle(DEFAULT_SETTINGS.dailyLevel, dailySeed(DAY)),
    );
  });

  it("gives different puzzles for different dates", () => {
    const days = ["2026-12-04", "2026-12-05", "2027-12-04", "2026-01-01"];
    const puzzles = days.map(
      (day) => generatePuzzle(DEFAULT_SETTINGS.dailyLevel, dailySeed(day)).puzzle,
    );
    expect(new Set(puzzles).size).toBe(days.length);
  });

  it("is a stable value, so every device generates the same daily", () => {
    expect(dailySeed(DAY)).toBe(dailySeed(DAY));
    expect(Number.isInteger(dailySeed(DAY))).toBe(true);
  });

  it("keeps the first attempt's seed unchanged, so existing Dailies stay the same", () => {
    expect(dailySeed(DAY, 0)).toBe(dailySeed(DAY));
    expect(dailySeed(DAY)).toBe(hashToSeed(`sudoblo:daily:${DAY}`));
  });

  it("gives a different, stable fallback seed for every further attempt", () => {
    const seeds = [0, 1, 2].map((attempt) => dailySeed(DAY, attempt));
    expect(new Set(seeds).size).toBe(3);
    expect(dailySeed(DAY, 2)).toBe(dailySeed(DAY, 2));
  });

  it.each([-1, 1.5, Number.NaN, DAILY_SEED_ATTEMPTS])("rejects attempt %s", (attempt) => {
    expect(() => dailySeed(DAY, attempt)).toThrow(RangeError);
  });
});

describe("dailyStatus", () => {
  const daily = (overrides = {}) => makeGame({ isDaily: true, dailyDate: DAY, ...overrides });

  it("is not started without an attempt for the date", () => {
    expect(dailyStatus([makeGame(), daily({ dailyDate: "2026-12-03" })], DAY)).toBe("not_started");
  });

  it("is in progress with an open attempt, which can be continued", () => {
    const open = daily();
    expect(dailyStatus([open], DAY)).toBe("in_progress");
    expect(openDailyGame([open], DAY)).toBe(open);
  });

  it("is completed once completed, so it cannot be played again that day", () => {
    const done = makeCompletedGame({ isDaily: true, dailyDate: DAY });
    expect(dailyStatus([done], DAY)).toBe("completed");
    expect(dailyStatus([done, daily()], DAY)).toBe("completed");
  });

  it("is solved once solved automatically, so it cannot be played again that day", () => {
    const solved = makeCompletedGame({ isDaily: true, dailyDate: DAY, status: "auto_solved" });
    expect(dailyStatus([solved], DAY)).toBe("solved");
    expect(dailyLevel([solved], DAY, "expert")).toBe(solved.level);
  });

  it("is completed when one attempt was completed and another solved automatically", () => {
    const done = makeCompletedGame({ isDaily: true, dailyDate: DAY });
    const solved = makeCompletedGame({ isDaily: true, dailyDate: DAY, status: "auto_solved" });
    expect(dailyStatus([solved, done], DAY)).toBe("completed");
  });

  it("can be restarted after an abandoned attempt", () => {
    expect(dailyStatus([daily({ status: "abandoned", finishedAt: 1 })], DAY)).toBe("not_started");
  });
});

describe("dailyLevel", () => {
  it("is the preferred level while today's Daily is not started", () => {
    expect(dailyLevel([], DAY, "expert")).toBe("expert");
  });

  it("is the level of the open attempt", () => {
    const open = makeGame({ isDaily: true, dailyDate: DAY, level: "beginner" });
    expect(dailyLevel([open], DAY, "expert")).toBe("beginner");
  });

  it("is the level of the completed attempt, even after a later abandoned one", () => {
    const done = makeCompletedGame({ isDaily: true, dailyDate: DAY, level: "medium" });
    expect(dailyLevel([done], DAY, "expert")).toBe("medium");
  });

  it("ignores abandoned attempts and other days", () => {
    const games = [
      makeGame({
        isDaily: true,
        dailyDate: DAY,
        level: "beginner",
        status: "abandoned",
        finishedAt: 1,
      }),
      makeGame({ isDaily: true, dailyDate: "2026-12-03", level: "beginner" }),
    ];
    expect(dailyLevel(games, DAY, "expert")).toBe("expert");
  });
});

describe("isStaleDaily", () => {
  it.each([
    ["an open Daily from two days ago", makeGame({ isDaily: true, dailyDate: "2026-12-02" }), true],
    ["an open Daily from last year", makeGame({ isDaily: true, dailyDate: "2025-12-31" }), true],
    ["an open Daily from yesterday", makeGame({ isDaily: true, dailyDate: "2026-12-03" }), false],
    ["today's open Daily", makeGame({ isDaily: true, dailyDate: DAY }), false],
    [
      "an open Daily dated in the future",
      makeGame({ isDaily: true, dailyDate: "2026-12-09" }),
      false,
    ],
    ["a completed old Daily", makeCompletedGame({ isDaily: true, dailyDate: "2026-11-01" }), false],
    [
      "an abandoned old Daily",
      makeGame({ isDaily: true, dailyDate: "2026-11-01", status: "abandoned" }),
      false,
    ],
    ["an old regular game", makeGame({ createdAt: 0 }), false],
  ])("decides for %s", (_, game, stale) => {
    expect(isStaleDaily(game, DAY)).toBe(stale);
  });

  it("counts calendar days across a month and a year boundary", () => {
    const daily = (dailyDate: string) => makeGame({ isDaily: true, dailyDate });
    expect(isStaleDaily(daily("2026-11-30"), "2026-12-01")).toBe(false);
    expect(isStaleDaily(daily("2026-11-29"), "2026-12-01")).toBe(true);
    expect(isStaleDaily(daily("2026-12-31"), "2027-01-01")).toBe(false);
    expect(isStaleDaily(daily("2026-12-30"), "2027-01-01")).toBe(true);
  });
});

describe("isDailyDateClosed", () => {
  it.each([
    ["2026-12-02", true],
    ["2026-12-03", false],
    ["2026-12-04", false],
    ["2026-12-05", false],
  ])("decides for %s on 2026-12-04", (date, closed) => {
    expect(isDailyDateClosed(date, DAY)).toBe(closed);
  });
});
