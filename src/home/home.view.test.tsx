import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { dailySeed } from "@/daily/services/daily.service";
import { makeCompletedGame, makeGame, TEST_NOW } from "@/game/fixtures/game.fixtures";
import { placeNumber, toggleNote } from "@/game/services/game.service";
import { DEFAULT_SETTINGS } from "@/settings/constants/settings.constants";
import { localDateKey } from "@/shared/utils/date.utils";
import { generatePuzzle } from "@/sudoku/services/generator.service";
import { renderApp } from "@/test/app-test.utils";

const today = () => localDateKey(new Date());

describe("Home screen", () => {
  it("shows New game levels, the Daily, streaks and navigation", async () => {
    await renderApp();
    expect(screen.getByRole("heading", { name: "Sudoblo" })).toBeInTheDocument();
    for (const level of ["Beginner", "Medium", "Expert"]) {
      expect(screen.getByRole("button", { name: level })).toBeInTheDocument();
    }
    expect(screen.getByRole("region", { name: "The Daily" })).toHaveTextContent("Not started");
    expect(screen.getByRole("region", { name: "Streaks" })).toHaveTextContent("0Day streak");
    expect(screen.getByRole("region", { name: "Streaks" })).toHaveTextContent("0Daily streak");
    for (const name of ["History", "Settings", "How to play"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("hides Continue when there is no unfinished game", async () => {
    await renderApp({ games: [makeCompletedGame()] });
    expect(screen.queryByRole("region", { name: "Continue" })).not.toBeInTheDocument();
  });

  it("shows Continue with level and progress for the unfinished game", async () => {
    const game = placeNumber(
      makeGame({ level: "medium" }),
      2,
      4,
      { autoRemoveNotes: true },
      TEST_NOW,
    );
    await renderApp({ games: [game] });
    expect(screen.getByRole("region", { name: "Continue" })).toHaveTextContent("Medium · 31/81");
  });

  it("Continue restores the exact board, notes, undo history and elapsed time", async () => {
    let game = makeGame({ elapsedMs: 42_000 });
    game = toggleNote(game, 3, 7, TEST_NOW);
    game = placeNumber(game, 2, 4, { autoRemoveNotes: true }, TEST_NOW);
    const { services } = await renderApp({ games: [game] });
    await userEvent.click(
      within(screen.getByRole("region", { name: "Continue" })).getByRole("button", {
        name: "Continue",
      }),
    );
    expect(screen.getByRole("button", { name: "Row 1, column 3, 4" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Row 1, column 4, empty, notes 7" }),
    ).toBeInTheDocument();
    const restored = services.games.getState().games[game.id];
    expect(restored?.moves).toEqual(game.moves);
    expect(restored?.elapsedMs).toBeGreaterThanOrEqual(42_000);
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByRole("button", { name: "Row 1, column 3, empty" })).toBeInTheDocument();
  });

  it("starts a new game instantly from the stock without asking when nothing is unfinished", async () => {
    const { services } = await renderApp();
    const stocked = services.puzzles.stock.getState().stock.expert[0];
    await userEvent.click(screen.getByRole("button", { name: "Expert" }));
    expect(screen.getByRole("grid", { name: "Puzzle" })).toBeInTheDocument();
    expect(screen.getByText("Expert")).toBeInTheDocument();
    const games = Object.values(services.games.getState().games);
    expect(games).toHaveLength(1);
    expect(games[0]).toMatchObject({ status: "in_progress", puzzle: stocked?.puzzle });
  });

  it("asks for confirmation before abandoning the unfinished game, then marks it abandoned", async () => {
    const unfinished = makeGame();
    const { services } = await renderApp({ games: [unfinished] });
    await userEvent.click(screen.getByRole("button", { name: "Medium" }));
    const dialog = screen.getByRole("dialog", { name: "Start a new game?" });
    expect(services.games.getState().games[unfinished.id]?.status).toBe("in_progress");

    await userEvent.click(within(dialog).getByRole("button", { name: "Start new game" }));
    await waitFor(() => expect(screen.getByRole("grid", { name: "Puzzle" })).toBeInTheDocument());
    expect(services.games.getState().games[unfinished.id]?.status).toBe("abandoned");
    expect(Object.values(services.games.getState().games)).toHaveLength(2);
  });

  it("keeps the unfinished game when the confirmation is cancelled", async () => {
    const unfinished = makeGame();
    const { services } = await renderApp({ games: [unfinished] });
    await userEvent.click(screen.getByRole("button", { name: "Beginner" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(services.games.getState().games[unfinished.id]?.status).toBe("in_progress");
    expect(Object.values(services.games.getState().games)).toHaveLength(1);
  });

  it("shows the last 5 results newest first", async () => {
    const finished = Array.from({ length: 7 }, (_, i) =>
      makeCompletedGame({
        level: i % 2 === 0 ? "beginner" : "expert",
        finishedAt: TEST_NOW + i * 86_400_000,
        updatedAt: TEST_NOW + i * 86_400_000,
        elapsedMs: (i + 1) * 60_000,
      }),
    );
    await renderApp({ games: finished });
    const list = screen.getByRole("list");
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(5);
    expect(items[0]).toHaveTextContent("7:00");
    expect(items[4]).toHaveTextContent("3:00");
    expect(items[0]).toHaveTextContent("Completed");
    expect(items[0]).toHaveTextContent("Hints 0");
  });

  it("shows only the results there are when fewer than five", async () => {
    await renderApp({
      games: [makeCompletedGame(), makeGame({ status: "abandoned", finishedAt: TEST_NOW + 5 })],
    });
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Completed");
    expect(items[1]).toHaveTextContent("Abandoned");
  });

  it("shows an empty state without results", async () => {
    await renderApp();
    expect(screen.getByText("No finished games yet.")).toBeInTheDocument();
  });

  it("shows the current and best day streak", async () => {
    const day = (offset: number) => {
      const date = new Date();
      date.setDate(date.getDate() - offset);
      date.setHours(12, 0, 0, 0);
      return date.getTime();
    };
    const games = [0, 1, 2].map((offset) =>
      makeCompletedGame({
        createdAt: day(offset) - 1000,
        finishedAt: day(offset),
        updatedAt: day(offset),
      }),
    );
    await renderApp({ games });
    const streaks = screen.getByRole("region", { name: "Streaks" });
    expect(streaks).toHaveTextContent("3Day streak");
    expect(streaks).toHaveTextContent("3Best streak");
  });

  it("shows the Daily streak, counting only days with a completed Daily", async () => {
    const day = (offset: number) => {
      const date = new Date();
      date.setDate(date.getDate() - offset);
      date.setHours(12, 0, 0, 0);
      return date;
    };
    const games = [0, 1, 2].map((offset) =>
      makeCompletedGame({
        isDaily: offset < 2,
        dailyDate: offset < 2 ? localDateKey(day(offset)) : null,
        createdAt: day(offset).getTime() - 1000,
        finishedAt: day(offset).getTime(),
        updatedAt: day(offset).getTime(),
      }),
    );
    await renderApp({ games });
    const streaks = screen.getByRole("region", { name: "Streaks" });
    expect(streaks).toHaveTextContent("3Day streak");
    expect(streaks).toHaveTextContent("2Daily streak");
  });

  describe("The Daily", () => {
    it("starts today's daily puzzle, generated from the date", async () => {
      const { services } = await renderApp();
      await userEvent.click(
        within(screen.getByRole("region", { name: "The Daily" })).getByRole("button", {
          name: "Play",
        }),
      );
      await waitFor(() => expect(screen.getByRole("grid", { name: "Puzzle" })).toBeInTheDocument());
      const [daily] = Object.values(services.games.getState().games);
      expect(daily).toMatchObject({
        isDaily: true,
        dailyDate: today(),
        level: DEFAULT_SETTINGS.dailyLevel,
      });
      expect(services.generator.calls).toEqual([DEFAULT_SETTINGS.dailyLevel]);
    });

    it("generates today's daily at the level chosen in the settings", async () => {
      const { services } = await renderApp({ settings: { dailyLevel: "beginner" } });
      const region = screen.getByRole("region", { name: "The Daily" });
      expect(region).toHaveTextContent("Beginner · Not started");
      await userEvent.click(within(region).getByRole("button", { name: "Play" }));
      await waitFor(() => expect(screen.getByRole("grid", { name: "Puzzle" })).toBeInTheDocument());
      const [daily] = Object.values(services.games.getState().games);
      expect(daily).toMatchObject({ isDaily: true, level: "beginner" });
      expect(services.generator.calls).toEqual(["beginner"]);
    });

    it("keeps the level of a daily already started when the setting changes", async () => {
      const daily = makeGame({ isDaily: true, dailyDate: today(), level: "expert" });
      await renderApp({ games: [daily], settings: { dailyLevel: "beginner" } });
      expect(screen.getByRole("region", { name: "The Daily" })).toHaveTextContent(
        "Expert · In progress",
      );
    });

    it("shows an open daily as in progress and continues it", async () => {
      const daily = makeGame({ isDaily: true, dailyDate: today() });
      await renderApp({ games: [daily] });
      const region = screen.getByRole("region", { name: "The Daily" });
      expect(region).toHaveTextContent("In progress");
      await userEvent.click(within(region).getByRole("button", { name: "Continue" }));
      expect(screen.getByText(/Daily/)).toBeInTheDocument();
    });

    it("shows a completed daily as completed and cannot play it again", async () => {
      const done = makeCompletedGame({ isDaily: true, dailyDate: today() });
      await renderApp({ games: [done] });
      const region = screen.getByRole("region", { name: "The Daily" });
      expect(region).toHaveTextContent("Completed");
      expect(within(region).getByRole("button", { name: "Done" })).toBeDisabled();
    });

    it("shows a daily solved automatically as done for today", async () => {
      const solved = makeCompletedGame({
        isDaily: true,
        dailyDate: today(),
        status: "auto_solved",
      });
      await renderApp({ games: [solved] });
      const region = screen.getByRole("region", { name: "The Daily" });
      expect(region).toHaveTextContent("Solved automatically");
      expect(within(region).getByRole("button", { name: "Done" })).toBeDisabled();
    });

    it("is the same puzzle as generated from today's seed", async () => {
      const { services } = await renderApp();
      await userEvent.click(
        within(screen.getByRole("region", { name: "The Daily" })).getByRole("button", {
          name: "Play",
        }),
      );
      await waitFor(() => expect(screen.getByRole("grid", { name: "Puzzle" })).toBeInTheDocument());
      const [daily] = Object.values(services.games.getState().games);
      // The test generator maps seeds to a few cached ones; the real worker uses the seed as is.
      const expected = generatePuzzle(DEFAULT_SETTINGS.dailyLevel, dailySeed(today()) % 4);
      expect(daily?.puzzle).toBe(expected.puzzle);
    });
  });
});
