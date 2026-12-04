import { readFile, writeFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { waitForOfflineReady } from "./pwa.helpers";

/** The built service worker served by the preview server (read from disk on every request). */
const SERVICE_WORKER_FILE = new URL("../dist/sw.js", import.meta.url);

/** Appended to the service worker to make a "new release" that can say which version it is. */
const NEW_RELEASE = `
self.addEventListener("message", (event) => {
  if (event.data === "version?") event.source.postMessage("v2");
});
`;

test("a new version found during a game does not reload the page; the next launch runs it", async ({
  context,
}) => {
  const original = await readFile(SERVICE_WORKER_FILE, "utf8");
  try {
    const page = await context.newPage();
    await page.goto("/");
    await waitForOfflineReady(page);
    await page.getByRole("button", { name: "Beginner" }).click();
    await expect(page.getByRole("table", { name: "Puzzle" })).toBeVisible();
    await page.evaluate(() => {
      (window as unknown as { marker: string }).marker = "same document";
    });

    // A new release is published while the game is open, and the browser finds it.
    await writeFile(SERVICE_WORKER_FILE, `${original}${NEW_RELEASE}`);
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration?.update();
    });
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const registration = await navigator.serviceWorker.getRegistration();
          return registration?.waiting?.state ?? null;
        }),
      )
      .toBe("installed");

    // It waits: no reload, the game is still on screen.
    expect(await page.evaluate(() => (window as unknown as { marker?: string }).marker)).toBe(
      "same document",
    );
    await expect(page.getByRole("table", { name: "Puzzle" })).toBeVisible();

    // Next launch: every window closed, then the app opened again runs the new version.
    await page.close();
    const next = await context.newPage();
    await next.goto("/");
    await expect(next.getByRole("heading", { name: "Sudoblo" })).toBeVisible();
    const version = await next.evaluate(
      () =>
        new Promise<string>((resolve) => {
          navigator.serviceWorker.addEventListener("message", (event) =>
            resolve(String(event.data)),
          );
          void navigator.serviceWorker.ready.then((registration) =>
            registration.active?.postMessage("version?"),
          );
          setTimeout(() => resolve("no answer"), 5000);
        }),
    );
    expect(version).toBe("v2");
  } finally {
    await writeFile(SERVICE_WORKER_FILE, original);
  }
});
