"use client";

import * as React from "react";
import { type ShaderColor, shaderColor, svgDataUri, useShaderId } from "@/registry/lib/shader";
import { cn } from "@/registry/lib/utils";

export interface HalftoneProps extends React.ComponentProps<"div"> {
  /** Distance between dots (or lines), in CSS pixels. */
  size?: number;
  /** `dots` for a print screen, `lines` for an engraved look. */
  pattern?: "dots" | "lines";
  /** Screen angle. 45° is the classic print angle. */
  angle?: 0 | 45;
  /** Ink color: a role, a CSS color, or `source` to keep the content's own colors in the dots. */
  color?: ShaderColor | "source";
  /** Paper behind the dots. Transparent by default, so the page shows through. */
  background?: ShaderColor;
  /** Tone contrast; 1 is faithful, higher pushes toward pure ink and paper. */
  contrast?: number;
  /**
   * Which tones get ink. `false`: the dark ones, like print. `true`: the light
   * ones, for light ink on dark paper. `auto` picks from the ink's lightness
   * (or the paper's, with `color="source"`), so the picture survives dark mode.
   */
  invert?: boolean | "auto";
}

/** Relative luminance (0–1) of a CSS color as it resolves inside `context`, or null where it can't be measured. */
function luminanceIn(context: Element, color: string): number | null {
  const probe = document.createElement("span");
  probe.style.color = color;
  probe.style.display = "none";
  context.appendChild(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();
  // A 1×1 canvas reads any color syntax (rgb, hex, oklch, color-mix…) back as sRGB bytes.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context2d = canvas.getContext?.("2d", { willReadFrequently: true });
  if (!context2d || !resolved) return null;
  context2d.fillStyle = resolved;
  context2d.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = context2d.getImageData(0, 0, 1, 1).data;
  const linear = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/**
 * Light ink belongs on the light tones. Measures the ink (or, for `source`, the
 * paper or the text color) and re-measures when the theme flips: a class or
 * style change on <html>, or the OS color scheme.
 */
function useLightInk(ref: React.RefObject<HTMLElement | null>, color: ShaderColor | "source", background?: ShaderColor) {
  const [light, setLight] = React.useState(false);
  React.useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      let value: number | null;
      if (color !== "source") value = luminanceIn(element, shaderColor(color));
      else if (background) value = luminanceIn(element, shaderColor(background)) ?? null;
      else value = luminanceIn(element, "currentColor");
      if (value === null) return;
      // Light ink, or (for source colors) dark paper: put ink where it's bright.
      const bright = color !== "source" || !background ? value > 0.4 : value < 0.4;
      setLight(bright);
    };
    measure();
    const observer = new MutationObserver(measure);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    media?.addEventListener("change", measure);
    return () => {
      observer.disconnect();
      media?.removeEventListener("change", measure);
    };
  }, [ref, color, background]);
  return light;
}

const svg = (side: number, body: string) =>
  svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" viewBox="0 0 ${side} ${side}">${body}</svg>`);

