// Regenerates every app icon from public/favicon.svg: node scripts/icons.mjs
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const file = (name) => new URL(`../public/${name}`, import.meta.url);
const svg = await readFile(file("favicon.svg"));
const INK = "#141019";

/** The mark centred on ink; `scale` is its share of the canvas. */
const icon = async (size, scale, background = INK) => {
  const inner = Math.round(size * scale);
  const mark = await sharp(svg, { density: 72 * Math.ceil(inner / 24) }).resize(inner, inner).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background } }).composite([{ input: mark }]).png().toBuffer();
};

await writeFile(file("icon-192.png"), await icon(192, 0.68));
await writeFile(file("icon-512.png"), await icon(512, 0.68));
await writeFile(file("icon-maskable-512.png"), await icon(512, 0.52));
await writeFile(file("apple-touch-icon.png"), await icon(180, 0.66));

// An .ico file is a small directory followed by PNG data
const png = await icon(32, 1, { r: 0, g: 0, b: 0, alpha: 0 });
const header = Buffer.alloc(22);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);
header.writeUInt8(32, 6);
header.writeUInt8(32, 7);
header.writeUInt16LE(1, 10);
header.writeUInt16LE(32, 12);
header.writeUInt32LE(png.length, 14);
header.writeUInt32LE(22, 18);
await writeFile(file("favicon.ico"), Buffer.concat([header, png]));
