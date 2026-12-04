import { describe, expect, it } from "vitest";
import { makeCompletedGame, makeGame, TEST_NOW } from "@/game/fixtures/game.fixtures";
import type { GameRecord } from "@/game/types/game.types";
import {
  gamesNewestFirst,
  latestUnfinishedGame,
  recentResults,
  unfinishedRegularGames,
} from "@/game/utils/game-list.utils";

function byId(...games: GameRecord[]): Record<string, GameRecord> {
  return Object.fromEntries(games.map((game) => [game.id, game]));
}

describe("latestUnfinishedGame", () => {
  it("returns the unfinished game played most recently", () => {
    const older = makeGame({ updatedAt: TEST_NOW + 1 });
    const newer = makeGame({ updatedAt: TEST_NOW + 2, isDaily: true, dailyDate: "2026-12-04" });
    expect(latestUnfinishedGame(byId(older, newer, makeCompletedGame()))).toBe(newer);
  });

  it("returns null when every game is finished or there are none", () => {
    expect(latestUnfinishedGame({})).toBeNull();
    expect(latestUnfinishedGame(byId(makeCompletedGame()))).toBeNull();
  });
});

describe("unfinishedRegularGames", () => {
  it("ignores the daily puzzle and finished games", () => {
    const regular = makeGame();
    const daily = makeGame({ isDaily: true, dailyDate: "2026-12-04" });
    expect(unfinishedRegularGames(byId(regular, daily, makeCompletedGame()))).toEqual([regular]);
  });
});

describe("recentResults", () => {
  it("lists finished games newest first, at most five", () => {
    const finished = Array.from({ length: 7 }, (_, i) =>
      makeCompletedGame({ finishedAt: TEST_NOW + i * 1000, updatedAt: TEST_NOW + i * 1000 }),
    );
    const results = recentResults(byId(...finished, makeGame()));
    expect(results).toHaveLength(5);
    expect(results.map((game) => game.finishedAt)).toEqual(
      [6, 5, 4, 3, 2].map((i) => TEST_NOW + i * 1000),
    );
  });

  it("includes abandoned games", () => {
    const abandoned = makeGame({ status: "abandoned", finishedAt: TEST_NOW + 1 });
    expect(recentResults(byId(abandoned))).toEqual([abandoned]);
  });

  it("returns only the games there are when fewer than five, and none for none", () => {
    expect(recentResults(byId(makeCompletedGame(), makeCompletedGame()))).toHaveLength(2);
    expect(recentResults({})).toEqual([]);
  });
});

describe("gamesNewestFirst", () => {
  it("lists every game by start time, newest first, optionally one level", () => {
    const a = makeGame({ createdAt: TEST_NOW, level: "beginner" });
    const b = makeGame({ createdAt: TEST_NOW + 10, updatedAt: TEST_NOW + 10, level: "expert" });
    const c = makeCompletedGame({ createdAt: TEST_NOW + 5, level: "beginner" });
    expect(gamesNewestFirst(byId(a, b, c))).toEqual([b, c, a]);
    expect(gamesNewestFirst(byId(a, b, c), "beginner")).toEqual([c, a]);
  });
});
