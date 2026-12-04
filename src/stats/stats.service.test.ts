import { describe, expect, it } from "vitest";
import { makeCompletedGame, makeGame } from "@/game/game.fixtures";
import { computeStreaks, isNewBestTime, levelStats } from "@/stats/stats.service";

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
