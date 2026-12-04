import { expect, type Page, test } from "@playwright/test";

/** How far a frame edge may be off, in CSS pixels (sub-pixel rounding of the layout). */
const TOLERANCE_PX = 0.5;

/** A frame edge that does not lie on the outer edge of the grid line it should cover. */
interface Misalignment {
  cell: string;
  side: string;
  frame: number;
  expected: number;
}

/**
 * Checks every frame on the board: each side must end exactly where the neighbouring cell's white
 * area begins (or at the board's outer edge), so the frame covers that grid line completely, whether
 * it is a thin line, a thick box line or the board border.
 */
async function misalignedFrames(page: Page): Promise<{ frames: number; wrong: Misalignment[] }> {
  return page.evaluate((tolerance) => {
    const table = document.querySelector("[role='grid'][aria-label='Puzzle']") as HTMLTableElement;
    const cells = [...table.querySelectorAll<HTMLElement>(".eink-sudoku-board__cell")];
    const board = table.getBoundingClientRect();
    const wrong: Misalignment[] = [];
    const frames = [...table.querySelectorAll<HTMLElement>(".eink-sudoku-board__frame")];
    for (const frame of frames) {
      const owner = frame.parentElement as HTMLElement;
      const index = cells.indexOf(owner);
      const row = Math.floor(index / 9);
      const col = index % 9;
      const at = (r: number, c: number) => cells[r * 9 + c] as HTMLElement;
      const box = frame.getBoundingClientRect();
      const expected = {
        // The white area of the neighbour above ends where its own bottom line starts.
        top:
          row === 0
            ? board.top
            : at(row - 1, col).getBoundingClientRect().top + at(row - 1, col).clientHeight,
        left:
          col === 0
            ? board.left
            : at(row, col - 1).getBoundingClientRect().left + at(row, col - 1).clientWidth,
        right: col === 8 ? board.right : at(row, col + 1).getBoundingClientRect().left,
        bottom: row === 8 ? board.bottom : at(row + 1, col).getBoundingClientRect().top,
      };
      for (const side of ["top", "left", "right", "bottom"] as const) {
        if (Math.abs(box[side] - expected[side]) > tolerance) {
          wrong.push({
            cell: `r${row + 1}c${col + 1}`,
            side,
            frame: box[side],
            expected: expected[side],
          });
        }
      }
    }
    return { frames: frames.length, wrong };
  }, TOLERANCE_PX);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Beginner" }).click();
  await expect(page.getByRole("grid", { name: "Puzzle" })).toBeVisible();
});

test("highlighted cells are framed evenly over their grid lines on every side", async ({
  page,
}) => {
  const numbers = page.getByRole("group", { name: "Numbers" });
  let framed = 0;
  for (let digit = 1; digit <= 9; digit++) {
    const key = numbers.getByRole("button", { name: new RegExp(`^${digit},`) });
    await key.click();
    await expect(key).toHaveAttribute("aria-pressed", "true");
    // A random puzzle may hold no cell with this digit yet; then there is nothing to frame.
    const cellsWithDigit = await page
      .getByRole("button", { name: new RegExp(`^Row \\d, column \\d, ${digit}(,|$)`) })
      .count();
    const { frames, wrong } = await misalignedFrames(page);
    expect(frames).toBe(cellsWithDigit);
    expect(wrong).toEqual([]);
    framed += frames;
    // Tapping the digit again deselects it, so the next digit starts from a clean board.
    await key.click();
    await expect(key).toHaveAttribute("aria-pressed", "false");
  }
  expect(framed).toBeGreaterThan(0);
});

test("the selected cell is framed evenly at corners, box edges and inside boxes", async ({
  page,
}) => {
  // Corners, box edges and inner cells (1-based row, column).
  const positions = [
    [1, 1],
    [1, 9],
    [9, 1],
    [9, 9],
    [2, 2],
    [3, 3],
    [4, 4],
    [5, 5],
    [6, 7],
    [7, 3],
  ];
  for (const [row, col] of positions) {
    await page.getByRole("button", { name: new RegExp(`^Row ${row}, column ${col},`) }).click();
    // An empty cell opens the number picker; closing it keeps the cell selected.
    const picker = page.getByRole("dialog");
    if (await picker.isVisible()) await picker.getByRole("button", { name: "Close" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    const { frames, wrong } = await misalignedFrames(page);
    expect(frames).toBeGreaterThan(0);
    expect(wrong).toEqual([]);
  }
});
