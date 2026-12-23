import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { Hct, QuantizerCelebi, Score, argbFromHex, argbFromRgb, hexFromArgb } from "@material/material-color-utilities";
import jpeg from "jpeg-js";
import { PNG } from "pngjs";
import { CliError } from "./logger";

/** Material samples a 128 × 128 image. More pixels take longer without changing the color. */
const SAMPLES = 128 * 128;

/** Below this, a color reads as white, gray or black with a slight tint. */
const MIN_CHROMA = 10;

function countPixels({ data }: { data: Uint8Array }) {
  const total = data.length / 4;
  const step = Math.max(1, Math.floor(total / SAMPLES));
  const pixels: number[] = [];
  for (let i = 0; i < total; i += step) {
    const [r, g, b, a] = data.subarray(i * 4, i * 4 + 4) as unknown as [number, number, number, number];
    if (a === 255) pixels.push(argbFromRgb(r, g, b));
  }
  return QuantizerCelebi.quantize(pixels, 128);
}

/** Logos are mostly flat, so an SVG's own colors are enough: no need to draw it. */
function countSvgColors(source: string) {
  const counts = new Map<number, number>();
  const add = (argb: number) => counts.set(argb, (counts.get(argb) ?? 0) + 1);
  for (const [, hex] of source.matchAll(/[:="'\s]#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)) add(argbFromHex(hex!));
  for (const [, r, g, b] of source.matchAll(/rgb\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*\)/gi)) add(argbFromRgb(Number(r), Number(g), Number(b)));
  return counts;
}

function countColors(file: Buffer) {
  if (file.subarray(1, 4).toString() === "PNG") return countPixels(PNG.sync.read(file));
  if (file[0] === 0xff && file[1] === 0xd8) return countPixels(jpeg.decode(file, { useTArray: true }));
  const text = file.toString("utf8");
  if (/<svg[\s>]/i.test(text)) return countSvgColors(text);
}

/** The color in an image that suits a theme best, by Material's own ranking. */
export function seedFromImage(path: string) {
  const name = basename(path);
  let file;
  try {
    file = readFileSync(path);
  } catch {
    throw new CliError(`Can't read the image ${path}`);
  }
  let colors;
  try {
    colors = countColors(file);
  } catch {
    throw new CliError(`Can't read ${name}. The file looks damaged.`);
  }
  if (!colors) throw new CliError(`${name} isn't a PNG, JPEG or SVG. Convert it to one of those first.`);
  // White has a hue too, so a white background would lend its weight to any JPEG noise tinted the same way.
  for (const argb of colors.keys()) if (Hct.fromInt(argb).chroma < MIN_CHROMA) colors.delete(argb);
  // Score falls back to Google Blue for black, white and gray images. 0 tells that apart from a real result.
  const [best] = Score.score(colors, { fallbackColorARGB: 0 });
  if (!best) throw new CliError(`${name} has no strong color to build a theme from. Pick one with --seed.`);
  return hexFromArgb(best).toUpperCase();
}
