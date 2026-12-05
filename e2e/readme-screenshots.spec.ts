import { expect, type Page, test } from "@playwright/test";
import { readOpenGame, solveWithNumberFirst } from "./pwa.helpers";

/**
 * Regenerates the README screenshots in docs/screenshots/ (`npm run screenshots`). Skipped in the
 * normal end-to-end run: it checks nothing new, it only takes pictures of a realistic session at
 * the viewport of the other tests (824 × 1100, a 7.8" e-reader in portrait).
 */
test.skip(!process.env.UPDATE_SCREENSHOTS, "Run with npm run screenshots.");

/** A fixed day, so the date on the home screen and in the history does not change per run. */
const DAY = new Date("2026-12-05T10:00:00");

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `docs/screenshots/${name}.png`, animations: "disabled" });

const menu = (page: Page) => page.getByRole("dialog", { name: "Menu" });

async function openMenu(page: Page) {
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(menu(page)).toBeVisible();
}

const MINUTE = 60_000;
const DAY_MS = 24 * 60 * MINUTE;
let now = DAY.getTime();

/** Moves the clock to 10:00 on `offset` days from `DAY` (negative: earlier) and reloads the app. */
async function goToDay(page: Page, offset: number) {
  now = DAY.getTime() + offset * DAY_MS;
  await page.clock.setFixedTime(now);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sudoblo" })).toBeVisible();
}

/** Lets `minutes` of play time pass; the clock is fixed otherwise, so every time shown is stable. */
async function play(page: Page, minutes: number) {
  now += minutes * MINUTE;
  await page.clock.setFixedTime(now);
}

/** Plays the open game to the end in `minutes` with number-first input, then returns home. */
async function finishGame(page: Page, minutes: number) {
  await expect(page.getByRole("grid", { name: "Puzzle" })).toBeVisible();
  await play(page, minutes);
  await solveWithNumberFirst(page, await readOpenGame(page));
  await expect(page.getByRole("region", { name: /Well done/ })).toBeVisible();
  await page.getByRole("button", { name: "Home", exact: true }).click();
}

/** Places `count` of the missing `digit`s where the solution has them, leaving it selected. */
async function placeSome(page: Page, digit: number, count: number) {
  const { board, solution } = await readOpenGame(page);
  const cells = [...solution]
    .flatMap((value, index) => (board[index] === "0" && Number(value) === digit ? [index] : []))
    .slice(0, count);
  await page
    .getByRole("group", { name: "Numbers" })
    .getByRole("button", { name: new RegExp(`^${digit},`) })
    .click();
  for (const index of cells) {
    const name = new RegExp(`^Row ${Math.floor(index / 9) + 1}, column ${(index % 9) + 1},`);
    await page.getByRole("button", { name }).click();
  }
}

test("README screenshots", async ({ page }) => {
  test.setTimeout(300_000);
  // History for the home and history screens: the Daily on five days in a row (streaks of 5) and a
  // few other games in between (the heatmap).
  const extra: Record<number, ("Beginner" | "Medium")[]> = {
    [-3]: ["Beginner"],
    0: ["Beginner", "Medium"],
  };
  for (let offset = -4; offset <= 0; offset++) {
    await goToDay(page, offset);
    await page.getByRole("region", { name: "The Daily" }).getByRole("button").click();
    await finishGame(page, 11 + offset);
    for (const level of extra[offset] ?? []) {
      await page.getByRole("button", { name: level, exact: true }).click();
      await finishGame(page, level === "Beginner" ? 6 : 9);
    }
  }

  // A Medium game in progress: some 7s, highlighted, then a hint, named in the header.
  await page.getByRole("button", { name: "Medium", exact: true }).click();
  await expect(page.getByRole("grid", { name: "Puzzle" })).toBeVisible();
  await play(page, 4);
  await placeSome(page, 7, 3);
  await page.getByRole("button", { name: /^Hint/ }).click();
  await expect(page.getByText(/^Hint: /)).toBeVisible();
  await shot(page, "game");

  await openMenu(page);
  await shot(page, "menu");

  await menu(page).getByRole("button", { name: "Fill in all notes" }).click();
  await page.getByRole("button", { name: "Notes", exact: true }).click();
  await expect(page.getByText("Notes mode")).toBeVisible();
  await shot(page, "notes-mode");
  await page.getByRole("button", { name: "Notes", exact: true }).click();
  await page.getByRole("button", { name: "Undo", exact: true }).click();

  await openMenu(page);
  await menu(page).getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sudoblo" })).toBeVisible();
  await shot(page, "home");

  for (const [button, heading, name] of [
    ["History", "History", "history"],
    ["Settings", "Settings", "settings"],
    ["How to play", "How to play", "how-to-play"],
  ] as const) {
    await page.getByRole("button", { name: button, exact: true }).click();
    await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
    await shot(page, name);
    await page.getByRole("button", { name: "Back", exact: true }).click();
  }

  // Last, so the home screen above still offers to continue the Medium game.
  await page.getByRole("region", { name: "Continue" }).getByRole("button").click();
  await openMenu(page);
  await menu(page).getByRole("button", { name: "Solve puzzle" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Solve puzzle" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await shot(page, "auto-solved");
});
