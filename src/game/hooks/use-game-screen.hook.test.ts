import { act, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { makeCompletedGame, makeGame, TEST_NOW } from "@/game/fixtures/game.fixtures";
import { useGameScreen } from "@/game/hooks/use-game-screen.hook";
import { useNavigation } from "@/shared/store/navigation.store";
import { CLASSIC_SOLUTION } from "@/sudoku/fixtures/sudoku.fixtures";
import { renderAppHook } from "@/test/app-test.utils";

describe("useGameScreen", () => {
  it.each([
    ["a regular game", makeGame({ level: "medium" }), "Medium"],
    ["a daily game", makeGame({ level: "expert", isDaily: true }), "Daily · Expert"],
    ["an abandoned game", makeGame({ status: "abandoned" }), "Beginner · Abandoned"],
    [
      "an automatically solved game",
      makeGame({ status: "auto_solved" }),
      "Beginner · Solved automatically",
    ],
  ])("titles %s with its level and markers", async (_, game, title) => {
    const { result } = await renderAppHook(() => useGameScreen(game.id), { games: [game] });
    expect(result.current.title).toBe(title);
  });

  it("titles the screen Notes mode while notes mode is on", async () => {
    const game = makeGame();
    const { result } = await renderAppHook(() => useGameScreen(game.id), { games: [game] });
    act(() => result.current.play.toggleNotesMode());
    expect(result.current.title).toBe("Notes mode");
  });

  it("titles the screen with the technique of the last hint", async () => {
    const game = makeGame();
    const { result } = await renderAppHook(() => useGameScreen(game.id), { games: [game] });
    act(() => result.current.play.hint());
    expect(result.current.title).toMatch(/^Hint: (Naked|Hidden) single$/);
  });

  it("says a hint was revealed when no known technique finds its cell", async () => {
    // On an empty board no technique applies, so the hint reveals a cell instead.
    const empty = "0".repeat(81);
    const game = makeGame({ puzzle: empty, board: empty });
    const { result } = await renderAppHook(() => useGameScreen(game.id), { games: [game] });
    act(() => result.current.play.hint());
    expect(result.current.title).toBe("Hint: revealed");
  });

  it.each([
    ["restarts the puzzle", "restart"],
    ["fills in all notes", "fillNotes"],
  ] as const)("%s from the menu and closes it", async (_, action) => {
    const game = makeGame();
    const { result, services } = await renderAppHook(() => useGameScreen(game.id), {
      games: [game],
    });
    act(() => result.current.play.selectCell(2));
    act(() => result.current.play.typeDigit(9));
    act(() => result.current.openMenu());
    act(() => result.current[action]());
    expect(result.current.menuOpen).toBe(false);
    const saved = services.games.getState().games[game.id];
    expect(saved?.board.charAt(2)).toBe(action === "restart" ? "0" : "9");
    if (action === "fillNotes") expect(saved?.moves.at(-1)?.type).toBe("note");
  });

  it("has an empty title and nothing to play for an unknown game", async () => {
    const { result } = await renderAppHook(() => useGameScreen("missing"));
    expect(result.current.title).toBe("");
    expect(result.current.playable).toBe(false);
    expect(result.current.newBest).toBe(false);
  });

  it("abandons the game, saves it and returns home", async () => {
    const game = makeGame();
    const { result, services } = await renderAppHook(() => useGameScreen(game.id), {
      games: [game],
    });
    useNavigation.setState({ route: { name: "game", gameId: game.id } });
    act(() => result.current.abandon());
    expect(services.games.getState().games[game.id]?.status).toBe("abandoned");
    expect(useNavigation.getState().route).toEqual({ name: "home" });
  });

  it("solves the game automatically and closes the menu", async () => {
    const game = makeGame();
    const { result, services } = await renderAppHook(() => useGameScreen(game.id), {
      games: [game],
    });
    act(() => result.current.openMenu());
    expect(result.current.menuOpen).toBe(true);
    act(() => result.current.solve());
    expect(result.current.menuOpen).toBe(false);
    expect(result.current.autoSolved).toBe(true);
    expect(result.current.playable).toBe(false);
    expect(services.games.getState().games[game.id]?.board).toBe(game.solution);
  });

  it.each([
    ["abandoning", "abandon", "abandoned"],
    ["solving automatically", "solve", "auto_solved"],
  ] as const)("keeps the play time before %s the game", async (_, action, status) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(TEST_NOW);
      const game = makeGame({ elapsedMs: 60_000 });
      const { result, services } = await renderAppHook(() => useGameScreen(game.id), {
        games: [game],
      });
      vi.setSystemTime(TEST_NOW + 5_000);
      act(() => result.current[action]());
      const saved = services.games.getState().games[game.id];
      expect(saved?.status).toBe(status);
      expect(saved?.elapsedMs).toBe(65_000);
    } finally {
      vi.useRealTimers();
    }
  });

  it("flags a full board that is not the solution, but keeps the game playable", async () => {
    const wrong = CLASSIC_SOLUTION.charAt(2) === "9" ? "1" : "9";
    const board = `${CLASSIC_SOLUTION.slice(0, 2)}${wrong}${CLASSIC_SOLUTION.slice(3)}`;
    const game = makeGame({ board });
    const { result } = await renderAppHook(() => useGameScreen(game.id), { games: [game] });
    expect(result.current.boardFullUnsolved).toBe(true);
    expect(result.current.playable).toBe(true);
    expect(result.current.completed).toBe(false);
  });

  it.each([
    ["an unfinished board", makeGame()],
    ["a completed game", makeCompletedGame()],
  ])("does not flag %s as full and unsolved", async (_, game) => {
    const { result } = await renderAppHook(() => useGameScreen(game.id), { games: [game] });
    expect(result.current.boardFullUnsolved).toBe(false);
  });

  it.each([
    ["good", undefined],
    ["bad", 9],
  ] as const)("checks the board from the menu: %s", async (expected, digit) => {
    const game = makeGame();
    const { result, services } = await renderAppHook(() => useGameScreen(game.id), {
      games: [game],
    });
    if (digit) {
      act(() => result.current.play.selectCell(2));
      act(() => result.current.play.typeDigit(digit));
    }
    const before = services.games.getState().games[game.id];
    expect(result.current.checkResult).toBeNull();
    act(() => result.current.openMenu());
    act(() => result.current.checkBoard());
    expect(result.current.menuOpen).toBe(false);
    expect(result.current.checkResult).toBe(expected);
    expect(services.games.getState().games[game.id]).toEqual(before);
    act(() => result.current.closeCheck());
    expect(result.current.checkResult).toBeNull();
  });

  it("reports a first completion of a level as a new best time", async () => {
    const game = makeCompletedGame();
    const { result } = await renderAppHook(() => useGameScreen(game.id), { games: [game] });
    expect(result.current.completed).toBe(true);
    expect(result.current.newBest).toBe(true);
  });

  it("opens settings and How to play with a way back to the game", async () => {
    const game = makeGame();
    const { result } = await renderAppHook(() => useGameScreen(game.id), { games: [game] });
    const here = { name: "game", gameId: game.id };
    act(() => result.current.openSettings());
    expect(useNavigation.getState().route).toEqual({ name: "settings", returnTo: here });
    act(() => result.current.openHowToPlay());
    expect(useNavigation.getState().route).toEqual({ name: "how-to-play", returnTo: here });
  });

  it("starts a new game from the menu, closing it and abandoning the current game", async () => {
    const game = makeGame();
    const { result, services } = await renderAppHook(() => useGameScreen(game.id), {
      games: [game],
    });
    expect(result.current.newGameAbandons).toBe(true);
    act(() => result.current.openMenu());
    await act(async () => result.current.newGame("expert"));
    expect(result.current.menuOpen).toBe(false);
    await waitFor(() => expect(useNavigation.getState().route.name).toBe("game"));
    expect(services.games.getState().games[game.id]?.status).toBe("abandoned");
    const route = useNavigation.getState().route;
    const started = route.name === "game" ? services.games.getState().games[route.gameId] : null;
    expect(started?.level).toBe("expert");
  });
});
