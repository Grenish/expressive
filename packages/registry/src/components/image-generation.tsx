"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { CircularProgress } from "@/registry/components/progress";
import type { MotionProp } from "@/registry/lib/use-motion";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";

/*
 * A frame for an image that a model is making. It starts as noise in your
 * theme's colors, shows each partial image as it arrives with less noise over
 * it, and clears to the finished one. Every input but `status` is optional:
 * some APIs report steps, some stream a few partial images and some send
 * nothing until the end.
 *
 *   <ImageGeneration status="generating" progress={12 / 28} previewSrc={partial} onCancel={stop} />
 *   <ImageGeneration status="done" src={url} alt="A lighthouse at dusk" onRetry={run} downloadName="lighthouse.png" />
 */

export type ImageGenerationStatus = "queued" | "generating" | "done" | "error" | "canceled";
/** Width to height, e.g. "1:1", "4:5" or "16:9". */
export type ImageAspectRatio = `${number}:${number}`;

export interface ImageGenerationProps extends Omit<React.ComponentProps<"div">, "children"> {
  status: ImageGenerationStatus;
  /** 0 to 1, such as steps done out of all steps. Leave it out to show the elapsed time instead. */
  progress?: number;
  /** The newest partial image. It stays up until the next one has loaded. */
  previewSrc?: string;
  /** The finished image. */
  src?: string;
  alt?: string;
  aspectRatio?: ImageAspectRatio;
  /** Replaces "Queued" and "Generating" in the status, for example "2nd in line". */
  label?: string;
  /** Shown when status is error. */
  error?: string;
  /** Adds a cancel button while the image is queued or generating. */
  onCancel?: () => void;
  /** Adds "Try again" after an error or a cancel, and a regenerate button to the finished image. */
  onRetry?: () => void;
  /** Adds a download button to the finished image, which saves it under this file name. */
  downloadName?: string;
  /** More buttons for the finished image, before the built-in ones. */
  actions?: React.ReactNode;
  motion?: MotionProp;
}

const clamp = (n: number) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));

function ratioOf(ratio: ImageAspectRatio) {
  const [w = 1, h = 1] = ratio.split(":").map(Number);
  return `${w > 0 ? w : 1} / ${h > 0 ? h : 1}`;
}

/* ------------------------------------------------------------------------ */
/* Noise                                                                    */
/* ------------------------------------------------------------------------ */

/** Size of one block of noise in CSS pixels, and the most blocks to draw across. */
const BLOCK = 3, MOST = 160;
/** Soft patches of color under the grain. */
const PATCHES = 5;
const ROLES = ["surface-container-highest", "primary-container", "tertiary-container", "secondary-container"];

function gaussian(length: number) {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i += 2) {
    const r = Math.sqrt(-2 * Math.log(1 - Math.random())), a = 2 * Math.PI * Math.random();
    out[i] = r * Math.cos(a);
    if (i + 1 < length) out[i + 1] = r * Math.sin(a);
  }
  return out;
}

/**
 * Noise that keeps changing without flickering: it turns from one random field
 * into the next, and every mix on the way is just as noisy as the two ends.
 */
class Field {
  private from: Float32Array;
  private to: Float32Array;
  private angle = 0;
  private speed: number;
  readonly value: Float32Array;
  constructor(length: number, speed: number) {
    this.speed = speed;
    this.from = gaussian(length);
    this.to = gaussian(length);
    this.value = this.from.slice();
  }
  step(seconds: number) {
    this.angle += seconds * this.speed;
    if (this.angle >= Math.PI / 2) {
      this.angle %= Math.PI / 2;
      this.from = this.to;
      this.to = gaussian(this.from.length);
    }
    const a = Math.cos(this.angle), b = Math.sin(this.angle);
    for (let i = 0; i < this.value.length; i++) this.value[i] = this.from[i]! * a + this.to[i]! * b;
  }
}

