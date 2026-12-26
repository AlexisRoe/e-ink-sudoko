/**
 * Draws every app icon into `public/`. Run it with `npm run icons` after changing the design.
 *
 * The icon is a 3x3 Sudoku box with one black cell per row and column. Each size is laid out in whole
 * pixels instead of scaling one drawing, so all nine cells are equally big and stay sharp on e-ink.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";

const BLACK = 0;
const WHITE = 255;

/** Column of the black cell in each row. */
const BLACK_COLUMNS = [1, 2, 0];

/** Share of the icon the box covers. Maskable icons stay inside the circle launchers may crop to. */
const BOX_SHARE = 0.78;
const MASKABLE_BOX_SHARE = 0.56;
/** Favicons are tiny, so the box uses all the room there is. */
const FAVICON_BOX_SHARE = 1;

/** Line widths as a share of the box. */
const FRAME_SHARE = 0.08;
const LINE_SHARE = 0.053;

const FAVICON_SIZES = [16, 32, 48];
const APP_ICON_SIZES = [72, 96, 128, 144, 152, 192, 384, 512];
const ANDROID_SIZES = [192, 512];
const MASKABLE_SIZES = [192, 512];
const APPLE_TOUCH_SIZE = 180;

/** Whole-pixel layout of the box: line widths, cell size and the margin that centres it. */
function layout(size, share) {
  const target = size * share;
  const line = Math.max(1, Math.round(target * LINE_SHARE));
  const frame = Math.max(1, Math.round(target * FRAME_SHARE));
  let cell = Math.round((target - 2 * frame - 2 * line) / 3);
  // The box is only centred exactly when its width is even, like every icon size; an even cell does that.
  if (cell % 2 === 1) cell -= 1;
  const width = 3 * cell + 2 * line + 2 * frame;
  return { line, frame, cell, width, margin: (size - width) / 2 };
}

/** Greyscale pixels of one icon, row by row. */
function draw(size, share) {
  const { line, frame, cell, width, margin } = layout(size, share);
  const pixels = Buffer.alloc(size * size, WHITE);
  const fill = (x, y, side, value) => {
    for (let row = y; row < y + side; row++) {
      pixels.fill(value, row * size + x, row * size + x + side);
    }
  };
  fill(margin, margin, width, BLACK);
  BLACK_COLUMNS.forEach((blackColumn, row) => {
    for (let column = 0; column < 3; column++) {
      if (column === blackColumn) continue;
      const start = margin + frame;
      fill(start + column * (cell + line), start + row * (cell + line), cell, WHITE);
    }
  });
  return pixels;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

/** One icon as an opaque 8-bit greyscale PNG. */
function png(size, share = BOX_SHARE) {
  const pixels = draw(size, share);
  const rows = [];
  for (let y = 0; y < size; y++) {
    rows.push(Buffer.from([0]), pixels.subarray(y * size, (y + 1) * size));
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.writeUInt8(8, 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.concat(rows), { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** The favicon sizes in one ICO file. */
function ico(sizes) {
  const images = sizes.map((size) => png(size, FAVICON_BOX_SHARE));
  const header = Buffer.alloc(6 + 16 * sizes.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  images.forEach((image, index) => {
    const entry = 6 + 16 * index;
    header.writeUInt8(sizes[index], entry);
    header.writeUInt8(sizes[index], entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(8, entry + 6);
    header.writeUInt32LE(image.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += image.length;
  });
  return Buffer.concat([header, ...images]);
}

const publicDir = fileURLToPath(new URL("../public", import.meta.url));
const iconsDir = join(publicDir, "icons");
mkdirSync(iconsDir, { recursive: true });
const save = (name, data) => writeFileSync(join(iconsDir, name), data);

writeFileSync(join(publicDir, "favicon.ico"), ico(FAVICON_SIZES));
for (const size of FAVICON_SIZES) {
  save(`favicon-${size}x${size}.png`, png(size, FAVICON_BOX_SHARE));
}
for (const size of APP_ICON_SIZES) save(`icon-${size}x${size}.png`, png(size));
for (const size of ANDROID_SIZES) save(`android-chrome-${size}x${size}.png`, png(size));
for (const size of MASKABLE_SIZES) {
  save(`icon-${size}x${size}-maskable.png`, png(size, MASKABLE_BOX_SHARE));
}
save("apple-touch-icon.png", png(APPLE_TOUCH_SIZE));
