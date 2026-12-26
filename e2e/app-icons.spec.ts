import { expect, type Page, test } from "@playwright/test";

/** What a decoded icon looks like: its pixel size and the white squares inside the black box. */
interface IconMeasurements {
  /** Pixel width of the file. */
  width: number;
  /** Pixel height of the file. */
  height: number;
  /** Every distinct side length of the white squares, measured across and down, in pixels. */
  squareSides: number[];
  /** White pixels inside the box. */
  whiteArea: number;
  /** Whether the icon is only pure black and pure white. */
  isBlackAndWhite: boolean;
}

/** Decodes an icon in the browser and measures it, so the test sees what a launcher would. */
function measureIcon(page: Page, src: string): Promise<IconMeasurements> {
  return page.evaluate(async (url) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no canvas");
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, width, height);
    const isBlack = (x: number, y: number) => data[(y * width + x) * 4] === 0;

    let isBlackAndWhite = true;
    let [left, top, right, bottom] = [width, height, 0, 0];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const [r, g, b, a] = data.slice((y * width + x) * 4, (y * width + x) * 4 + 4);
        if ((r !== 0 && r !== 255) || g !== r || b !== r || a !== 255) isBlackAndWhite = false;
        if (!isBlack(x, y)) continue;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }

    const sides = new Set<number>();
    let whiteArea = 0;
    for (let y = top; y <= bottom; y++) {
      let run = 0;
      for (let x = left; x <= right; x++) {
        if (!isBlack(x, y)) {
          run++;
          whiteArea++;
        } else if (run > 0) {
          sides.add(run);
          run = 0;
        }
      }
    }
    for (let x = left; x <= right; x++) {
      let run = 0;
      for (let y = top; y <= bottom; y++) {
        if (!isBlack(x, y)) run++;
        else if (run > 0) {
          sides.add(run);
          run = 0;
        }
      }
    }
    return { width, height, squareSides: [...sides], whiteArea, isBlackAndWhite };
  }, src);
}

test("the app installs under the name Sudoku", async ({ page, request }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Sudoku");
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ name: "Sudoku", short_name: "Sudoku" });
});

test("every icon has its declared size and equally big squares in pure black and white", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  const icons: { src: string; sizes: string }[] = [
    ...manifest.icons,
    { src: "/icons/apple-touch-icon.png", sizes: "180x180" },
    { src: "/icons/android-chrome-192x192.png", sizes: "192x192" },
    { src: "/icons/android-chrome-512x512.png", sizes: "512x512" },
    { src: "/icons/favicon-16x16.png", sizes: "16x16" },
    { src: "/icons/favicon-32x32.png", sizes: "32x32" },
    { src: "/icons/favicon-48x48.png", sizes: "48x48" },
  ];
  expect(icons).toHaveLength(16);

  for (const { src, sizes } of icons) {
    const icon = await measureIcon(page, src);
    expect(`${icon.width}x${icon.height}`, src).toBe(sizes);
    expect(icon.isBlackAndWhite, src).toBe(true);
    expect(icon.squareSides, src).toHaveLength(1);
    const side = icon.squareSides[0] ?? 0;
    expect(icon.whiteArea, src).toBe(6 * side * side);
  }
});

test("the favicon is a readable ICO file", async ({ page }) => {
  await page.goto("/");
  const icon = await measureIcon(page, "/favicon.ico");
  expect(icon.squareSides).toHaveLength(1);
});
