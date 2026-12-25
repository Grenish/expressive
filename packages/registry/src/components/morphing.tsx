"use client";

import * as React from "react";
import { type MaterialShapeName, shapePaths } from "@/registry/tokens/material-shapes";
import { durations, getSpring } from "@/registry/tokens/motion";
import { resolveScheme } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";
import { type Mask, nearest, wordMorph } from "@/registry/lib/word-morph";

type Side = "icon" | "word";
type Source =
  | { icon: React.ComponentType | React.ReactElement; shape?: never }
  | { shape: MaterialShapeName; icon?: never };

export type MorphingProps = Omit<React.ComponentPropsWithoutRef<"span">, "children"> & Source & {
  word: string;
  /** Set the destination yourself. Without it the two sides alternate. */
  show?: Side;
  /** First side of an automatic loop. */
  start?: Side;
  /** Time in ms to travel from one side to the other. */
  duration?: number;
  /** Time in ms to hold each end of the loop. */
  hold?: number;
  paused?: boolean;
  /** Seek directly from 0 (icon) to 1 (word), overriding playback. */
  progress?: number;
  onProgressChange?: (progress: number) => void;
  motion?: MotionProp;
};

const clamp = (t: number) => Math.max(0, Math.min(1, t || 0));
const position = (side: Side) => side === "word" ? 1 : 0;
type Draw = (progress: number) => void;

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

type Paint = (ctx: CanvasRenderingContext2D) => void;

/** Paint a box of the page, at `scale` pixels to one CSS pixel. */
function raster({ x, y, width, height }: { x: number; y: number; width: number; height: number }, scale: number, paint: Paint) {
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  ctx.canvas.width = Math.max(1, Math.round(width * scale));
  ctx.canvas.height = Math.max(1, Math.round(height * scale));
  ctx.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
  paint(ctx);
  return ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
}

/** The alpha of an image, 0 to 1, with every 2×2 pixels made one. */
function inkOf(image: ImageData): Mask {
  const width = image.width >> 1, height = image.height >> 1;
  const ink = new Float32Array(width * height);
  const alpha = (x: number, y: number) => image.data[(y * image.width + x) * 4 + 3]!;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      ink[y * width + x] = (alpha(x * 2, y * 2) + alpha(x * 2 + 1, y * 2) + alpha(x * 2, y * 2 + 1) + alpha(x * 2 + 1, y * 2 + 1)) / 1020;
    }
  }
  return { width, height, data: ink };
}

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