/** What a model starts from, drawn over the image until enough of it is there. */
function Noise({ amount, still, className }: { amount: number; still: boolean; className?: string }) {
  const canvas = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    const node = canvas.current;
    const ctx = node?.getContext("2d");
    if (!node || !ctx) return;
    let cols = 0, rows = 0, frame = 0, last = 0, read = -1, visible = true;
    let grain: Field | undefined, picture: ImageData | undefined;
    const patches = new Field(PATCHES * PATCHES * ROLES.length, 0.5);
    const tint = new Float32Array(PATCHES * PATCHES * 3);
    let colors: number[][] = [];

    // Let the browser turn any CSS color into numbers.
    const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const readColors = () => {
      const styles = getComputedStyle(node);
      colors = ROLES.map((role) => {
        if (!probe) return [128, 128, 128];
        probe.fillStyle = styles.getPropertyValue(`--ex-color-${role}`).trim() || "#888";
        probe.fillRect(0, 0, 1, 1);
        return Array.from(probe.getImageData(0, 0, 1, 1).data.slice(0, 3));
      });
    };

    const paint = () => {
      if (!grain || !picture) return;
      for (let p = 0; p < PATCHES * PATCHES; p++) {
        let total = 0, r = 0, g = 0, b = 0;
        colors.forEach((color, c) => {
          // The neutral surface leads, so the colors stay a hint.
          const weight = Math.exp(patches.value[p * ROLES.length + c]! * 0.9 + (c ? 0 : 1.1));
          total += weight;
          r += color[0]! * weight; g += color[1]! * weight; b += color[2]! * weight;
        });
        tint[p * 3] = r / total; tint[p * 3 + 1] = g / total; tint[p * 3 + 2] = b / total;
      }
      const { data } = picture;
      for (let y = 0, i = 0; y < rows; y++) {
        const v = (y / Math.max(1, rows - 1)) * (PATCHES - 1), y0 = Math.min(PATCHES - 2, Math.floor(v)), fy = v - y0;
        for (let x = 0; x < cols; x++, i++) {
          const u = (x / Math.max(1, cols - 1)) * (PATCHES - 1), x0 = Math.min(PATCHES - 2, Math.floor(u)), fx = u - x0;
          const at = (y0 * PATCHES + x0) * 3, below = at + PATCHES * 3;
          const shared = grain.value[i * 4]! * 17;
          for (let c = 0; c < 3; c++) {
            const base = (tint[at + c]! * (1 - fx) + tint[at + 3 + c]! * fx) * (1 - fy) + (tint[below + c]! * (1 - fx) + tint[below + 3 + c]! * fx) * fy;
            data[i * 4 + c] = base + shared + grain.value[i * 4 + 1 + c]! * 10;
          }
          data[i * 4 + 3] = 255;
        }
      }
      ctx.putImageData(picture, 0, 0);
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 48) return;
      const seconds = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      // Follow a theme change without reading styles on every frame.
      if (now - read > 500) { readColors(); read = now; }
      grain?.step(seconds);
      patches.step(seconds);
      paint();
    };
    const run = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (visible && !still) frame = requestAnimationFrame(tick);
    };

    const resize = () => {
      const box = node.getBoundingClientRect();
      const nextCols = Math.min(MOST, Math.max(1, Math.round(box.width / BLOCK)));
      const nextRows = Math.max(1, Math.round((nextCols * box.height) / (box.width || 1)));
      if (nextCols === cols && nextRows === rows) return;
      node.width = cols = nextCols;
      node.height = rows = nextRows;
      grain = new Field(cols * rows * 4, 1.5);
      picture = ctx.createImageData(cols, rows);
      readColors();
      paint();
    };
    const sizes = new ResizeObserver(resize);
    sizes.observe(node);
    const views = new IntersectionObserver(([entry]) => { visible = entry!.isIntersecting; run(); });
    views.observe(node);
    resize();
    run();
    return () => { cancelAnimationFrame(frame); sizes.disconnect(); views.disconnect(); };
  }, [still]);

  return (
    <canvas ref={canvas} aria-hidden="true" data-slot="image-generation-noise"
      className={cn("pointer-events-none absolute inset-0 size-full [image-rendering:pixelated] transition-opacity duration-700 ease-out", className)}
      style={{ opacity: amount }} />
  );
}

/* ------------------------------------------------------------------------ */
/* Small parts                                                              */
/* ------------------------------------------------------------------------ */

const paths = {
  close: "m6.4 19.05-1.45-1.45 5.6-5.6-5.6-5.6L6.4 4.95l5.6 5.6 5.6-5.6 1.45 1.45-5.6 5.6 5.6 5.6-1.45 1.45-5.6-5.6z",
  retry: "M12 20q-3.35 0-5.675-2.325T4 12t2.325-5.675T12 4q1.725 0 3.3.712T18 6.75V4h2v7h-7V9h4.2q-.8-1.4-2.187-2.2T12 6Q9.5 6 7.75 7.75T6 12t1.75 4.25T12 18q1.925 0 3.475-1.1T17.65 14h2.1q-.7 2.65-2.85 4.325T12 20",
  download: "m12 16-5-5 1.4-1.45 2.6 2.6V4h2v8.15l2.6-2.6L17 11zm-6 4q-.825 0-1.412-.587T4 18v-3h2v3h12v-3h2v3q0 .825-.587 1.413T18 20z",
};
const Glyph = ({ name }: { name: keyof typeof paths }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={paths[name]} /></svg>
);

