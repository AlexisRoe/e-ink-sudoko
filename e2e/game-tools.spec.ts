import { expect, type Page, test } from "@playwright/test";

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
