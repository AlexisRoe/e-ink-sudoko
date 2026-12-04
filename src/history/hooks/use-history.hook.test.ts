import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeCompletedGame, makeGame, TEST_NOW } from "@/game/fixtures/game.fixtures";
import { useHistory } from "@/history/hooks/use-history.hook";
import { useNavigation } from "@/shared/store/navigation.store";
import { localDateKey } from "@/shared/utils/date.utils";
import { HISTOGRAM_DAYS } from "@/stats/constants/stats.constants";
import { renderAppHook } from "@/test/app-test.utils";

const now = () => TEST_NOW;

describe("useHistory", () => {
  it("shows no games, empty statistics and an empty heatmap without games", async () => {
    const { result } = await renderAppHook(() => useHistory(now));
    expect(result.current.games).toEqual([]);
    expect(result.current.levelRows.map((row) => row.stats.completed)).toEqual([0, 0, 0]);
    expect(result.current.perDay).toHaveLength(HISTOGRAM_DAYS);
    expect(result.current.playedInPeriod).toBe(0);
    expect(result.current.mostOnOneDay).toBe(0);
  });

  it("lists every game newest first with statistics for every level", async () => {
    const older = makeCompletedGame({ level: "beginner", createdAt: TEST_NOW - 2000 });
    const newer = makeGame({ level: "expert", createdAt: TEST_NOW - 1000 });
    const { result } = await renderAppHook(() => useHistory(now), { games: [older, newer] });
    expect(result.current.filter).toBe("all");
    expect(result.current.games.map((g) => g.id)).toEqual([newer.id, older.id]);
    expect(result.current.levelRows.map((row) => row.level)).toEqual([
      "beginner",
      "medium",
      "expert",
    ]);
    expect(result.current.levelRows[0]?.stats.completed).toBe(1);
    expect(result.current.playedInPeriod).toBe(2);
    expect(result.current.mostOnOneDay).toBe(2);
  });

  it("filters games, statistics and heatmap by level", async () => {
    const beginner = makeCompletedGame({ level: "beginner" });
    const expert = makeGame({ level: "expert" });
    const { result } = await renderAppHook(() => useHistory(now), { games: [beginner, expert] });
    act(() => result.current.setFilter("expert"));
    expect(result.current.filter).toBe("expert");
    expect(result.current.games.map((g) => g.id)).toEqual([expert.id]);
    expect(result.current.levelRows.map((row) => row.level)).toEqual(["expert"]);
    expect(result.current.playedInPeriod).toBe(1);
    act(() => result.current.setFilter("all"));
    expect(result.current.games).toHaveLength(2);
  });

  it.each(["", "Expert", "hard", "<script>", "__proto__"])(
    "ignores the unknown filter value %j",
    async (value) => {
      const { result } = await renderAppHook(() => useHistory(now));
      act(() => result.current.setFilter("medium"));
      act(() => result.current.setFilter(value));
      expect(result.current.filter).toBe("medium");
    },
  );

  it("lays out the last 30 days as Monday-first heatmap weeks with hidden days outside", async () => {
    const { result } = await renderAppHook(() => useHistory(now));
    const columns = result.current.heatmapColumns;
    expect(columns.every((week) => week.length === 7)).toBe(true);
    const visible = columns.flat().filter((cell) => !cell.hidden);
    expect(visible.map((cell) => cell.id)).toEqual(result.current.perDay.map((d) => d.dateKey));
    expect(visible.every((cell) => cell.level === 0)).toBe(true);
    const ids = columns.flat().map((cell) => cell.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("shades and labels today's cell by the games started today, capped at five", async () => {
    const started = Array.from({ length: 6 }, (_, index) =>
      makeGame({ createdAt: TEST_NOW - 1000 - index, updatedAt: TEST_NOW }),
    );
    const { result } = await renderAppHook(() => useHistory(now), { games: started });
    const todayKey = localDateKey(new Date(TEST_NOW));
    const cell = result.current.heatmapColumns.flat().find((c) => c.id === todayKey);
    expect(cell).toEqual({ id: todayKey, level: 5, label: `${todayKey}: 6 games` });
  });

  it("labels a day with one game in the singular and filters the heatmap by level", async () => {
    const beginner = makeGame({ level: "beginner", createdAt: TEST_NOW - 1000 });
    const expert = makeGame({ level: "expert", createdAt: TEST_NOW - 1000 });
    const { result } = await renderAppHook(() => useHistory(now), { games: [beginner, expert] });
    const todayKey = localDateKey(new Date(TEST_NOW));
    const today = () => result.current.heatmapColumns.flat().find((c) => c.id === todayKey);
    expect(today()?.level).toBe(2);
    act(() => result.current.setFilter("expert"));
    expect(today()).toEqual({ id: todayKey, level: 1, label: `${todayKey}: 1 game` });
  });

  it("opens a game and goes home", async () => {
    const game = makeGame();
    const { result } = await renderAppHook(() => useHistory(now), { games: [game] });
    act(() => result.current.openGame(game.id));
    expect(useNavigation.getState().route).toEqual({ name: "game", gameId: game.id });
    act(() => result.current.goHome());
    expect(useNavigation.getState().route).toEqual({ name: "home" });
  });
});
