import { type Lettering, glide, letterMorph } from "@/registry/lib/letter-morph";
import { type Mask, type MorphLetter, clamp, mix, nearest, wordMorph } from "@/registry/lib/word-morph";

/**
 * The frames between two things on the page. Both are read off it as ink, and every
 * frame is painted on a canvas right where they are, so that nothing jumps when the
 * canvas takes over or hands back.
 */

interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

type Paint = (ctx: CanvasRenderingContext2D) => void;

const paints = ["color", "fill", "fill-rule", "fill-opacity", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-opacity", "stroke-dasharray", "opacity"];
const unseen = new Set(["none", "transparent", "rgba(0, 0, 0, 0)"]);

/**
 * Read the actual rendered SVG. This also works with ref-forwarding icons,
 * components that wrap an SVG, and custom marks built from several paths.
 * A silhouette has everything visible in solid black.
 */
async function snapshot(svg: SVGSVGElement, width: number, height: number, silhouette: boolean) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const nodes = [svg, ...svg.querySelectorAll("*")];
  const clones = [copy, ...copy.querySelectorAll<SVGElement>("*")];
  for (const [i, node] of nodes.entries()) {
    const style = getComputedStyle(node);
    const solid = silhouette && !node.closest("mask");
    for (const key of paints) {
      let value = style.getPropertyValue(key);
      if (solid && (key === "fill" || key === "stroke")) value = unseen.has(value) ? "none" : "#000";
      if (solid && key.endsWith("opacity")) value = Number(value) ? "1" : "0";
      if (!value || value.includes("url(")) continue;
      clones[i]!.setAttribute(key, value);
      // An inline style would win over the attribute.
      clones[i]!.style?.removeProperty(key);
    }
  }
  if (!copy.hasAttribute("viewBox")) copy.setAttribute("viewBox", `0 0 ${svg.clientWidth} ${svg.clientHeight}`);
  copy.style.width = `${width}px`;
  copy.style.height = `${height}px`;
  const image = new Image();
  image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(copy));
  await image.decode();
  return image;
}

/** Set `ctx` in the type of `style`. */
function typeset(ctx: CanvasRenderingContext2D, style: CSSStyleDeclaration) {
  ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  ctx.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
  ctx.wordSpacing = style.wordSpacing;
  ctx.fontKerning = style.fontKerning as CanvasFontKerning;
  ctx.fontVariantCaps = style.fontVariantCaps as CanvasFontVariantCaps;
  ctx.direction = style.direction === "rtl" ? "rtl" : "ltr";
  ctx.textAlign = "left";
}

/** Paint a box of the page, at `scale` pixels to one CSS pixel. */
function raster({ x, y, width, height }: Area, scale: number, paint: Paint) {
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  ctx.canvas.width = Math.max(1, Math.round(width * scale));
  ctx.canvas.height = Math.max(1, Math.round(height * scale));
  ctx.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
  paint(ctx);
  return ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
}

/** The alpha of an image, 0 to 1, with every 2×2 pixels made one. */
function inkOf({ width: wide, height: high, data }: ImageData): Mask {
  const width = wide >> 1, height = high >> 1;
  const ink = new Float32Array(width * height);
  const row = wide * 4;
  for (let y = 0, at = 0; y < height; y++) {
    for (let x = 0, i = y * 2 * row + 3; x < width; x++, at++, i += 8) ink[at] = (data[i]! + data[i + 4]! + data[i + row]! + data[i + row + 4]!) / 1020;
  }
  return { width, height, data: ink };
}

/** Colors to paint with. A point on the morph's grid is `scale` pixels of the image each way from `x` and `y`. */
interface Dye {
  image: HTMLCanvasElement;
  x: number;
  y: number;
  scale: number;
}

/** What a CSS color comes to. */
const pixel = (color: string) => raster({ x: 0, y: 0, width: 1, height: 1 }, 1, (ctx) => {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
}).data;

/**
 * The colors in `ink`, carried outwards so they can be stretched past their own edge.
 * Null when there's nothing but one opaque `color`.
 */