/** A disc whose opacity falls off linearly from 1 at its center to 0 at `r`. */
const disc = (id: string, cx: number, cy: number, r: number) =>
  `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;

/**
 * One cell of the screen as alpha: how far each pixel is from the nearest dot
 * center (or line), 1 at the center and 0 at the edge. Thresholding it against
 * the tone draws bigger dots where the content is darker.
 */
export function screenCell(size: number, pattern: "dots" | "lines", angle: 0 | 45): { side: number; uri: string } {
  // A 45° grid tiles with a square √2 times larger: one dot in the middle and a quarter dot in each corner.
  const side = angle === 45 ? size * Math.SQRT2 : size;
  const s = +side.toFixed(3);
  const h = s / 2;
  if (pattern === "lines") {
    // Rows of ink: lines whose thickness follows the tone. On 45°, the tile's diagonal holds two periods.
    const stops =
      angle === 45
        ? `<stop offset="0" stop-opacity=".04"/><stop offset=".25" stop-opacity="1"/><stop offset=".5" stop-opacity=".04"/><stop offset=".75" stop-opacity="1"/><stop offset="1" stop-opacity=".04"/>`
        : `<stop offset="0" stop-opacity=".04"/><stop offset=".5" stop-opacity="1"/><stop offset="1" stop-opacity=".04"/>`;
    const vector = angle === 45 ? `x1="0" y1="0" x2="${s}" y2="${s}"` : `x1="0" y1="0" x2="0" y2="${s}"`;
    return { side: s, uri: svg(s, `<linearGradient id="l" gradientUnits="userSpaceOnUse" ${vector}>${stops.replaceAll("<stop", '<stop stop-color="#fff"')}</linearGradient><rect width="${s}" height="${s}" fill="url(#l)"/>`) };
  }
  // Radius: 0.75 of the dot pitch, so dots just cover the paper at full ink.
  const r = +(size * 0.75).toFixed(3);
  if (angle === 0) return { side: s, uri: svg(s, `${disc("d", h, h, r)}<rect width="${s}" height="${s}" fill="url(#d)"/>`) };
  // Each dot fills only its own region (a diamond in the middle, triangles in the corners), so neighbors never double up.
  const regions = [
    ["c", h, h, `${h},0 ${s},${h} ${h},${s} 0,${h}`],
    ["a", 0, 0, `0,0 ${h},0 0,${h}`],
    ["b", s, 0, `${s},0 ${s},${h} ${h},0`],
    ["e", s, s, `${s},${s} ${h},${s} ${s},${h}`],
    ["f", 0, s, `0,${s} 0,${h} ${h},${s}`],
  ] as const;
  return {
    side: s,
    uri: svg(
      s,
      regions.map(([id, cx, cy]) => disc(id, cx, cy, r)).join("") +
        regions.map(([id, , , points]) => `<polygon points="${points}" fill="url(#${id})"/>`).join(""),
    ),
  };
}

/*
 * Print-style halftone over anything: photos, gradients, a MeshGradient,
 * text. The content stays in the DOM (selectable, accessible); only its
 * pixels are re-drawn as a screen of dots or lines, sized by how dark each
 * spot is.
 *   <Halftone size={6} color="primary"><img src="/portrait.jpg" alt="…" /></Halftone>
 * One SVG filter and no animation loop: it costs nothing until the content changes.
 */
export function Halftone({
  size = 8,
  pattern = "dots",
  angle = 45,
  color = "on-surface",
  background,
  contrast = 1,
  invert = "auto",
  className,
  style,
  children,
  ...props
}: HalftoneProps) {
  const id = useShaderId("halftone");
  const ref = React.useRef<HTMLDivElement>(null);
  const lightInk = useLightInk(ref, color, background);
  const bright = invert === "auto" ? lightInk : invert;
  const cell = React.useMemo(() => screenCell(Math.max(size, 2), pattern, angle), [size, pattern, angle]);
  // Ink = 1 − luminance (or luminance, inverted), stretched around mid gray by `contrast`; transparent stays inkless.
  const c = bright ? -contrast : contrast;
  const base = bright ? (1 - contrast) / 2 : (1 + contrast) / 2;
  const ink = `0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${-0.2126 * c} ${-0.7152 * c} ${-0.0722 * c} ${base} 0`;
  // Ink alpha ramps across about one pixel at the dot's edge: smooth, not blurry.
  const sharpness = Math.max(2, (pattern === "dots" ? size * 0.75 : cell.side / 2) * 1.25);

  return (
    <div
      ref={ref}
      data-slot="halftone"
      data-invert={bright ? "" : undefined}
      className={cn("relative", className)}
      style={{ filter: `url(#${id})`, ...style }}
      {...props}
    >
      {children}
      <svg aria-hidden width="0" height="0" className="pointer-events-none absolute size-0 overflow-hidden">
        <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feColorMatrix in="SourceGraphic" values={ink} result="ink" />
          <feImage href={cell.uri} x="0" y="0" width={cell.side} height={cell.side} preserveAspectRatio="none" result="cell" />
          <feTile in="cell" result="screen" />
          {/* screen + ink − 1: positive only inside the dots, which grow with the ink. */}
          <feComposite in="screen" in2="ink" operator="arithmetic" k1="0" k2="1" k3="1" k4="-1" result="sum" />
          <feComponentTransfer in="sum" result="dots">
            <feFuncA type="linear" slope={sharpness} intercept="0" />
          </feComponentTransfer>
          {color === "source" ? (
            <feComposite in="SourceGraphic" in2="dots" operator="in" result="out" />
          ) : (
            <>
              <feFlood style={{ floodColor: shaderColor(color) }} result="paint" />
              <feComposite in="paint" in2="dots" operator="in" result="out" />
            </>
          )}
          {background && (
            <>
              <feFlood style={{ floodColor: shaderColor(background) }} result="paper" />
              <feMerge>
                <feMergeNode in="paper" />
                <feMergeNode in="out" />
              </feMerge>
            </>
          )}
        </filter>
      </svg>
    </div>
  );
}