/** Seconds since `active` last turned true. */
function useElapsed(active: boolean) {
  const [seconds, setSeconds] = React.useState(0);
  React.useEffect(() => {
    if (!active) return;
    setSeconds(0);
    const start = performance.now();
    const timer = window.setInterval(() => setSeconds(Math.floor((performance.now() - start) / 1000)), 250);
    return () => window.clearInterval(timer);
  }, [active]);
  return seconds;
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** Save a file. Images on another site only download as a blob, so fall back to a new tab when that is blocked. */
async function save(src: string, name: string) {
  const link = document.createElement("a");
  let blob: string | undefined;
  try {
    const response = await fetch(src);
    if (!response.ok) throw new Error(response.statusText);
    blob = URL.createObjectURL(await response.blob());
    link.href = blob;
    link.download = name;
  } catch {
    link.href = src;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  link.click();
  if (blob) window.setTimeout(() => URL.revokeObjectURL(blob), 10_000);
}

// Legible on any picture.
const overlay = "bg-surface/85 text-on-surface backdrop-blur-md";

/* ------------------------------------------------------------------------ */
/* ImageGeneration                                                          */
/* ------------------------------------------------------------------------ */

/** The pictures on screen. `count` numbers them, so each one keeps its element while it fades in. */
interface Pictures { count: number; shown?: string; under?: string; partials: number }

const announcements = { queued: "Image queued", generating: "Generating image", done: "Image ready", canceled: "Image canceled" };
const working = (status: ImageGenerationStatus) => status === "queued" || status === "generating";

export function ImageGeneration({
  status, progress, previewSrc, src, alt = "", aspectRatio = "1:1", label, error, onCancel, onRetry, downloadName, actions, motion,
  className, style, ...props
}: ImageGenerationProps) {
  const still = useReducedMotion() || motion === "none";
  const frame = React.useRef<HTMLDivElement>(null);
  const [pictures, setPictures] = React.useState<Pictures>({ count: 0, shown: status === "done" ? src : undefined, partials: 0 });
  const [settled, setSettled] = React.useState(status === "done");
  const [broken, setBroken] = React.useState<string>();
  const [saving, setSaving] = React.useState(false);
  const elapsed = useElapsed(status === "generating");

  // A new run starts over: the last picture goes back under the noise.
  const [previous, setPrevious] = React.useState(status);
  if (previous !== status) {
    setPrevious(status);
    if (working(status) && !working(previous)) {
      setPictures(({ count, shown }) => ({ count: count + 1, under: shown, partials: 0 }));
      setSettled(false);
      setBroken(undefined);
    }
  }

  const wanted = status === "done" ? src : status === "generating" ? previewSrc : undefined;
  const failed = status === "error" || (status === "done" && Boolean(src) && broken === src);
  const ready = status === "done" && Boolean(src) && pictures.shown === src && !failed;
  const incoming = wanted && wanted !== pictures.shown && wanted !== broken ? wanted : undefined;

  const show = (node: HTMLImageElement, loaded: string) => {
    // Let the browser register the hidden state first, or a cached image would skip its fade.
    void getComputedStyle(node).opacity;
    setPictures((now) => now.shown === loaded ? now : {
      count: now.count + 1, shown: loaded, under: now.shown ?? now.under, partials: now.partials + 1,
    });
  };

  // Once the finished image is clear, drop the noise and the picture below it.
  React.useEffect(() => {
    if (!ready || settled) return;
    const timer = window.setTimeout(() => {
      setSettled(true);
      setPictures((now) => ({ ...now, under: undefined }));
    }, still ? 0 : 1300);
    return () => window.clearTimeout(timer);
  }, [ready, settled, still]);

  // The button that was pressed may be gone, so hand focus to the one that replaced it.
  const pressed = React.useRef(false);
  React.useEffect(() => {
    if (!pressed.current) return;
    pressed.current = false;
    if (frame.current && !frame.current.contains(document.activeElement)) {
      (frame.current.querySelector<HTMLElement>("button:not(:disabled)") ?? frame.current).focus({ preventScroll: true });
    }
  }, [status]);
  const press = (action: () => void) => () => { pressed.current = true; action(); };

  const partial = !ready && pictures.shown !== undefined;
  let noise = 1;
  if (ready) noise = 0;
  else if (partial) noise = progress === undefined ? [0.45, 0.28, 0.16][Math.min(pictures.partials, 3) - 1] ?? 0.16 : 0.75 * (1 - clamp(progress)) ** 1.2;

  const stack = [
    { id: pictures.count - 1, url: pictures.under, up: true },
    { id: pictures.count, url: pictures.shown, up: true },
    { id: pictures.count + 1, url: incoming, up: false },
  ];
  const soft = status === "done" ? (partial ? 10 : 28) : 14;
  const text = label ?? (status === "queued" ? "Queued" : "Generating");
  const message = status === "error" ? error || "The image couldn't be generated." : "The image couldn't be loaded.";

  return (
    <div
      ref={frame}
      data-slot="image-generation"
      data-status={status}
      tabIndex={-1}
      aria-busy={working(status)}
      className={cn("group/image @container relative isolate w-full overflow-hidden rounded-shape-extra-large bg-surface-container-highest outline-none", className)}
      style={{ aspectRatio: ratioOf(aspectRatio), ...style }}
      {...props}
    >
      <span role="status" className="sr-only">{failed ? message : announcements[status as keyof typeof announcements]}</span>

      {!failed && stack.map(({ id, url, up }) => {
        if (!url) return null;
        const final = ready && url === src && id === pictures.count;
        return (
          <img
            key={id}
            src={url}
            alt={final ? alt : ""}
            aria-hidden={final ? undefined : true}
            decoding="async"
            // A cached image can finish loading before React listens for it.
            ref={up ? undefined : (node) => { if (node?.complete && node.naturalWidth) show(node, url); }}
            onLoad={up ? undefined : (event) => show(event.currentTarget, url)}
            onError={() => setBroken(url)}
            className="absolute inset-0 size-full object-cover transition-[opacity,filter] duration-1000 ease-out"
            style={{
              opacity: up ? 1 : 0,
              filter: still || settled ? undefined : `blur(${up ? 0 : soft}px)`,
              transitionDuration: still ? "0s" : undefined,
            }}
          />
        );
      })}

      {!settled && !failed && <Noise amount={noise} still={still || status === "queued" || status === "canceled"} />}

      {status === "canceled" && (
        <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2">
          <span aria-hidden="true" className={cn("flex h-8 items-center rounded-shape-full px-3 text-label-medium", overlay)}>Canceled</span>
          {onRetry && <Button size="xs" variant="tonal" motion={motion} onClick={press(onRetry)}>Try again</Button>}
        </div>
      )}

      {working(status) && (
        <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 animate-fade-in">
          <span className={cn("flex h-8 min-w-0 items-center gap-2 rounded-shape-full px-1.5 text-label-medium @[10rem]:pe-3", overlay)}>
            <CircularProgress size={20} aria-label="Image progress" className="shrink-0"
              value={status === "generating" && progress !== undefined ? Math.round(clamp(progress) * 100) : null} />
            <span aria-hidden="true" className="hidden truncate @[10rem]:block">{text}</span>
            {status === "generating" && (
              <span aria-hidden="true" className="hidden text-on-surface-variant tabular-nums @[10rem]:block">
                {progress === undefined ? clock(elapsed) : `${Math.round(clamp(progress) * 100)}%`}
              </span>
            )}
          </span>
          {onCancel && (
            <Button size="icon-xs" variant="tonal" aria-label="Cancel" title="Cancel" motion={motion} className={cn("shrink-0", overlay)} onClick={press(onCancel)}>
              <Glyph name="close" />
            </Button>
          )}
        </div>
      )}

      {ready && (actions || onRetry || downloadName) && (
        <div className={cn(
          "absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-end gap-1.5 transition-opacity duration-200",
          "opacity-0 group-focus-within/image:opacity-100 group-hover/image:opacity-100 [@media(hover:none)]:opacity-100",
        )}>
          {actions}
          {onRetry && (
            <Button size="icon-xs" variant="tonal" aria-label="Regenerate" title="Regenerate" motion={motion} className={overlay} onClick={press(onRetry)}>
              <Glyph name="retry" />
            </Button>
          )}
          {downloadName && (
            <Button size="icon-xs" variant="tonal" aria-label="Download" title="Download" motion={motion} className={overlay} disabled={saving}
              onClick={() => { setSaving(true); void save(src!, downloadName).finally(() => setSaving(false)); }}>
              <Glyph name="download" />
            </Button>
          )}
        </div>
      )}

      {failed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface-container-high p-2 text-center @[10rem]:gap-3 @[10rem]:p-4 animate-fade-in">
          <p aria-hidden="true" title={message} className="line-clamp-2 text-body-small text-balance text-on-surface-variant @[10rem]:line-clamp-5 @[10rem]:text-body-medium">{message}</p>
          {onRetry && <Button size="xs" variant="tonal" motion={motion} onClick={press(onRetry)}>Try again</Button>}
        </div>
      )}
    </div>
  );
}
