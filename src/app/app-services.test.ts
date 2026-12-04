import { describe, expect, it } from "vitest";
import { closeStaleDailies } from "@/app/app-services";
import { makeCompletedGame, makeGame } from "@/game/fixtures/game.fixtures";
import { createTestServices } from "@/test/app-test.utils";

/** Local noon of 2026-12-04, the "now" of these tests. */
const NOW = new Date(2026, 11, 4, 12).getTime();

describe("closeStaleDailies", () => {
  it("abandons open Dailies at least two days old and leaves everything else alone", () => {
    const services = createTestServices();
    const old = makeGame({ isDaily: true, dailyDate: "2026-12-01", elapsedMs: 30_000 });
    const yesterday = makeGame({ isDaily: true, dailyDate: "2026-12-03" });
    const today = makeGame({ isDaily: true, dailyDate: "2026-12-04" });
    const regular = makeGame({ createdAt: 0 });
    const done = makeCompletedGame({ isDaily: true, dailyDate: "2026-11-01" });
    services.games.getState().replaceGames([old, yesterday, today, regular, done]);

    closeStaleDailies(services, NOW);

    const games = services.games.getState().games;
    expect(games[old.id]).toMatchObject({
      status: "abandoned",
      finishedAt: NOW,
      elapsedMs: 30_000,
      board: old.board,
    });
    expect(games[yesterday.id]).toEqual(yesterday);
    expect(games[today.id]).toEqual(today);
    expect(games[regular.id]).toEqual(regular);
    expect(games[done.id]).toEqual(done);
  });

  it("changes nothing when there are no games", () => {
    const services = createTestServices();
    closeStaleDailies(services, NOW);
    expect(services.games.getState().games).toEqual({});
  });
});