function dye(image: ImageData, ink: ImageData, [r, g, b]: Uint8ClampedArray): HTMLCanvasElement | null {
  const { width, height, data } = image;
  const seed = new Uint8Array(width * height);
  let plain = true;
  for (let i = 0; i < seed.length; i++) {
    const cover = ink.data[i * 4 + 3]!;
    if (cover < 160) continue;
    seed[i] = 1;
    data[i * 4 + 3] = (data[i * 4 + 3]! * 255) / cover;
    const off = Math.abs(data[i * 4]! - r!) + Math.abs(data[i * 4 + 1]! - g!) + Math.abs(data[i * 4 + 2]! - b!) + 255 - data[i * 4 + 3]!;
    if (off > 24) plain = false;
  }
  if (plain) return null;
  const from = nearest(seed, width, height);
  for (let i = 0; i < seed.length; i++) if (!seed[i] && from[i]! >= 0) data.copyWithin(i * 4, from[i]! * 4, from[i]! * 4 + 4);
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.canvas.width = width;
  ctx.canvas.height = height;
  ctx.putImageData(image, 0, 0);
  return ctx.canvas;
}

/** Whether every solid pixel of `image` has the color it was painted in. Emoji and color fonts bring their own. */
function isPlain({ data }: ImageData, [r, g, b, a]: Uint8ClampedArray): boolean {
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! > a! * 0.9 && Math.abs(data[i]! - r!) + Math.abs(data[i + 1]! - g!) + Math.abs(data[i + 2]! - b!) > 24) return false;
  }
  return true;
}

/** How high ink is over row `base` on average, from its alpha in every `every`th value. */
function rise(alpha: ArrayLike<number>, every: number, width: number, base: number): number {
  let [ink, height] = [0, 0];
  for (let y = 0, i = every - 1; y < base; y++) {
    let row = 0;
    for (let x = 0; x < width; x++, i += every) row += alpha[i]!;
    ink += row;
    height += row * (base - y - 0.5);
  }
  return height / ink;
}

/** Where a point on the morph's grid goes on the canvas. */
interface View {
  x: number;
  y: number;
  scale: number;
  /** The scale from top to bottom, when that's another. */
  tall?: number;
}

/** Add the outline that `morph` calls it with to the path of `screen`. */
const tracer = (screen: CanvasRenderingContext2D, { x, y, scale, tall = scale }: View) => (px: Float32Array, py: Float32Array, length: number) => {
  screen.moveTo(x + (px[0]! + 0.5) * scale, y + (py[0]! + 0.5) * tall);
  for (let i = 1; i < length; i++) screen.lineTo(x + (px[i]! + 0.5) * scale, y + (py[i]! + 0.5) * tall);
  screen.closePath();
};

