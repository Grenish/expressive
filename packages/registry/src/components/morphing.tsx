"use client";

import * as React from "react";
import { type MaterialShapeName, shapePaths } from "@/registry/tokens/material-shapes";
import { durations } from "@/registry/tokens/motion";
import { resolveScheme } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";
import { wordMorph } from "@/registry/lib/word-morph";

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

// Read the actual rendered SVG. This also works with ref-forwarding icons,
// components that wrap an SVG, and custom marks built from several paths.
async function snapshot(svg: SVGSVGElement, width: number, height: number) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const nodes = [svg, ...svg.querySelectorAll("*")];
  const clones = [copy, ...copy.querySelectorAll("*")];
  for (const [i, node] of nodes.entries()) {
    const style = getComputedStyle(node);
    for (const key of ["color", "fill", "fill-rule", "fill-opacity", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-opacity", "stroke-dasharray", "opacity"]) {
      const value = style.getPropertyValue(key);
      if (value && !value.includes("url(")) clones[i]!.setAttribute(key, value);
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

async function prepare(canvas: HTMLCanvasElement, svg: SVGSVGElement, text: HTMLSpanElement): Promise<Draw | null> {
  const box = canvas.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  // Supersample small icons, but bound the work for large display type.
  const scale = Math.min(4, 1600 / box.width, Math.sqrt(240000 / (box.width * box.height)));
  const width = Math.ceil(box.width * scale), height = Math.ceil(box.height * scale);
  const buffer = document.createElement("canvas");
  buffer.width = width;
  buffer.height = height;
  const ctx = buffer.getContext("2d", { willReadFrequently: true });
  const screen = canvas.getContext("2d");
  if (!ctx || !screen) return null;

  const rect = svg.getBoundingClientRect();
  const image = await snapshot(svg, rect.width * scale, rect.height * scale);
  const scaleX = width / box.width;
  ctx.scale(scaleX, height / box.height);
  ctx.drawImage(image, rect.left - box.left, rect.top - box.top, rect.width, rect.height);
  const icon = ctx.getImageData(0, 0, width, height);
  ctx.clearRect(0, 0, box.width, box.height);

  const style = getComputedStyle(text);
  // innerText includes the effect of CSS text-transform.
  const word = text.innerText;
  const bounds = text.getBoundingClientRect();
  const baseline = text.lastElementChild!.getBoundingClientRect().top - box.top;
  const rtl = style.direction === "rtl";
  ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  ctx.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
  ctx.direction = rtl ? "rtl" : "ltr";
  ctx.textAlign = "left";
  ctx.fillStyle = style.color;
  const advance = ctx.measureText(word).width;
  if (!advance) return null;
  const stretch = bounds.width / advance;
  ctx.translate(bounds.left - box.left, baseline);
  ctx.scale(stretch, 1);
  ctx.fillText(word, 0, 0);

  // Measure prefixes of the shaped word, keeping combining marks together.
  const segments = new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(word);
  const breaks = Array.from(segments).slice(1).map(({ index }) => {
    const offset = ctx.measureText(word.slice(0, index)).width * stretch;
    return Math.round(((rtl ? bounds.right - offset : bounds.left + offset) - box.left) * scaleX);
  });
  const render = wordMorph(icon, ctx.getImageData(0, 0, width, height), rtl ? breaks.reverse() : breaks, rtl);
  if (!render) return null;

  const frame = screen.createImageData(width, height);
  return (progress) => {
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    render(frame, progress);
    screen.putImageData(frame, 0, 0);
  };
}

/** Morph an SVG or Material shape into live type and back. */
export function Morphing({
  icon, shape, word, show, start = "icon", duration = durations["extra-long"] + durations.medium,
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
    if (reduced || resolveScheme(element, motion) === "none" || !word.trim()) {
      setDraw(null);
      return;
    }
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
      const paint = svg ? await prepare(canvas.current!, svg, label).catch(() => null) : null;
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
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute -top-[12.5%] -left-[6.25%] h-[125%] w-[112.5%] max-w-none" style={{ opacity: 0 }} />
    </span>
  );
}
