import { expect, type Page } from "@playwright/test";

/** Waits until the service worker is active and controls the page, so the app works offline. */
export async function waitForOfflineReady(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
    await page.reload();
  }
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true);
}

/** The open game as the app stored it in IndexedDB. */
export interface StoredGame {
  puzzle: string;
  solution: string;
  board: string;
}

/** Reads the game in progress from IndexedDB, exactly as the app saved it. */
export async function readOpenGame(page: Page): Promise<StoredGame> {
  return page.evaluate(
    () =>
      new Promise<StoredGame>((resolve, reject) => {
        const open = indexedDB.open("sudoblo");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const request = open.result.transaction("records").objectStore("records").getAll();
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            const rows = request.result as (StoredGame & { status: string })[];
            const game = rows.find((row) => row.status === "in_progress");
            if (game) resolve({ puzzle: game.puzzle, solution: game.solution, board: game.board });
            else reject(new Error("No game in progress."));
          };
        };
      }),
  );
}

/** Fills every empty cell with the solution using number-first input. */
export async function solveWithNumberFirst(
  page: Page,
  game: { puzzle: string; solution: string },
): Promise<void> {
  const numbers = page.getByRole("group", { name: "Numbers" });
  for (let digit = 1; digit <= 9; digit++) {
    const cells = [...game.solution].flatMap((value, index) =>
      game.puzzle[index] === "0" && Number(value) === digit ? [index] : [],
    );
    if (cells.length === 0) continue;
    await numbers.getByRole("button", { name: new RegExp(`^${digit},`) }).click();
    for (const index of cells) {
      const row = Math.floor(index / 9) + 1;
      const col = (index % 9) + 1;
      await page.getByRole("button", { name: new RegExp(`^Row ${row}, column ${col},`) }).click();
    }
  }
}
