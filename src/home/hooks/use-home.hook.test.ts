import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeCompletedGame, makeGame, TEST_NOW } from "@/game/fixtures/game.fixtures";
import { useHome } from "@/home/hooks/use-home.hook";
import { useNavigation } from "@/shared/store/navigation.store";
import { renderAppHook } from "@/test/app-test.utils";

const now = () => TEST_NOW;

describe("useHome", () => {
  it("names today's date in the header", async () => {
    const { result } = await renderAppHook(() => useHome(now));
    expect(result.current.dateLabel).toBe(
      new Date(TEST_NOW).toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    );
  });

  it("offers nothing to continue and no results without games", async () => {
    const { result } = await renderAppHook(() => useHome(now));
    expect(result.current.continueGame).toBeNull();
    expect(result.current.results).toEqual([]);
    expect(result.current.streaks).toEqual({ current: 0, best: 0 });
    expect(result.current.dailyStreak).toBe(0);
  });

  it("offers the unfinished game with its level and progress, and opens it", async () => {
    const game = makeGame({ level: "medium", isDaily: true, dailyDate: "2026-05-28" });
    const { result } = await renderAppHook(() => useHome(now), { games: [game] });
    expect(result.current.continueGame?.text).toBe("Daily · Medium · 30/81");
    act(() => result.current.continueGame?.open());
    expect(useNavigation.getState().route).toEqual({ name: "game", gameId: game.id });
  });

  it("lists finished games as results", async () => {
    const game = makeCompletedGame();
    const { result } = await renderAppHook(() => useHome(now), { games: [game] });
    expect(result.current.results.map((g) => g.id)).toEqual([game.id]);
  });

  it("shows today's Daily as not started with a Play button", async () => {
    const { result } = await renderAppHook(() => useHome(now));
    expect(result.current.daily.text).toBe("Medium · Not started");
    expect(result.current.daily.buttonLabel).toBe("Play");
    expect(result.current.daily.disabled).toBe(false);
  });

  it("starts a new game at once when nothing would be abandoned", async () => {
    const { result } = await renderAppHook(() => useHome(now));
    act(() => result.current.chooseLevel("beginner"));
    expect(result.current.confirmLevel).toBeNull();
    await waitFor(() => expect(useNavigation.getState().route.name).toBe("game"));
  });

  it("asks before abandoning an unfinished game and changes nothing on cancel", async () => {
    const game = makeGame();
    const { result, services } = await renderAppHook(() => useHome(now), { games: [game] });
    act(() => result.current.chooseLevel("expert"));
    expect(result.current.confirmLevel).toBe("expert");
    act(() => result.current.cancelNewGame());
    expect(result.current.confirmLevel).toBeNull();
    expect(services.games.getState().games[game.id]?.status).toBe("in_progress");
    expect(useNavigation.getState().route).toEqual({ name: "home" });
  });

  it("abandons the unfinished game and starts the chosen level once confirmed", async () => {
    const game = makeGame();
    const { result, services } = await renderAppHook(() => useHome(now), { games: [game] });
    act(() => result.current.chooseLevel("expert"));
    act(() => result.current.confirmNewGame());
    await waitFor(() => expect(useNavigation.getState().route.name).toBe("game"));
    expect(services.games.getState().games[game.id]?.status).toBe("abandoned");
  });

  it.each([
    ["openHistory", { name: "history" }],
    ["openSettings", { name: "settings", returnTo: { name: "home" } }],
    ["openHowToPlay", { name: "how-to-play", returnTo: { name: "home" } }],
  ] as const)("%s shows its screen", async (action, route) => {
    const { result } = await renderAppHook(() => useHome(now));
    act(() => result.current[action]());
    expect(useNavigation.getState().route).toEqual(route);
  });
});
