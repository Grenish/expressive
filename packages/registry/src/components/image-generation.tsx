"use client";

import * as React from "react";
import { Shape } from "@/registry/components/shape";
import type { MaterialShapeName } from "@/registry/tokens/material-shapes";
import type { MotionProp } from "@/registry/lib/use-motion";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";

/*
 * An image that develops the way a diffusion model denoises. A lattice of
 * rounded windows opens onto drifting latent color; a streamed partial image
 * fills that lattice as tiles, which refine outward from the center; the
 * picture comes into focus and the final image opens with a feathered reveal.
 * Every phase radiates from the center so the motion reads as one gesture.
 * Provider agnostic: pass status, progress and URLs from any image API.
 *
 *   <ImageGeneration status="generating" progress={0.4} previewSrc={partial} />
 *   <ImageGeneration status="done" src={url} alt="A lighthouse at dusk" />
 */

export type ImageGenerationStatus = "queued" | "generating" | "done" | "error";
/** Width to height, e.g. "1:1", "4:5" or "16:9". */
export type ImageAspectRatio = `${number}:${number}`;

export interface ImageGenerationProps extends Omit<React.ComponentProps<"div">, "children"> {
  status: ImageGenerationStatus;
  /** 0 to 1 while generating. Sparse updates are fine: the frame glides between them. */
  progress?: number;
  /** Final image URL. */
  src?: string;
  /** A partial image streamed while generating. It resolves from tiles as progress grows. */
  previewSrc?: string;
  alt?: string;
  aspectRatio?: ImageAspectRatio;
  /** Shown when status is error. */
  error?: string;
  /** Varies the latent pattern, e.g. the generation seed. */
  seed?: number;
  motion?: MotionProp;
}

const ratioValue = (ratio: ImageAspectRatio) => {
  const [w = 1, h = 1] = ratio.split(":").map(Number);
  return { w: w > 0 ? w : 1, h: h > 0 ? h : 1 };
};

const clamp = (n: number | undefined) => (Number.isFinite(n) ? Math.max(0, Math.min(1, n!)) : 0);
const easeOut = (n: number) => 1 - Math.pow(1 - n, 3);
const safeId = (id: string) => id.replace(/[^a-zA-Z0-9_-]/g, "");
/** Distance of a cell's center from the frame's center, 0 to about 0.7. */
const reach = (x: number, y: number, cols: number, rows: number) => Math.hypot((x + 0.5) / cols - 0.5, (y + 0.5) / rows - 0.5);

// Emphasized decelerate: quick to start, long gentle landing.
const EMPHASIZED = "cubic-bezier(0.05, 0.7, 0.1, 1)";

// Denoising steps walk from a loose, noisy silhouette toward a settled one.
const steps: readonly MaterialShapeName[] = ["soft-boom", "burst", "cookie-12", "cookie-9", "flower", "clover-8", "cookie-6", "sunny", "circle"];
const stepShape = (progress: number) => steps[Math.min(steps.length - 1, Math.floor(progress * steps.length))]!;

// Progress at which the partial image starts to come into focus.
const FOCUS_START = 0.62;

/**
 * Glide toward the reported progress, so sparse or uneven updates from an API
 * read as one continuous motion. Publishes in small increments to keep renders
 * cheap, and snaps when progress resets for a new generation.
 */
function useGlide(target: number, active: boolean, still: boolean) {
  const [value, setValue] = React.useState(target);
  const current = React.useRef(target);
  React.useEffect(() => {
    if (!active || still || target < current.current - 0.001) {
      current.current = target;
      setValue(target);
      return;
    }
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      current.current += (target - current.current) * (1 - Math.exp(-dt / 0.3));
      if (Math.abs(target - current.current) < 0.0005) current.current = target;
      const next = current.current;
      setValue((shown) => (Math.abs(shown - next) >= 0.003 || next === target ? next : shown));
      if (next !== target) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, active, still]);
  return value;
}