/** Fill the path with the letters' colors: strips, each with its own mix of before and after, cut to the outline. */
function tint(screen: CanvasRenderingContext2D, { x, y, scale, tall = scale }: View, letters: readonly MorphLetter[], before: Dye | null, after: Dye | null) {
  const { width, height } = screen.canvas;
  screen.globalCompositeOperation = "lighter";
  for (const [i, letter] of letters.entries()) {
    const { now, icon, word: home } = letter;
    const [last, next] = [letters[i - 1], letters[i + 1]];
    const start = last ? (last.now.x + last.now.w / 2 + now.x - now.w / 2) / 2 : now.x - now.w / 2;
    const end = next ? (next.now.x - next.now.w / 2 + now.x + now.w / 2) / 2 : now.x + now.w / 2;
    const from = last ? Math.round(x + start * scale) : 0;
    const to = next ? Math.round(x + end * scale) : width;
    // In thin slices, so colors run on from one letter into the next.
    const thin = before ? Math.max(1, Math.ceil((end - start) * scale / 12)) : to - from;
    for (let slice = from; slice < to; slice += thin) {
      const size = Math.min(thin, to - slice);
      const at = (slice + size / 2 - x) / scale;
      const side = at < now.x ? last : next;
      const reach = at < now.x ? now.x - start : end - now.x;
      const share = side ? clamp(Math.abs(at - now.x) / reach) / 2 : 0;
      const blend = (own: number, other = own) => own + (other - own) * share;
      const done = blend(letter.done, side?.done);
      screen.globalAlpha = 1 - done;
      if (!before) screen.fillRect(slice, 0, size, height);
      else if (done < 1) {
        const half = blend(now.h, side?.now.h);
        const middle = blend(now.y, side?.now.y);
        const u = icon.x + icon.w * (0.5 + (at - now.x) / reach / 2);
        const w = (icon.w * size) / scale / reach / 2;
        screen.drawImage(
          before.image,
          (u - w / 2 - before.x) * before.scale, (icon.y - icon.h / 2 - before.y) * before.scale, w * before.scale, icon.h * 2 * before.scale,
          slice, y + (middle - half) * tall, size, half * 2 * tall,
        );
      }
      screen.globalAlpha = done;
      if (!after) screen.fillRect(slice, 0, size, height);
      else {
        const [px, py] = [home.w / now.w, home.h / now.h];
        screen.drawImage(
          after.image,
          (home.x + home.w / 2 + ((slice - x) / scale - now.x) * px - after.x) * after.scale, (home.y + home.h / 2 - now.h * py - after.y) * after.scale, (size / scale) * px * after.scale, home.h * 2 * after.scale,
          slice, y + (now.y - now.h) * tall, size, now.h * 2 * tall,
        );
      }
    }
  }
  screen.globalAlpha = 1;
  screen.globalCompositeOperation = "destination-in";
  screen.fillStyle = "#000";
  screen.fill();
  screen.globalCompositeOperation = "source-over";
}

/** How much larger an element is seen than it's laid out, as when an ancestor is scaled. */
function zoomOf(element: HTMLElement) {
  const [seen, style] = [element.getBoundingClientRect(), getComputedStyle(element)];
  const ratio = (size: number, laid: string) => {
    const zoom = size / parseFloat(laid);
    return Math.abs(zoom - 1) < 0.001 || !Number.isFinite(zoom) ? 1 : zoom;
  };
  return { x: ratio(seen.width, style.width), y: ratio(seen.height, style.height) };
}

/** Paints one frame, from 0 (all icon) to 1 (all word). */
export type Draw = (progress: number) => void;

