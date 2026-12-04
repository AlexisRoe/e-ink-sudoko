import { describe, expect, it } from "vitest";
import { makeCompletedGame, makeGame } from "@/game/fixtures/game.fixtures";
import {
  computeStreaks,
  gamesPerDay,
  isNewBestTime,
  levelStats,
} from "@/stats/services/stats.service";

/** A completed game finished at local noon of a day in December 2026. */
function completedOn(day: number, elapsedMs = 60_000) {
  const finishedAt = new Date(2026, 11, day, 12).getTime();
  return makeCompletedGame({ finishedAt, updatedAt: finishedAt, elapsedMs });
}

const today = (day: number, hour = 18) => new Date(2026, 11, day, hour);

describe("computeStreaks", () => {
  it("is zero without completed games", () => {
    expect(computeStreaks([makeGame()], today(4))).toEqual({ current: 0, best: 0 });
  });

  it("increases with completions on consecutive days", () => {
    const games = [completedOn(1), completedOn(2), completedOn(3), completedOn(4)];
    expect(computeStreaks(games, today(4))).toEqual({ current: 4, best: 4 });
  });

  it("counts several games on one day once", () => {
    const games = [completedOn(3), completedOn(3), completedOn(4), completedOn(4)];
    expect(computeStreaks(games, today(4)).current).toBe(2);
  });

  it("keeps the streak during a day that has no completion yet", () => {
    const games = [completedOn(2), completedOn(3)];
    expect(computeStreaks(games, today(4)).current).toBe(2);
  });

  it("resets to zero after a missed day", () => {
    const games = [completedOn(1), completedOn(2)];
    expect(computeStreaks(games, today(4))).toEqual({ current: 0, best: 2 });
  });

  it("remembers the longest streak ever", () => {
    const games = [1, 2, 3, 5, 6].map((day) => completedOn(day));
    expect(computeStreaks(games, today(6))).toEqual({ current: 2, best: 3 });
  });

  it("ignores games solved automatically", () => {
    const solvedAt = today(4, 12).getTime();
    const games = [
      completedOn(3),
      makeCompletedGame({ status: "auto_solved", finishedAt: solvedAt, updatedAt: solvedAt }),
    ];
    expect(computeStreaks(games, new Date(2026, 11, 5, 9)).current).toBe(0);
  });

  it("ignores abandoned games", () => {
    const abandoned = makeGame({ status: "abandoned", finishedAt: today(4).getTime() });
    expect(computeStreaks([abandoned], today(4)).current).toBe(0);
  });

  it("follows calendar days across a month boundary", () => {
    const nov30 = new Date(2026, 10, 30, 12).getTime();
    const games = [makeCompletedGame({ finishedAt: nov30, updatedAt: nov30 }), completedOn(1)];
    expect(computeStreaks(games, today(1)).current).toBe(2);
  });
});

describe("levelStats", () => {
  it("uses only completed games of the level for best and average", () => {
    const games = [
      completedOn(1, 100_000),
      completedOn(2, 200_000),
      makeCompletedGame({ level: "expert", elapsedMs: 1000 }),
      makeGame({ elapsedMs: 5 }),
      makeGame({ status: "abandoned", finishedAt: 1, elapsedMs: 7 }),
      makeCompletedGame({ status: "auto_solved", elapsedMs: 3 }),
    ];
    expect(levelStats(games, "beginner")).toEqual({
      completed: 2,
      bestMs: 100_000,
      averageMs: 150_000,
    });
  });

  it("has no times without completed games", () => {
    expect(levelStats([makeGame()], "medium")).toEqual({
      completed: 0,
      bestMs: null,
      averageMs: null,
    });
  });
});

describe("isNewBestTime", () => {
  it("is true for the fastest completion of a level and for the first one", () => {
    const slow = completedOn(1, 300_000);
    const fast = completedOn(2, 100_000);
    expect(isNewBestTime([slow, fast], fast)).toBe(true);
    expect(isNewBestTime([slow, fast], slow)).toBe(false);
    expect(isNewBestTime([slow], slow)).toBe(true);
  });

  it("is false for a tie and for unfinished games", () => {
    const a = completedOn(1, 100_000);
    const b = completedOn(2, 100_000);
    expect(isNewBestTime([a, b], b)).toBe(false);
    expect(isNewBestTime([a], makeGame())).toBe(false);
  });
});

describe("gamesPerDay", () => {
  const startedOn = (month: number, day: number, hour = 12) => {
    const createdAt = new Date(2026, month, day, hour).getTime();
    return makeGame({ createdAt, updatedAt: createdAt });
  };

  it("counts every started game per local day, oldest day first, with empty days as zero", () => {
    const games = [startedOn(11, 4), startedOn(11, 4, 23), startedOn(11, 2, 0)];
    expect(gamesPerDay(games, today(4), 4)).toEqual([
      { dateKey: "2026-12-01", count: 0 },
      { dateKey: "2026-12-02", count: 1 },
      { dateKey: "2026-12-03", count: 0 },
      { dateKey: "2026-12-04", count: 2 },
    ]);
  });

  it("counts games of any status", () => {
    const abandoned = makeGame({
      status: "abandoned",
      createdAt: today(4, 9).getTime(),
      updatedAt: today(4, 9).getTime(),
      finishedAt: today(4, 10).getTime(),
    });
    const completed = makeCompletedGame({ createdAt: today(4, 8).getTime() });
    expect(gamesPerDay([abandoned, completed], today(4), 1)).toEqual([
      { dateKey: "2026-12-04", count: 2 },
    ]);
  });

  it("ignores games before the first day and after today", () => {
    const games = [startedOn(11, 1, 23), startedOn(11, 2, 0), startedOn(11, 5, 0)];
    expect(gamesPerDay(games, today(4), 3).map((day) => day.count)).toEqual([1, 0, 0]);
  });

  it("covers the days across a month boundary", () => {
    const days = gamesPerDay([], new Date(2026, 2, 1, 12), 3).map((day) => day.dateKey);
    expect(days).toEqual(["2026-02-27", "2026-02-28", "2026-03-01"]);
  });

  it.each([0, -1, 1.5, Number.NaN])("returns no days for an invalid day count (%s)", (days) => {
    expect(gamesPerDay([startedOn(11, 4)], today(4), days)).toEqual([]);
  });

  it("returns all zero for no games", () => {
    expect(gamesPerDay([], today(4), 30)).toHaveLength(30);
    expect(gamesPerDay([], today(4), 30).every((day) => day.count === 0)).toBe(true);
  });
});