/* ------------------------------------------------------------------------ */
/* Latent field: color the model is still deciding on                       */
/* ------------------------------------------------------------------------ */

// Light container tones with one deep accent, so the field reads luminous in
// light themes and moody in dark ones.
const blobs = [
  { cls: "text-tertiary-container", r: 40, x: 26, y: 28, dx: 26, dy: 20, dur: 9, o: 0.95 },
  { cls: "text-inverse-primary", r: 32, x: 76, y: 70, dx: -22, dy: -24, dur: 11, o: 0.9 },
  { cls: "text-secondary-container", r: 30, x: 66, y: 16, dx: -18, dy: 28, dur: 13, o: 0.9 },
  { cls: "text-primary", r: 20, x: 40, y: 64, dx: 24, dy: -18, dur: 15, o: 0.45 },
  { cls: "text-tertiary-fixed-dim", r: 18, x: 18, y: 84, dx: 30, dy: -12, dur: 10, o: 0.8 },
];

function Latent({ progress = 0, still, seed, className }: { progress?: number; still: boolean; seed: number; className?: string }) {
  const id = safeId(React.useId());
  const settle = 1 - progress;
  const spline = "0.45 0 0.55 1;0.45 0 0.55 1";
  return (
    <div aria-hidden="true" className={cn("absolute inset-0 overflow-hidden bg-primary-container", className)}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
        <defs>
          <filter id={`${id}-soft`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={10 + 4 * settle} />
          </filter>
        </defs>
        <g filter={`url(#${id}-soft)`}>
          {blobs.map((b, i) => (
            <circle key={i} className={b.cls} fill="currentColor" cx={b.x} cy={b.y} r={b.r * (0.85 + 0.25 * settle)} opacity={b.o}>
              {!still && (
                <>
                  <animate attributeName="cx" dur={`${b.dur}s`} repeatCount="indefinite" values={`${b.x};${b.x + b.dx};${b.x}`}
                    keyTimes="0;0.5;1" calcMode="spline" keySplines={spline} begin={`-${(seed + i * 3) % b.dur}s`} />
                  <animate attributeName="cy" dur={`${b.dur * 1.3}s`} repeatCount="indefinite" values={`${b.y};${b.y + b.dy};${b.y}`}
                    keyTimes="0;0.5;1" calcMode="spline" keySplines={spline} begin={`-${(seed * 2 + i) % b.dur}s`} />
                </>
              )}
            </circle>
          ))}
        </g>
      </svg>
      {/* Static grain: texture without flicker. */}
      <svg className="absolute inset-0 size-full mix-blend-soft-light" style={{ opacity: 0.12 + 0.4 * settle }}>
        <filter id={`${id}-grain`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves={2} seed={seed} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${id}-grain)`} />
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Lattice: rounded windows onto the latent field, before any image exists  */
/* ------------------------------------------------------------------------ */

const LATTICE_COLUMNS = 12;
const hash = (x: number, y: number) => {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
};

/*
 * The dots are alive before any image exists:
 * - they swirl out of the center into the grid when generation starts,
 * - a swell rolls across them, so they bob up and down and grow on the crests,
 * - a lens drifts over the grid, magnifying and pushing dots aside as if the
 *   model were searching the canvas; with a pointer over the frame it follows
 *   the pointer.
 * The motion calms as progress grows, so the grid is aligned by the time the
 * partial image fills these exact cells.
 */
function Lattice({ progress, still, ratio, settle }: { progress: number; still: boolean; ratio: ImageAspectRatio; settle: boolean }) {
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const progressRef = React.useRef(progress);
  progressRef.current = progress;
  // Once a partial image arrives, glide every dot home so the tiles land on it.
  const settleRef = React.useRef(settle);
  settleRef.current = settle;

  React.useEffect(() => {
    const node = canvas.current;
    const ctx = node?.getContext("2d");
    if (!node || !ctx) return;
    const { w, h } = ratioValue(ratio);
    const cols = LATTICE_COLUMNS;
    const rows = Math.max(1, Math.round((cols * h) / w));
    let grout = "";
    let read = -1;
    let begin: number | undefined;
    let last: number | undefined;
    let frame = 0;
    let settled = 0;

    const lens = { x: 0.5, y: 0.5 };
    let pointer: { x: number; y: number } | null = null;
    const host = node.parentElement;
    const move = (event: PointerEvent) => {
      const box = node.getBoundingClientRect();
      pointer = { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
    };
    const leave = () => { pointer = null; };
    if (!still && host) {
      host.addEventListener("pointermove", move);
      host.addEventListener("pointerleave", leave);
    }

    const draw = (time: number) => {
      const t = time / 1000;
      begin ??= t;
      const dt = last === undefined ? 0 : Math.min(0.05, t - last);
      last = t;
      // Pick up theme changes without reading styles every frame.
      if (t - read > 0.5) { grout = getComputedStyle(node).color; read = t; }
      const p = progressRef.current;
      settled += ((settleRef.current ? 1 : 0) - settled) * (1 - Math.exp(-dt / 0.2));
      const calm = still ? 0 : (1 - 0.6 * p) * (1 - settled);
      const W = node.width, H = node.height;
      const cw = W / cols, ch = H / rows, cell = Math.min(cw, ch), span = Math.min(W, H);

      // The lens wanders on a slow Lissajous path, or eases toward the pointer.
      const tx = pointer?.x ?? 0.5 + 0.3 * Math.sin(t * 0.47);
      const ty = pointer?.y ?? 0.5 + 0.32 * Math.sin(t * 0.31 + 1.3);
      const follow = 1 - Math.exp(-dt / (pointer ? 0.12 : 0.5));
      lens.x += (tx - lens.x) * follow;
      lens.y += (ty - lens.y) * follow;

      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = grout;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      // Punch windows through the grout to the latent field beneath.
      ctx.globalCompositeOperation = "destination-out";
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const u = (x + 0.5) / cols, v = (y + 0.5) / rows;
          const bloom = still ? 1 : easeOut(clamp((t - begin - reach(x, y, cols, rows) * 0.55) / 0.85));
          if (bloom <= 0.001) continue;
          let px = u * W, py = v * H;

          // Lens: a fisheye bulge. Dots at its heart swell, neighbors are
          // pushed aside in proportion to their distance, so there's no hole.
          const dx = px - lens.x * W, dy = py - lens.y * H;
          const k = Math.exp(-((Math.hypot(dx, dy) / span / 0.24) ** 2)) * calm;
          px += dx * k * 0.42;
          py += dy * k * 0.42;

          // Swell: a diagonal wave the dots ride up and down.
          const swell = Math.sin(u * 7.5 + v * 3.2 - t * 2.1 + hash(x, y) * 0.5) * calm;
          py -= swell * cell * 0.24;

          // Swirl out of the center while the grid opens.
          if (bloom < 1) {
            const angle = (1 - bloom) * 1.9, scale = 0.12 + 0.88 * bloom;
            const ox = px - W / 2, oy = py - H / 2;
            px = W / 2 + (ox * Math.cos(angle) - oy * Math.sin(angle)) * scale;
            py = H / 2 + (ox * Math.sin(angle) + oy * Math.cos(angle)) * scale;
          }

          const fill = Math.min(1.05, (0.44 + 0.24 * p + 0.12 * swell) * (1 + 0.75 * k)) * bloom;
          if (fill <= 0.01) continue;
          const size = cell * fill;
          ctx.beginPath();
          ctx.roundRect(px - size / 2, py - size / 2, size, size, size * (0.5 - 0.2 * Math.min(1, fill)));
          ctx.fill();
        }
      }
      if (!still) frame = requestAnimationFrame(draw);
    };

    const resize = () => {
      const box = node.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      node.width = Math.max(1, Math.round(box.width * dpr));
      node.height = Math.max(1, Math.round(box.height * dpr));
      if (still) { read = -1; draw(0); }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    resize();
    if (!still) frame = requestAnimationFrame(draw);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      host?.removeEventListener("pointermove", move);
      host?.removeEventListener("pointerleave", leave);
    };
  }, [still, ratio]);

  return <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full text-surface-container-lowest" />;
}

/* ------------------------------------------------------------------------ */
/* Mosaic: the partial image as tiles that refine outward from the center   */
/* ------------------------------------------------------------------------ */

// Columns at each step, starting on the lattice's grid.
const levels = [LATTICE_COLUMNS, 18, 26, 38, 54] as const;
const levelAt = (progress: number) => Math.min(levels.length - 1, Math.max(0, Math.floor(((progress - 0.2) / (FOCUS_START - 0.2)) * levels.length)));

function Mosaic({ src, progress, ratio, still }: { src: string; progress: number; ratio: ImageAspectRatio; still: boolean }) {
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const [image, setImage] = React.useState<HTMLImageElement>();
  const [size, setSize] = React.useState<{ w: number; h: number }>();
  const level = levelAt(progress);
  const cols = levels[level]!;

  // Try CORS first so tiles can be colored per cell; fall back to pixelation.
  React.useEffect(() => {
    let cancelled = false;
    const load = (cors: boolean) => {
      const next = new Image();
      if (cors) next.crossOrigin = "anonymous";
      next.decoding = "async";
      next.onload = () => { if (!cancelled) setImage(next); };
      next.onerror = () => { if (cors && !cancelled) load(false); };
      next.src = src;
    };
    load(true);
    return () => { cancelled = true; };
  }, [src]);

  React.useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      const box = entry!.contentRect;
      setSize({ w: Math.round(box.width), h: Math.round(box.height) });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  React.useLayoutEffect(() => {
    const node = canvas.current;
    const ctx = node?.getContext("2d");
    if (!node || !ctx || !image || !size?.w) return;
    const { w, h } = ratioValue(ratio);
    const rows = Math.max(1, Math.round((cols * h) / w));
    // Cover-crop the source to the frame's ratio.
    const target = w / h, natural = image.naturalWidth / image.naturalHeight;
    let sw = image.naturalWidth, sh = image.naturalHeight, sx = 0, sy = 0;
    if (natural > target) { sw = sh * target; sx = (image.naturalWidth - sw) / 2; } else { sh = sw / target; sy = (image.naturalHeight - sh) / 2; }

    const sample = document.createElement("canvas");
    sample.width = cols;
    sample.height = rows;
    const sctx = sample.getContext("2d");
    if (!sctx) return;
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(image, sx, sy, sw, sh, 0, 0, cols, rows);

    // Keep what's on screen so the next step can grow over it.
    let previous: HTMLCanvasElement | undefined;
    if (!still && node.width > 1) {
      previous = document.createElement("canvas");
      previous.width = node.width;
      previous.height = node.height;
      previous.getContext("2d")?.drawImage(node, 0, 0);
    }

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    node.width = Math.round(size.w * dpr);
    node.height = Math.round(size.h * dpr);
    const W = node.width, H = node.height;
    let pixels: Uint8ClampedArray | undefined;
    try { pixels = sctx.getImageData(0, 0, cols, rows).data; } catch { /* tainted: pixelate instead */ }
    if (!pixels) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sample, 0, 0, W, H);
      return;
    }
    const cw = W / cols, ch = H / rows;
    const t = level / (levels.length - 1);
    const gap = Math.min(cw, ch) * (0.14 - 0.12 * t);
    const radius = Math.min(cw, ch) * (0.32 - 0.2 * t);
    const tiles = (grow: (x: number, y: number) => number) => {
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const k = grow(x, y);
          if (k <= 0) continue;
          const i = (y * cols + x) * 4;
          const tw = (cw - gap) * (0.6 + 0.4 * k), th = (ch - gap) * (0.6 + 0.4 * k);
          ctx.globalAlpha = k;
          ctx.fillStyle = `rgb(${pixels![i]} ${pixels![i + 1]} ${pixels![i + 2]})`;
          ctx.beginPath();
          ctx.roundRect((x + 0.5) * cw - tw / 2, (y + 0.5) * ch - th / 2, tw, th, radius);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };
    // Grout: a dim, soft copy of the image, so gaps carry each tile's hue.
    const grout = (alpha: number) => {
      if (alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.filter = "blur(6px) brightness(0.45) saturate(1.3)";
      ctx.drawImage(sample, 0, 0, W, H);
      ctx.restore();
    };
    const final = () => {
      ctx.clearRect(0, 0, W, H);
      grout(1);
      tiles(() => 1);
    };
    if (still) return final();

    // Each step grows outward from the center, tile by tile, over the last.
    const spread = 380, each = 320;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, W, H);
      if (previous) ctx.drawImage(previous, 0, 0, W, H);
      // On the first step the gaps darken only after the tiles have grown in.
      grout(previous ? easeOut(clamp(elapsed / (spread + each))) : easeOut(clamp((elapsed - spread * 0.7) / each)));
      tiles((x, y) => easeOut(clamp((elapsed - (reach(x, y, cols, rows) / 0.71) * spread) / each)));
      if (elapsed < spread + each) frame = requestAnimationFrame(step);
      else final();
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [image, size, cols, level, ratio, still]);

  // Fully opaque early, then only sharpening, so the tile grid never shows through a blur.
  const cover = clamp((progress - FOCUS_START) / 0.05);
  const sharp = easeOut(clamp((progress - FOCUS_START) / (1 - FOCUS_START - 0.04)));
  return (
    <>
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full [image-rendering:pixelated]" />
      {cover > 0 && (
        <img src={src} alt="" aria-hidden="true" className="absolute inset-0 size-full object-cover"
          style={{ opacity: cover, filter: `blur(${(1 - sharp) * 12 + 1}px) saturate(${1.25 - 0.15 * sharp})` }} />
      )}
    </>
  );
}

/* ------------------------------------------------------------------------ */
/* Progressive blur: frosted glass that strengthens toward one edge         */
/* ------------------------------------------------------------------------ */

/*
 * Stacked backdrop blurs, each doubling in strength and masked to an
 * overlapping band, so the blur ramps up smoothly with no visible edge.
 */
function ProgressiveBlur({ className, layers = 5, max = 24 }: { className?: string; layers?: number; max?: number }) {
  const band = 100 / (layers + 2);
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute", className)}>
      {Array.from({ length: layers }, (_, i) => {
        const blur = `blur(${max / 2 ** (layers - 1 - i)}px)`;
        const end = i === layers - 1 ? "#000" : "transparent";
        const mask = `linear-gradient(to top, transparent ${i * band}%, #000 ${(i + 1) * band}%, #000 ${(i + 2) * band}%, ${end} ${(i + 3) * band}%)`;
        return (
          <div key={i} className="absolute inset-0"
            style={{ backdropFilter: blur, WebkitBackdropFilter: blur, maskImage: mask, WebkitMaskImage: mask }} />
        );
      })}
      <div className="absolute inset-0 bg-linear-to-b from-surface/30 to-transparent" />
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* ImageGeneration                                                          */
/* ------------------------------------------------------------------------ */

const announcements: Record<ImageGenerationStatus, string> = {
  queued: "Image queued",
  generating: "Generating image",
  done: "Image ready",
  error: "Image failed",
};

const phases = ["Imagining", "Composing", "Refining"] as const;

export function ImageGeneration({
  status, progress: reported, src, previewSrc, alt, aspectRatio = "1:1", error, seed = 11, motion, className, style, ...props
}: ImageGenerationProps) {
  const reduced = useReducedMotion() || motion === "none";
  const generating = status === "generating";
  const done = status === "done" && Boolean(src);
  const glided = useGlide(clamp(reported), generating, reduced);
  const shown = done ? 1 : glided;
  const pattern = Math.abs(Math.round(seed)) % 97;
  const { w, h } = ratioValue(aspectRatio);
  const figure = React.useRef<HTMLElement>(null);

  // Remember this run's partial image and the last finished one, so the
  // reveal and the next run's opening have something to transition from.
  const lastPreview = React.useRef<string>(undefined);
  const lastSrc = React.useRef<string>(undefined);
  if (previewSrc) lastPreview.current = previewSrc;
  if (done) lastSrc.current = src;

  // Reveal only when this frame watched the image finish, not on a fresh mount.
  const watched = React.useRef(status !== "done");
  const previous = React.useRef(status);
  const [loaded, setLoaded] = React.useState(false);
  const [revealed, setRevealed] = React.useState(status === "done");
  const [settled, setSettled] = React.useState(status === "done");
  const [outgoing, setOutgoing] = React.useState<string>();

  React.useEffect(() => {
    const from = previous.current;
    previous.current = status;
    if (status === "done" || from === status) return;
    watched.current = true;
    setLoaded(false);
    setRevealed(false);
    setSettled(false);
    if (from === "done" || from === "error") lastPreview.current = previewSrc;
    // A new run starts over a finished image: let the old picture dissolve.
    if (from === "done" && lastSrc.current && !reduced) setOutgoing(lastSrc.current);
    // Only status transitions matter here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  React.useEffect(() => {
    if (!outgoing) return;
    const timer = window.setTimeout(() => setOutgoing(undefined), 700);
    return () => window.clearTimeout(timer);
  }, [outgoing]);

  React.useEffect(() => {
    if (!done || !loaded || revealed) return;
    const frame = requestAnimationFrame(() => setRevealed(true));
    return () => cancelAnimationFrame(frame);
  }, [done, loaded, revealed]);

  const animateReveal = watched.current && !reduced;
  React.useEffect(() => {
    if (!revealed || settled) return;
    // The frame gives a little as the image lands.
    if (animateReveal) {
      figure.current?.animate?.([{ transform: "scale(1)" }, { transform: "scale(0.985)", offset: 0.3 }, { transform: "scale(1)" }],
        { duration: 900, easing: "cubic-bezier(0.2, 0, 0, 1)" });
    }
    const timer = window.setTimeout(() => setSettled(true), 1400);
    return () => window.clearTimeout(timer);
  }, [revealed, settled, animateReveal]);

  const developing = generating || (done && animateReveal && !settled);
  const preview = previewSrc ?? (done ? lastPreview.current : undefined);
  const phase = !previewSrc && !done ? 0 : shown < FOCUS_START ? 1 : 2;

  return (
    <div data-slot="image-generation" data-status={status} className={cn("relative isolate", className)} style={style} {...props}>
      {/* The image's own light, spilling around the frame. */}
      {!reduced && (generating || done) && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-2 -z-10 scale-105 overflow-hidden rounded-shape-extra-large opacity-60 blur-2xl saturate-150 animate-fade-in">
          <div className="absolute inset-0 bg-tertiary-container transition-opacity duration-1000" style={{ opacity: done && revealed ? 0 : 0.45 + 0.55 * shown }} />
          {done && <img src={src} alt="" className={cn("absolute inset-0 size-full object-cover transition-opacity duration-1000", revealed ? "opacity-100" : "opacity-0")} />}
        </div>
      )}

      <figure
        ref={figure}
        aria-busy={generating || status === "queued"}
        className="relative m-0 overflow-hidden rounded-shape-extra-large bg-surface-container-highest shadow-elevation-2"
        style={{ aspectRatio: `${w} / ${h}` }}
      >
        <span role="status" className="sr-only">{announcements[status]}</span>

        {status === "queued" && (
          <>
            <Latent still seed={pattern} className="opacity-35 saturate-50" />
            <div className="absolute inset-0 grid place-items-center">
              <span className="flex items-center gap-1.5 rounded-shape-full bg-surface/70 px-3 py-1 text-label-medium text-on-surface-variant backdrop-blur-md animate-fade-in">
                <Shape name="pixel-circle" motion={motion} className="size-4 text-on-surface-variant" />
                Queued
              </span>
            </div>
          </>
        )}

        {developing && (
          <>
            <Latent progress={shown} still={reduced} seed={pattern} />
            <Lattice progress={shown} still={reduced} ratio={aspectRatio} settle={Boolean(preview)} />
            {preview && <Mosaic src={preview} progress={shown} ratio={aspectRatio} still={reduced} />}
          </>
        )}

        {outgoing && (
          <img src={outgoing} alt="" aria-hidden="true" className="absolute inset-0 size-full object-cover animate-fade-out" />
        )}

        {done && (
          <>
            <img
              src={src}
              alt={alt ?? ""}
              onLoad={() => setLoaded(true)}
              ref={(node) => { if (node?.complete && node.naturalWidth) setLoaded(true); }}
              className="absolute inset-0 size-full object-cover"
              style={animateReveal && !settled ? {
                // A feathered circle that grows from the center.
                maskImage: "radial-gradient(circle at center, #000 42%, transparent 62%)",
                WebkitMaskImage: "radial-gradient(circle at center, #000 42%, transparent 62%)",
                maskRepeat: "no-repeat",
                WebkitMaskRepeat: "no-repeat",
                maskPosition: "center",
                WebkitMaskPosition: "center",
                maskSize: revealed ? "320% 320%" : "0% 0%",
                WebkitMaskSize: revealed ? "320% 320%" : "0% 0%",
                transition: `mask-size 1100ms ${EMPHASIZED}, -webkit-mask-size 1100ms ${EMPHASIZED}`,
              } : undefined}
            />
            {animateReveal && !settled && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                <div className={cn(
                  "absolute inset-y-0 -start-2/3 w-2/3 -skew-x-12 bg-linear-to-r from-transparent via-tertiary-fixed/25 to-transparent mix-blend-screen",
                  "transition-[translate] delay-300 duration-1200 ease-[cubic-bezier(0.2,0,0,1)]",
                  revealed ? "translate-x-[300%]" : "translate-x-0",
                )} />
              </div>
            )}
          </>
        )}

        {developing && !reduced && (
          <ProgressiveBlur className={cn(
            "inset-x-0 top-0 h-[36%] animate-fade-in transition-opacity duration-700 ease-[cubic-bezier(0.2,0,0,1)]",
            generating ? "opacity-100" : "opacity-0",
          )} />
        )}

        {developing && (
          <div aria-hidden="true" className={cn(
            "absolute start-3 top-3 flex items-center gap-1.5 rounded-shape-full bg-surface/75 py-1 ps-1 pe-3 text-label-medium text-on-surface shadow-elevation-1 backdrop-blur-md",
            "animate-fade-in transition-[opacity,translate] duration-500 ease-[cubic-bezier(0.2,0,0,1)]",
            generating ? "opacity-100" : "-translate-y-1 opacity-0",
          )}>
            <Shape name={stepShape(shown)} motion={motion} speed="fast" className="size-5 text-tertiary" />
            {/* Labels share one cell, so the badge keeps its width as the phase changes. */}
            <span className="grid">
              {phases.map((label, i) => (
                <span key={label} className={cn(
                  "col-start-1 row-start-1 transition-[opacity,translate] duration-300 ease-[cubic-bezier(0.2,0,0,1)]",
                  i === phase ? "translate-y-0 opacity-100" : i < phase ? "-translate-y-1 opacity-0" : "translate-y-1 opacity-0",
                )}>{label}</span>
              ))}
            </span>
            <span className="min-w-[3.5ch] text-end text-on-surface-variant tabular-nums">{Math.round(shown * 100)}%</span>
          </div>
        )}

        {status === "error" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-surface-container p-4 text-center animate-fade-in">
            <Shape name="soft-boom" motion={motion} className="size-9 text-error" />
            <figcaption className="text-body-small text-balance text-on-surface-variant">{error || "This image couldn't be generated."}</figcaption>
          </div>
        )}
      </figure>
    </div>
  );
}
