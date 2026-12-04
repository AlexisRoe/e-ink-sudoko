import { expect, test } from "@playwright/test";

test("a game can be played with the keyboard", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Beginner" }).click();
  await expect(page.getByRole("grid", { name: "Puzzle" })).toBeVisible();

  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Menu" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: /^Row 1, column 1,/ })).toBeFocused();

  // Reach the first empty cell with the arrow keys, type a number into it and erase it again.
  const cells = page.getByRole("grid", { name: "Puzzle" }).getByRole("button");
  const labels = await cells.evaluateAll((all) => all.map((b) => b.getAttribute("aria-label")));
  const empty = labels.findIndex((label) => label?.includes("empty"));
  expect(empty).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < empty % 9; i++) await page.keyboard.press("ArrowRight");
  for (let i = 0; i < Math.floor(empty / 9); i++) await page.keyboard.press("ArrowDown");
  const target = cells.nth(empty);
  await expect(target).toBeFocused();
  await page.keyboard.press("7");
  await expect(target).toHaveAccessibleName(/, 7(,|$)/);
  await page.keyboard.press("Backspace");
  await expect(target).toHaveAccessibleName(/, empty/);
});
