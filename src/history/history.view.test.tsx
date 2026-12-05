import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { makeCompletedGame, makeGame, TEST_NOW } from "@/game/fixtures/game.fixtures";
import { localDateKey } from "@/shared/utils/date.utils";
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

  it("shows completed count, completion rate, best and average time per level", async () => {
    await openHistory();
    const stats = screen.getByRole("table", { name: "Statistics per level" });
    expect(within(stats).getByRole("columnheader", { name: "Rate" })).toBeInTheDocument();
    const beginner = within(stats).getByRole("row", { name: /Beginner/ });
    // 2 completed, 1 abandoned: 67 %.
    expect(beginner).toHaveTextContent("Beginner267%2:003:00");
    const expert = within(stats).getByRole("row", { name: /Expert/ });
    expect(expert).toHaveTextContent("Expert0–––");
  });

  it("continues an in-progress game when tapped", async () => {
    await openHistory();
    await userEvent.click(screen.getByRole("button", { name: "Continue Expert game" }));
    expect(screen.getByRole("grid", { name: "Puzzle" })).toBeInTheDocument();
    expect(screen.getByText("Expert")).toBeInTheDocument();
  });

  it("shows a heatmap of the games started per day over the last 30 days", async () => {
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
    const heatmap = screen.getByRole("region", { name: "Games started per day, last 30 days" });
    expect(
      within(heatmap).getByRole("heading", { name: "Games started per day, last 30 days" }),
    ).toBeInTheDocument();
    const todayKey = localDateKey(new Date(startedAt));
    expect(within(heatmap).getByRole("button", { name: `${todayKey}: 3 games` })).toHaveClass(
      "eink-heatmap__cell--level-3",
    );
    expect(within(heatmap).getAllByRole("button")).toHaveLength(30);
    expect(within(heatmap).getByText("Mon")).toBeInTheDocument();
    expect(heatmap).toHaveTextContent("3 games in the last 30 days, most on one day: 3.");
    const summary = within(heatmap).getByText("3 games in the last 30 days, most on one day: 3.");
    const firstCell = within(heatmap).getAllByRole("button")[0];
    // The description sits right under the heading, above the heatmap.
    expect(
      within(heatmap).getByRole("heading").compareDocumentPosition(summary) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      firstCell && summary.compareDocumentPosition(firstCell) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("shows only games of the selected level in the heatmap", async () => {
    const now = Date.now();
    await renderApp({
      games: [
        makeGame({ level: "medium", createdAt: now - 1000, updatedAt: now - 1000 }),
        makeGame({ level: "beginner", createdAt: now - 2000, updatedAt: now - 2000 }),
      ],
    });
    await userEvent.click(screen.getByRole("button", { name: "History" }));
    await userEvent.click(screen.getByRole("button", { name: "Medium" }));
    const heatmap = screen.getByRole("region", { name: "Games started per day, last 30 days" });
    expect(heatmap).toHaveTextContent("1 game in the last 30 days, most on one day: 1.");
    const todayKey = localDateKey(new Date(now - 1000));
    expect(within(heatmap).getByRole("button", { name: `${todayKey}: 1 game` })).toHaveClass(
      "eink-heatmap__cell--level-1",
    );
  });

  it("shows an empty heatmap for games older than 30 days", async () => {
    await openHistory();
    const heatmap = screen.getByRole("region", { name: "Games started per day, last 30 days" });
    expect(heatmap).toHaveTextContent("0 games in the last 30 days, most on one day: 0.");
    const cells = within(heatmap).getAllByRole("button");
    expect(cells).toHaveLength(30);
    for (const cell of cells) expect(cell).toHaveClass("eink-heatmap__cell--level-0");
  });

  it("returns home with Back, like the other screens", async () => {
    await openHistory();
    expect(screen.queryByRole("button", { name: "Home" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("heading", { name: "Sudoblo" })).toBeInTheDocument();
  });

  it("shows an empty state without games", async () => {
    await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "History" }));
    expect(screen.getByText("No games yet.")).toBeInTheDocument();
  });
});
