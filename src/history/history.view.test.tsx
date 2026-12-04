import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { makeCompletedGame, makeGame, TEST_NOW } from "@/game/fixtures/game.fixtures";
import { renderApp } from "@/test/app-test.utils";

const games = [
  makeCompletedGame({ level: "beginner", createdAt: TEST_NOW, elapsedMs: 120_000, mistakes: 2 }),
  makeCompletedGame({ level: "beginner", createdAt: TEST_NOW + 10, elapsedMs: 240_000 }),
  makeGame({
    level: "beginner",
    status: "abandoned",
    createdAt: TEST_NOW + 20,
    updatedAt: TEST_NOW + 20,
    finishedAt: TEST_NOW + 30,
    elapsedMs: 5_000,
  }),
  makeGame({ level: "expert", createdAt: TEST_NOW + 40, updatedAt: TEST_NOW + 40, hintsUsed: 0 }),
  makeCompletedGame({
    level: "medium",
    isDaily: true,
    dailyDate: "2026-05-28",
    createdAt: TEST_NOW + 50,
    elapsedMs: 600_000,
  }),
];

async function openHistory() {
  const result = await renderApp({ games });
  await userEvent.click(screen.getByRole("button", { name: "History" }));
  return result;
}

const rows = () => within(screen.getByRole("list", { name: "Games" })).getAllByRole("listitem");

describe("History screen", () => {
  it("lists every game ever started, newest first, with status and values", async () => {
    await openHistory();
    const items = rows();
    expect(items).toHaveLength(5);
    expect(items[0]).toHaveTextContent("Medium · Daily");
    expect(items[0]).toHaveTextContent("Completed");
    expect(items[0]).toHaveTextContent("10:00");
    expect(items[1]).toHaveTextContent("Expert");
    expect(items[1]).toHaveTextContent("In progress");
    expect(items[2]).toHaveTextContent("Abandoned");
    expect(items[4]).toHaveTextContent("Mistakes 2");
    expect(items[4]).toHaveTextContent("Hints 0");
  });

  it("filters by level", async () => {
    await openHistory();
    await userEvent.click(screen.getByRole("button", { name: "Beginner" }));
    expect(rows()).toHaveLength(3);
    for (const row of rows()) expect(row).toHaveTextContent("Beginner");
  });

  it("shows completed count, best and average time per level from completed games only", async () => {
    await openHistory();
    const stats = screen.getByRole("table", { name: "Statistics per level" });
    const beginner = within(stats).getByRole("row", { name: /Beginner/ });
    expect(beginner).toHaveTextContent("Beginner22:003:00");
    const expert = within(stats).getByRole("row", { name: /Expert/ });
    expect(expert).toHaveTextContent("Expert0––");
  });

  it("continues an in-progress game when tapped", async () => {
    await openHistory();
    await userEvent.click(screen.getByRole("button", { name: "Continue Expert game" }));
    expect(screen.getByRole("table", { name: "Puzzle" })).toBeInTheDocument();
    expect(screen.getByText("Expert")).toBeInTheDocument();
  });

  it("shows a histogram of the games started per day over the last 30 days", async () => {
    // One timestamp for all three, so they fall on the same day even right after midnight.
    const startedAt = Date.now() - 1000;
    const recent = [
      makeGame({ level: "medium", createdAt: startedAt, updatedAt: startedAt }),
      makeCompletedGame({
        level: "medium",
        createdAt: startedAt,
        finishedAt: startedAt + 500,
        updatedAt: startedAt + 500,
      }),
      makeGame({ level: "beginner", createdAt: startedAt, updatedAt: startedAt }),
    ];
    await renderApp({ games: [...games, ...recent] });
    await userEvent.click(screen.getByRole("button", { name: "History" }));
    const histogram = screen.getByRole("region", { name: "Games per day" });
    expect(
      within(histogram).getByRole("img", { name: "Games started per day, last 30 days" }),
    ).toBeInTheDocument();
    expect(histogram).toHaveTextContent("3 games in the last 30 days, most on one day: 3.");
  });

  it("shows only games of the selected level in the histogram", async () => {
    const now = Date.now();
    await renderApp({
      games: [
        makeGame({ level: "medium", createdAt: now - 1000, updatedAt: now - 1000 }),
        makeGame({ level: "beginner", createdAt: now - 2000, updatedAt: now - 2000 }),
      ],
    });
    await userEvent.click(screen.getByRole("button", { name: "History" }));
    await userEvent.click(screen.getByRole("button", { name: "Medium" }));
    expect(screen.getByRole("region", { name: "Games per day" })).toHaveTextContent(
      "1 game in the last 30 days, most on one day: 1.",
    );
  });

  it("shows an empty histogram for games older than 30 days", async () => {
    await openHistory();
    expect(screen.getByRole("region", { name: "Games per day" })).toHaveTextContent(
      "0 games in the last 30 days, most on one day: 0.",
    );
  });

  it("shows an empty state without games", async () => {
    await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "History" }));
    expect(screen.getByText("No games yet.")).toBeInTheDocument();
  });
});
