import { describe, expect, it } from "vitest";
import { dailySeed, dailyStatus, openDailyGame } from "@/daily/daily.service";
import { makeCompletedGame, makeGame } from "@/game/game.fixtures";
import { generatePuzzle } from "@/sudoku/generator.service";
import { DAILY_LEVEL } from "@/sudoku/sudoku.constants";

const DAY = "2026-12-04";

describe("dailySeed", () => {
  it("gives the same puzzle for the same date", () => {
    expect(generatePuzzle(DAILY_LEVEL, dailySeed(DAY))).toEqual(
      generatePuzzle(DAILY_LEVEL, dailySeed(DAY)),
    );
  });

  it("gives different puzzles for different dates", () => {
    const days = ["2026-12-04", "2026-12-05", "2027-12-04", "2026-01-01"];
    const puzzles = days.map((day) => generatePuzzle(DAILY_LEVEL, dailySeed(day)).puzzle);
    expect(new Set(puzzles).size).toBe(days.length);
  });

  it("is a stable value, so every device generates the same daily", () => {
    expect(dailySeed(DAY)).toBe(dailySeed(DAY));
    expect(Number.isInteger(dailySeed(DAY))).toBe(true);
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

  it("can be restarted after an abandoned attempt", () => {
    expect(dailyStatus([daily({ status: "abandoned", finishedAt: 1 })], DAY)).toBe("not_started");
  });
});
