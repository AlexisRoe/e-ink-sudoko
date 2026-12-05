import { expect, type Page, test } from "@playwright/test";
import { readOpenGame } from "./pwa.helpers";

/** Opens a new Beginner game and returns its first empty cell. */
async function startGame(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Beginner" }).click();
  const board = page.getByRole("grid", { name: "Puzzle" });
  await expect(board).toBeVisible();
  const cells = board.getByRole("button");
  const labels = await cells.evaluateAll((all) => all.map((b) => b.getAttribute("aria-label")));
  const empty = labels.findIndex((label) => label?.includes("empty"));
  expect(empty).toBeGreaterThanOrEqual(0);
  return cells.nth(empty);
}

async function menuAction(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("dialog", { name: "Menu" }).getByRole("button", { name }).click();
}

test("undo and redo a move, fill in all notes and restart the puzzle", async ({ page }) => {
  const target = await startGame(page);
  const redo = page.getByRole("button", { name: "Redo", exact: true });
  await expect(redo).toBeDisabled();

  await target.click();
  await page.getByRole("dialog").getByRole("button", { name: "7", exact: true }).click();
  await expect(target).toHaveAccessibleName(/, 7(,|$)/);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(target).toHaveAccessibleName(/, empty/);
  await redo.click();
  await expect(target).toHaveAccessibleName(/, 7(,|$)/);

  await page.getByRole("button", { name: "Erase", exact: true }).click();
  await menuAction(page, "Fill in all notes");
  await expect(target).toHaveAccessibleName(/, empty, (selected, )?notes [1-9 ]+$/);

  await target.click();
  await page.getByRole("dialog").getByRole("button", { name: "7", exact: true }).click();
  await menuAction(page, "Restart puzzle");
  const confirm = page.getByRole("dialog", { name: "Restart puzzle?" });
  await confirm.getByRole("button", { name: "Restart puzzle" }).click();
  await expect(target).toHaveAccessibleName(/, empty(, selected)?$/);
});

/** The board cell button for a 0-based cell index. */
function cellAt(page: Page, index: number) {
  const row = Math.floor(index / 9) + 1;
  const col = (index % 9) + 1;
  return page.getByRole("button", { name: new RegExp(`^Row ${row}, column ${col},`) });
}

test("the number modal disables a number once all nine of it are placed", async ({ page }) => {
  await startGame(page);
  const game = await readOpenGame(page);
  const emptyCells = [...game.puzzle].flatMap((value, index) => (value === "0" ? [index] : []));
  const digitOf = (index: number) => Number(game.solution[index]);
  const other = emptyCells[0] as number;
  const done = [1, 2, 3, 4, 5, 6, 7, 8, 9].find(
    (digit) => digit !== digitOf(other) && emptyCells.some((index) => digitOf(index) === digit),
  ) as number;

  const numbers = page.getByRole("group", { name: "Numbers" });
  const doneKey = numbers.getByRole("button", { name: new RegExp(`^${done},`) });
  await doneKey.click();
  for (const index of emptyCells.filter((cell) => digitOf(cell) === done)) {
    await cellAt(page, index).click();
  }
  await expect(doneKey).toHaveAccessibleName(`${done}, done`);
  await doneKey.click();

  await cellAt(page, other).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: String(done), exact: true })).toBeDisabled();
  const right = dialog.getByRole("button", { name: String(digitOf(other)), exact: true });
  await expect(right).toBeEnabled();
  await right.click();
  await expect(cellAt(page, other)).toHaveAccessibleName(new RegExp(`, ${digitOf(other)}(,|$)`));
});