async function prepare(root: HTMLElement, canvas: HTMLCanvasElement, svg: SVGSVGElement, text: HTMLElement, bounce: number): Promise<Draw | null> {
  const screen = canvas.getContext("2d");
  const frame = root.getBoundingClientRect();
  if (!screen || !frame.width || !frame.height) return null;
  const style = getComputedStyle(text);
  // Everything is measured as it's seen, so take out the scale of an ancestor.
  const ratio = frame.width / root.offsetWidth;
  const zoom = Math.abs(ratio - 1) < 0.02 ? 1 : ratio;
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
  const type: Paint = (ctx) => {
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ctx.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
    ctx.wordSpacing = style.wordSpacing;
    ctx.fontKerning = style.fontKerning as CanvasFontKerning;
    ctx.fontVariantCaps = style.fontVariantCaps as CanvasFontVariantCaps;
    ctx.direction = rtl ? "rtl" : "ltr";
    ctx.textAlign = "left";
  };
  const ruler = document.createElement("canvas").getContext("2d")!;
  type(ruler);
  const advance = ruler.measureText(word).width;
  if (!advance) return null;
  const stretch = bounds.width / advance;
  const drawWord = (color: string): Paint => (ctx) => {
    type(ctx);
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
  const flat = raster({ x: 0, y: 0, width: 1, height: 1 }, 1, (ctx) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
  }).data;
  const fine = Math.min(dpr, 640 / mark.width);
  const around = { x: mark.left - mark.width / 2, y: mark.top - mark.height / 2, width: mark.width * 2, height: mark.height * 2 };
  const iconDye = dye(raster(around, fine, await drawIcon(fine, false)), raster(around, fine, await drawIcon(fine, true)), flat);
  const wordDye = dye(raster(area, dpr, drawWord(color)), raster(area, dpr, drawWord("#000")), flat);

  const scale = step * dpr;
  const lift = (y - grid.y) * dpr;
  const trace = (px: Float32Array, py: Float32Array, length: number) => {
    screen.moveTo((px[0]! + 0.5) * scale, (py[0]! + 0.5) * scale - lift);
    for (let i = 1; i < length; i++) screen.lineTo((px[i]! + 0.5) * scale, (py[i]! + 0.5) * scale - lift);
    screen.closePath();
  };
  return (progress) => {
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    canvas.style.left = `${(x - frame.left) / zoom - root.clientLeft}px`;
    canvas.style.top = `${(y - frame.top) / zoom - root.clientTop}px`;
    canvas.style.width = `${area.width / zoom}px`;
    canvas.style.height = `${area.height / zoom}px`;
    screen.clearRect(0, 0, width, height);
    screen.beginPath();
    const letters = morph.outline(progress, trace);
    screen.fillStyle = color;
    if (!iconDye && !wordDye) {
      screen.fill();
      return;
    }
    // Give each letter a strip of the canvas with its own mix of colors, then keep what's inside the outline.
    screen.globalCompositeOperation = "lighter";
    for (const [i, letter] of letters.entries()) {
      const { now, icon, word: home } = letter;
      const [before, after] = [letters[i - 1], letters[i + 1]];
      const start = before ? (before.now.x + before.now.w / 2 + now.x - now.w / 2) / 2 : now.x - now.w / 2;
      const end = after ? (after.now.x - after.now.w / 2 + now.x + now.w / 2) / 2 : now.x + now.w / 2;
      const from = before ? Math.round(start * scale) : 0;
      const to = after ? Math.round(end * scale) : width;
      // In thin slices, so colors run on from one letter into the next.
      const thin = iconDye ? Math.max(1, Math.ceil((end - start) * scale / 12)) : to - from;
      for (let slice = from; slice < to; slice += thin) {
        const size = Math.min(thin, to - slice);
        const at = (slice + size / 2) / scale;
        const side = at < now.x ? before : after;
        const reach = at < now.x ? now.x - start : end - now.x;
        const share = side ? clamp(Math.abs(at - now.x) / reach) / 2 : 0;
        const blend = (own: number, other = own) => own + (other - own) * share;
        const done = blend(letter.done, side?.done);
        screen.globalAlpha = 1 - done;
        if (!iconDye) screen.fillRect(slice, 0, size, height);
        else if (done < 1) {
          const tall = blend(now.h, side?.now.h);
          const middle = blend(now.y, side?.now.y);
          const u = icon.x + icon.w * (0.5 + (at - now.x) / reach / 2);
          const w = (icon.w * size) / scale / reach / 2;
          screen.drawImage(
            iconDye,
            (x + (u - w / 2) * step - around.x) * fine, (grid.y + (icon.y - icon.h / 2) * step - around.y) * fine, w * step * fine, icon.h * 2 * step * fine,
            slice, (middle - tall) * scale - lift, size, tall * 2 * scale,
          );
        }
        screen.globalAlpha = done;
        if (!wordDye) screen.fillRect(slice, 0, size, height);
        else {
          const [px, py] = [home.w / now.w, home.h / now.h];
          screen.drawImage(
            wordDye,
            (home.x + home.w / 2 + (slice / scale - now.x) * px) * scale, (home.y + home.h / 2 - now.h * py) * scale - lift, size * px, home.h * 2 * scale,
            slice, (now.y - now.h) * scale - lift, size, now.h * 2 * scale,
          );
        }
      }
    }
    screen.globalAlpha = 1;
    screen.globalCompositeOperation = "destination-in";
    screen.fillStyle = "#000";
    screen.fill();
    screen.globalCompositeOperation = "source-over";
  };
}