/** Get ready to melt an icon into the word next to it. */
export async function meltIcon(root: HTMLElement, canvas: HTMLCanvasElement, svg: SVGSVGElement, text: HTMLElement, bounce: number): Promise<Draw | null> {
  const screen = canvas.getContext("2d");
  const frame = root.getBoundingClientRect();
  if (!screen || !frame.width || !frame.height) return null;
  const style = getComputedStyle(text);
  // Everything is measured as it's seen, so take out the scale of an ancestor.
  const zoom = zoomOf(text).x;
  const dpr = window.devicePixelRatio || 1;
  const em = parseFloat(style.fontSize) * zoom;

  // Browsers paint an SVG and a line of text on whole screen pixels, so the frames next to them have to as well.
  const snap = (value: number) => Math.round(value * dpr) / dpr;
  const seen = svg.getBoundingClientRect();
  const mark = { left: snap(seen.left), top: snap(seen.top), width: seen.width, height: seen.height };
  const bounds = text.getBoundingClientRect();
  // Leave room to hop, but none past the side of the page, where it would add a scrollbar.
  const page = document.documentElement.clientWidth;
  const [first, last] = [Math.min(mark.left, bounds.left), Math.max(seen.right, bounds.right)];
  const x = Math.floor(Math.max(first - em * 0.3, first < 0 ? -Infinity : 0) * dpr) / dpr;
  const y = Math.floor((Math.min(mark.top, bounds.top) - em * 0.45) * dpr) / dpr;
  const width = Math.floor((Math.min(last + em * 0.3, last > page ? Infinity : page) - x) * dpr);
  const height = Math.ceil((Math.max(seen.bottom, bounds.bottom) + em * 0.35 - y) * dpr);
  const area = { x, y, width: width / dpr, height: height / dpr };

  const drawIcon = async (scale: number, silhouette: boolean): Promise<Paint> => {
    const image = await snapshot(svg, mark.width * scale, mark.height * scale, silhouette);
    return (ctx) => ctx.drawImage(image, mark.left, mark.top, mark.width, mark.height);
  };

  // innerText includes the effect of CSS text-transform.
  const word = text.innerText;
  const baseline = snap(text.lastElementChild!.getBoundingClientRect().top);
  const rtl = style.direction === "rtl";
  const ruler = document.createElement("canvas").getContext("2d")!;
  typeset(ruler, style);
  const advance = ruler.measureText(word).width;
  if (!advance) return null;
  const stretch = bounds.width / advance;
  const drawWord = (color: string): Paint => (ctx) => {
    typeset(ctx, style);
    ctx.fillStyle = color;
    ctx.translate(bounds.left, baseline);
    ctx.scale(stretch, zoom);
    ctx.fillText(word, 0, 0);
  };

  // As fine a grid as the type needs, but bound the work for large display type.
  const step = Math.max(em / 150, 0.5 / dpr, Math.sqrt((area.width * area.height) / 180000));
  // Canvas text snaps to whole rows too, so put the baseline on one.
  const grid = { ...area, y: baseline - Math.ceil((baseline - y) / step) * step };
  grid.height += y - grid.y;
  // Measure prefixes of the shaped word, keeping combining marks together.
  const segments = new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(word);
  const breaks = Array.from(segments).slice(1).map(({ index }) => {
    const offset = ruler.measureText(word.slice(0, index)).width * stretch;
    return ((rtl ? bounds.right - offset : bounds.left + offset) - x) / step;
  });
  const morph = wordMorph({
    icon: inkOf(raster(grid, 2 / step, await drawIcon(2 / step, true))),
    word: inkOf(raster(grid, 2 / step, drawWord("#000"))),
    breaks: rtl ? breaks.reverse() : breaks,
    rtl,
    em: em / step,
    bounce,
  });
  if (!morph) return null;

  // Colors only need work when there's more than the text's own.
  const color = style.color;
  const flat = pixel(color);
  const fine = Math.min(dpr, 640 / mark.width);
  const around = { x: mark.left - mark.width / 2, y: mark.top - mark.height / 2, width: mark.width * 2, height: mark.height * 2 };
  const iconDye = dye(raster(around, fine, await drawIcon(fine, false)), raster(around, fine, await drawIcon(fine, true)), flat);
  const wordDye = dye(raster(area, dpr, drawWord(color)), raster(area, dpr, drawWord("#000")), flat);

  const view = { x: 0, y: (grid.y - y) * dpr, scale: step * dpr };
  const trace = tracer(screen, view);
  return (progress) => {
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    canvas.style.left = `${(x - frame.left) / zoom - root.clientLeft}px`;
    canvas.style.top = `${(y - frame.top) / zoom - root.clientTop}px`;
    canvas.style.width = `${area.width / zoom}px`;
    canvas.style.height = `${area.height / zoom}px`;
    screen.setTransform(1, 0, 0, 1, 0, 0);
    screen.clearRect(0, 0, width, height);
    screen.beginPath();
    const letters = morph.outline(progress, trace);
    screen.fillStyle = color;
    if (!iconDye && !wordDye) screen.fill();
    else tint(screen, view, letters,
      iconDye && { image: iconDye, x: (around.x - x) / step, y: (around.y - grid.y) / step, scale: step * fine },
      wordDye && { image: wordDye, x: 0, y: (y - grid.y) / step, scale: step * dpr });
  };
}

export interface Melt {
  /** Paint a frame, from 0 (the old word) to 1 (the new one), and make the root as wide as it needs. */
  draw: Draw;
  /** Give the root its own width back. */
  release(): void;
}

