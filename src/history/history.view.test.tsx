import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { makeCompletedGame, makeGame, TEST_NOW } from "@/game/game.fixtures";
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

  it("shows an empty state without games", async () => {
    await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "History" }));
    expect(screen.getByText("No games yet.")).toBeInTheDocument();
  });
});