/** Melt an SVG or Material shape into live type and back. */
export function Morphing({
  icon, shape, word, show, start = "icon", duration = durations["extra-long"] + durations.long,
  hold = durations["extra-long"] * 2, paused = false, progress, onProgressChange, motion, className, ...props
}: MorphingProps) {
  const root = React.useRef<HTMLSpanElement>(null);
  const mark = React.useRef<HTMLSpanElement>(null);
  const text = React.useRef<HTMLSpanElement>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const initial = React.useRef(clamp(progress ?? position(show ?? start))).current;
  const clock = React.useRef({ value: initial, direction: initial < 0.5 ? 1 : -1, wait: hold });
  const [draw, setDraw] = React.useState<Draw | null>();
  const notify = React.useRef(onProgressChange);
  React.useLayoutEffect(() => { notify.current = onProgressChange; });

  React.useLayoutEffect(() => {
    const element = root.current!, source = mark.current!, label = text.current!;
    const scheme = resolveScheme(element, motion);
    if (reduced || scheme === "none" || !word.trim()) {
      setDraw(null);
      return;
    }
    // Letters land as springily as the rest of the scheme.
    const bounce = clamp((1 - getSpring(scheme, "spatial", "fast", element).dampingRatio) / 0.4);
    // Watch DOM changes instead of the JSX object's identity. Scrubbing in a
    // parent that passes icon={<Heart />} mustn't re-sample the icon every frame.
    let version = 0, lastStyle = "";
    const textStyle = () => {
      const css = getComputedStyle(label);
      return [css.color, css.font, css.letterSpacing, css.textTransform, css.direction].join("|");
    };
    const refresh = async () => {
      const id = ++version;
      lastStyle = textStyle();
      const svg = source.querySelector("svg");
      const paint = svg ? await prepare(element, canvas.current!, svg, label, bounce).catch(() => null) : null;
      if (id === version) setDraw(() => paint);
    };
    const resize = typeof ResizeObserver !== "undefined" ? new ResizeObserver(refresh) : null;
    resize?.observe(element);
    resize?.observe(label);
    const changes = new MutationObserver((records) => {
      // Ignore unrelated parent animations and our wrapper's opacity.
      const changed = records.some((r) => r.type === "childList" || (r.target !== source && source.contains(r.target)));
      if (changed || textStyle() !== lastStyle) void refresh();
    });
    changes.observe(source, { subtree: true, childList: true, attributes: true });
    // The theme can change while playback is paused on a colored frame.
    for (let node: HTMLElement | null = element; node; node = node.parentElement) {
      changes.observe(node, { attributes: true, attributeFilter: ["class", "style", "dir", "data-theme"] });
    }
    document.fonts?.addEventListener("loadingdone", refresh);
    if (!resize) void refresh();
    return () => {
      version++;
      resize?.disconnect();
      changes.disconnect();
      document.fonts?.removeEventListener("loadingdone", refresh);
    };
  }, [word, motion, reduced, className]);

  React.useLayoutEffect(() => {
    const element = root.current!, state = clock.current;
    const still = reduced || resolveScheme(element, motion) === "none" || !Number.isFinite(duration) || duration <= 0;
    const paint = () => {
      const value = state.value;
      const atRest = !draw || still || value <= 0 || value >= 1;
      if (!atRest) draw(value);
      const side = atRest ? (value < 0.5 ? "icon" : "word") : "morphing";
      if (side !== element.dataset.state) {
        element.dataset.state = side;
        mark.current!.style.opacity = side === "icon" ? "1" : "0";
        text.current!.style.opacity = side === "word" ? "1" : "0";
        canvas.current!.style.opacity = atRest ? "0" : "1";
      }
      notify.current?.(value);
    };
    if (!word.trim()) state.value = 0;
    else if (progress !== undefined) {
      state.value = clamp(progress);
      state.wait = 0;
    } else if (still || draw === null) state.value = position(show ?? start);
    if (state.value === 0) state.direction = 1;
    if (state.value === 1) state.direction = -1;
    paint();
    if (paused || still || !draw || progress !== undefined || !word.trim()) return;
    if (show && position(show) === state.value) return;
    if (show) state.wait = 0;

    let frame = 0, timer = 0, waitingSince = 0, last = 0, visible = true;
    const tick = (now: number) => {
      const delta = last ? Math.min(now - last, durations.short) : 0;
      last = now;
      const target = show ? position(show) : state.direction === 1 ? 1 : 0;
      if (state.value !== target) {
        state.value = clamp(state.value + Math.sign(target - state.value) * delta / duration);
        paint();
      }
      if (state.value !== target) frame = requestAnimationFrame(tick);
      else {
        state.direction = target === 1 ? -1 : 1;
        state.wait = hold;
        if (!show) schedule();
      }
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      if (timer) state.wait = Math.max(0, state.wait - (performance.now() - waitingSince));
      timer = 0;
      last = 0;
    };
    const schedule = () => {
      stop();
      if (!visible || document.hidden) return;
      if (!show && state.wait > 0) {
        waitingSince = performance.now();
        timer = window.setTimeout(() => {
          timer = 0;
          state.wait = 0;
          frame = requestAnimationFrame(tick);
        }, Math.min(hold, state.wait));
      } else frame = requestAnimationFrame(tick);
    };
    const observer = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      schedule();
    }) : null;
    observer?.observe(element);
    document.addEventListener("visibilitychange", schedule);
    schedule();
    return () => {
      stop();
      observer?.disconnect();
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [draw, duration, hold, motion, paused, progress, reduced, show, start, word]);

  return (
    <span
      ref={root}
      data-slot="morphing"
      role="img"
      aria-label={word || undefined}
      aria-hidden={!word.trim() && !props["aria-label"] ? true : undefined}
      className={cn("relative inline-grid place-items-center align-middle font-bold leading-none", className)}
      {...props}
    >
      <span ref={mark} aria-hidden="true" className="grid size-[1em] place-items-center [grid-area:1/1] [&_svg]:size-full!" style={{ opacity: initial < 0.5 ? 1 : 0 }}>
        {shape ? (
          <svg viewBox="0 0 100 100" fill="currentColor"><path d={shapePaths[shape]} /></svg>
        ) : React.isValidElement(icon) ? icon : React.createElement(icon)}
      </span>
      <span ref={text} aria-hidden="true" className="whitespace-pre [grid-area:1/1]" style={{ opacity: initial < 0.5 ? 0 : 1 }}>
        {word}<span className="inline-block w-0 align-baseline" />
      </span>
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute top-0 left-0 size-0 max-w-none" style={{ opacity: 0 }} />
    </span>
  );
}