/** Get ready to melt one word into another. Either can be the one that's on the page. Null when there's nothing to see. */
export function meltWords(root: HTMLElement, canvas: HTMLCanvasElement, text: HTMLElement, from: string, to: string, bounce: number): Melt | null {
  const screen = canvas.getContext("2d");
  const label = text.firstChild;
  if (!screen || label?.nodeType !== Node.TEXT_NODE) return null;
  const [outer, style] = [getComputedStyle(root), getComputedStyle(text)];
  const rtl = style.direction === "rtl";
  const em = parseFloat(style.fontSize);
  const ruler = document.createElement("canvas").getContext("2d")!;
  typeset(ruler, style);

  /** Put a word in for a moment, to see how it's laid out. All in CSS pixels, from the middle of the root. */
  const lay = (word: string) => {
    label.nodeValue = word;
    const [box, bounds] = [root.getBoundingClientRect(), text.getBoundingClientRect()];
    const width = parseFloat(style.width);
    const left = (bounds.left - (box.left + box.right) / 2) / zoomOf(text).x;
    const shown = text.innerText;
    const { width: advance, actualBoundingBoxAscent: ascent, actualBoundingBoxDescent: descent } = ruler.measureText(shown);
    // Canvas type can come out wider or narrower than the page's. Rounding isn't worth a stretch.
    const fit = Math.abs(width / advance - 1) < 0.004 ? 1 : width / advance;
    let read = "";
    const letters = Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(shown), ({ segment }) => {
      read += segment;
      const end = ruler.measureText(read).width * fit;
      return { text: segment, start: left + (rtl ? width - end : end - ruler.measureText(segment).width * fit) };
    });
    return { shown, left, width, fit, ascent, descent, letters: rtl ? letters.reverse() : letters, box: parseFloat(outer.width) };
  };
  const [own, shown] = [root.style.width, label.nodeValue];
  let before, after;
  try {
    [before, after] = [lay(from), lay(to)];
  } finally {
    label.nodeValue = shown;
  }
  if (!before.width || !after.width || !Number.isFinite(before.fit + after.fit)) return null;

  const dpr = window.devicePixelRatio || 1;
  /** Screen pixels to one CSS pixel, for now. */
  const density = dpr * zoomOf(text).x;

  // Leave room to hop and swing.
  const [x, right] = [Math.min(before.left, after.left) - em * 0.45, Math.max(before.left + before.width, after.left + after.width) + em * 0.45];
  const [up, down] = [Math.max(before.ascent, after.ascent) + em * 0.5, Math.max(before.descent, after.descent) + em * 0.3];
  // As fine a grid as the type needs, but bound the work for large display type. The baseline is on a whole row.
  const step = Math.max(em / 150, 0.25 / density, Math.sqrt(((right - x) * (up + down)) / 120000));
  const base = Math.ceil(up / step);
  const grid = { x, y: -base * step, width: Math.ceil((right - x) / step) * step, height: (base + Math.ceil(down / step)) * step };
  const write = ({ shown, left, fit }: typeof before, color: string): Paint => (ctx) => {
    typeset(ctx, style);
    ctx.fillStyle = color;
    ctx.translate(left, 0);
    ctx.scale(fit, 1);
    ctx.fillText(shown, 0, 0);
  };
  const [old, fresh] = [before, after].map((word): Lettering => ({
    ink: inkOf(raster(grid, 2 / step, write(word, "#000"))),
    letters: word.letters.map(({ text }) => text),
    starts: word.letters.map(({ start }) => (start - x) / step),
  })) as [Lettering, Lettering];

  // The same words as they're really painted, at this size on this screen.
  const above = Math.ceil(up * density);
  const area = { x, y: -above / density, width: Math.ceil((right - x) * density) / density, height: (above + Math.ceil(down * density)) / density };
  const flat = pixel(style.color);
  const painted = [before, after].map((word) => raster(area, density, write(word, style.color)));
  const [oldDye = null, freshDye = null] = [before, after].map((word, i): Dye | null => {
    const colors = isPlain(painted[i]!, flat) ? null : dye(painted[i]!, raster(area, density, write(word, "#000")), flat);
    return colors && { image: colors, x: 0, y: (area.y - grid.y) / step, scale: step * density };
  });
  // Small type is fitted to whole pixels, which mostly makes it taller. Stretch the liquid by as much.
  const taller = [old, fresh].map(({ ink }, i) => rise(painted[i]!.data, 4, painted[i]!.width, above) / density / (rise(ink.data, 1, ink.width, base) * step));
  const hint = Math.min(1.2, (taller[0]! + taller[1]!) / 2) || 1;

  const options = { rtl, em: em / step, bounce };
  const colored = oldDye || freshDye;
  const letters = colored ? null : letterMorph({ from: old, to: fresh, ...options });
  const word = colored ? wordMorph({ icon: old.ink, word: fresh.ink, breaks: fresh.starts.slice(1), ...options }) : null;
  if (!letters && !word) return null;

  const set = (element: HTMLElement, key: "left" | "top" | "width" | "height", size: number) => {
    const value = `${size}px`;
    if (element.style[key] !== value) element.style[key] = value;
  };
  const grows = after.box > before.box;
  const resizes = Math.abs(after.box - before.box) > 0.02;
  // The page has the new word before the box has room for it. Unseen as it is, it could still add a scrollbar.
  Object.assign(text.style, { minWidth: "0", overflow: "clip" });
  return {
    draw(progress) {
      const t = clamp(progress);
      let go = glide(t, grows, bounce);
      if (resizes) {
        // Browsers lay out in 64ths of a pixel. Round it here, so the letters move exactly as far as the box does.
        const width = Math.round(mix(before.box, after.box, go) * 64) / 64;
        go = (width - before.box) / (after.box - before.box);
        set(root, "width", width);
      }
      // On whole screen pixels and at the scale it's seen at, which changes as a pressed button squashes. Anything else would blur.
      const box = root.getBoundingClientRect();
      const zoom = zoomOf(text);
      const [wide, tall] = [zoom.x * dpr, zoom.y * dpr];
      const middle = (box.left + box.right) / 2;
      const baseline = Math.round(text.lastElementChild!.getBoundingClientRect().top * dpr);
      const top = baseline - Math.ceil(up * tall);
      // Never past the side of the page, where it would add a scrollbar.
      const page = document.documentElement.clientWidth;
      const left = Math.floor(Math.max(middle + x * zoom.x, box.left < 0 ? -Infinity : 0) * dpr);
      const end = Math.floor(Math.min(middle + right * zoom.x, box.right > page ? Infinity : page) * dpr);
      const width = Math.max(1, end - left);
      const height = baseline - top + Math.ceil(down * tall);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      set(canvas, "left", (left / dpr - box.left) / zoom.x - root.clientLeft);
      set(canvas, "top", (top / dpr - box.top) / zoom.y - root.clientTop);
      set(canvas, "width", width / wide);
      set(canvas, "height", height / tall);

      const start = middle * dpr - left + x * wide;
      const view = { x: start, y: baseline - top - base * step * tall * hint, scale: step * wide, tall: step * tall * hint };
      screen.setTransform(1, 0, 0, 1, 0, 0);
      screen.clearRect(0, 0, width, height);
      screen.beginPath();
      screen.fillStyle = style.color;
      if (letters) {
        const still = letters.flow(t, go, tracer(screen, view));
        screen.fill();
        typeset(screen, style);
        for (const { text, x } of still) {
          screen.setTransform(wide * after.fit, 0, 0, tall, start + x * view.scale, baseline - top);
          screen.fillText(text, 0, 0);
        }
      } else tint(screen, view, word!.outline(t, tracer(screen, view)), oldDye, freshDye);
    },
    release() {
      root.style.width = own;
      Object.assign(text.style, { minWidth: "", overflow: "" });
    },
  };
}
