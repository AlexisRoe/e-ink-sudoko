import { expect, type Page, test } from "@playwright/test";

/**
 * Portrait viewports of common e-ink devices, in CSS pixels: a small 6" phone-like reader, a 7.8"
 * reader and a 10.3" tablet.
 */
const PORTRAIT_VIEWPORTS = [
  { name: "6-inch reader", width: 360, height: 480 },
  { name: "7.8-inch reader", width: 468, height: 624 },
  { name: "10.3-inch tablet", width: 702, height: 936 },
] as const;

/** Smallest size of a tap target, CSS px (WCAG 2.5.5 and platform guidelines use 44–48). */
const MIN_TARGET_PX = 44;

/** Smallest font size of the "3 left" captions under the number keys, CSS px. */
const MIN_CAPTION_PX = 12;

/** Smallest acceptable board edge, as a share of the viewport width, so cells stay tappable. */
const MIN_BOARD_SHARE = 0.55;

/** How far the page may scroll before it counts as overflow, CSS px (sub-pixel rounding). */
const TOLERANCE_PX = 1;

async function startGame(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Beginner" }).click();
  await expect(page.getByRole("grid", { name: "Puzzle" })).toBeVisible();
}

for (const viewport of PORTRAIT_VIEWPORTS) {
  test.describe(`on a ${viewport.name} (${viewport.width}×${viewport.height})`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test("the whole game screen fits without scrolling", async ({ page }) => {
      await startGame(page);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollHeight - window.innerHeight,
      );
      expect(overflow).toBeLessThanOrEqual(TOLERANCE_PX);
      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflowX).toBeLessThanOrEqual(TOLERANCE_PX);
      for (const name of ["Undo", "Redo", "Erase", "Notes", "Hint 3", "Menu"]) {
        await expect(page.getByRole("button", { name, exact: true })).toBeInViewport({ ratio: 1 });
      }
      await expect(page.getByRole("group", { name: "Numbers" })).toBeInViewport({ ratio: 1 });
    });

    test("the board stays square and large enough to tap", async ({ page }) => {
      await startGame(page);
      const board = await page.getByRole("grid", { name: "Puzzle" }).boundingBox();
      expect(board).not.toBeNull();
      if (!board) return;
      expect(Math.abs(board.width - board.height)).toBeLessThanOrEqual(TOLERANCE_PX);
      expect(board.width).toBeGreaterThanOrEqual(viewport.width * MIN_BOARD_SHARE);
    });

    test("number keys are wide enough to tap and their captions readable", async ({ page }) => {
      await startGame(page);
      const keys = page.getByRole("group", { name: "Numbers" }).getByRole("button");
      await expect(keys).toHaveCount(9);
      for (const key of await keys.all()) {
        const box = await key.boundingBox();
        expect(box?.width).toBeGreaterThanOrEqual(MIN_TARGET_PX);
        expect(box?.height).toBeGreaterThanOrEqual(MIN_TARGET_PX);
      }
      const captionPx = await page.evaluate(() =>
        Number.parseFloat(
          getComputedStyle(document.querySelector(".eink-number-pad__caption") as Element).fontSize,
        ),
      );
      expect(captionPx).toBeGreaterThanOrEqual(MIN_CAPTION_PX);
    });

    test("every entry of the game menu can be reached", async ({ page }) => {
      await startGame(page);
      await page.getByRole("button", { name: "Menu", exact: true }).click();
      const entries = page.getByRole("dialog", { name: "Menu" }).getByRole("button");
      await expect(entries).toHaveCount(10); // the nine entries and Close
      for (const entry of await entries.all()) {
        // Centring instead of scrollIntoViewIfNeeded: the modal sits at a fractional offset, and
        // "if needed" stops scrolling a fraction of a pixel short of showing the last entry fully.
        await entry.evaluate((element) => element.scrollIntoView({ block: "center" }));
        await expect(entry).toBeInViewport({ ratio: 1 });
      }
    });

    test("every screen's Back button is large enough to tap", async ({ page }) => {
      await page.goto("/");
      for (const name of ["History", "Settings", "How to play"]) {
        await page.getByRole("button", { name, exact: true }).click();
        const back = page.getByRole("button", { name: "Back", exact: true });
        expect((await back.boundingBox())?.height).toBeGreaterThanOrEqual(MIN_TARGET_PX);
        await back.click();
      }
    });
  });
}

test("taps do not flash a highlight and the page does not bounce or pull to refresh", async ({
  page,
}) => {
  await startGame(page);
  const styles = await page.evaluate(() => {
    const cell = document.querySelector(".eink-sudoku-board__cell") as HTMLElement;
    const root = getComputedStyle(document.documentElement);
    return {
      tapHighlight: getComputedStyle(cell).getPropertyValue("-webkit-tap-highlight-color"),
      overscroll: root.overscrollBehaviorY,
    };
  });
  expect(styles.tapHighlight).toBe("rgba(0, 0, 0, 0)");
  expect(styles.overscroll).toBe("none");
});
