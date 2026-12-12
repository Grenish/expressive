"use client";

import * as React from "react";
import { type SceneryProps, useScenery } from "@/registry/lib/scenery";
import { seededRandom } from "@/registry/lib/shader";

export interface AsciiPeaksProps extends SceneryProps {
  palette?: "mono" | "phosphor" | "amber";
  /** Number of character rows in the scene. */
  rows?: number;
  /** Vertical position of the mountain range, measured from the top. */
  horizon?: number;
  /** Width of the arch relative to its default span. */
  span?: number;
}

const palettes = {
  mono: ["#201f20", "#faf9fa"],
  phosphor: ["#071812", "#93ffbf"],
  amber: ["#1b120c", "#ffcb83"],
} as const;

const wrap = (x: number, period: number) => x - Math.floor(x / period) * period;

// A closed, uneven skyline. The end samples wrap back to the first peak
// so the same strip can run past the viewer indefinitely.
function skyline(seed: number, near: boolean) {
  const random = seededRandom(seed);
  let heights = near
    ? [0.58, 0.54, 0.62, 0.48, 0.56, 0.44, 0.59, 0.52, 0.63, 0.54, 0.46, 0.61, 0.55, 0.65, 0.58, 0.52]
    : [0.45, 0.44, 0.48, 0.43, 0.51, 0.47, 0.53, 0.42, 0.49, 0.45, 0.52, 0.48, 0.57, 0.49, 0.56, 0.53];
  for (let amplitude = 0.066; amplitude > 0.004; amplitude *= 0.65) {
    const next: number[] = [];
    for (let i = 0; i < heights.length; i++) {
      const h = heights[i]!;
      next.push(h, (h + heights[(i + 1) % heights.length]!) / 2 + (random() - 0.5) * amplitude);
    }
    heights = next;
  }
  return (x: number) => {
    const index = wrap(x, 1) * heights.length;
    const i = Math.floor(index);
    const left = heights[i]!;
    return left + (heights[(i + 1) % heights.length]! - left) * (index - i);
  };
}

function terrain(seed: number, near: boolean, cols: number, rows: number) {
  const random = seededRandom(seed);
  const height = skyline(seed, near);
  const top = Array.from({ length: cols }, (_, i) => Math.round(height(i / cols) * rows));
  const outline = top.map((y, i) => i && y !== top[i - 1] ? `H${i}V${y}` : "").join("");
  const lines: { row: number; text: string }[] = [];
  const start = Math.min(...top);
  const bottom = Math.ceil(rows * (near ? 1.16 : 0.78));
  for (let row = start; row < bottom; row++) {
    let text = "";
    for (let i = 0; i < cols; i++) {
      const depth = (row - top[i]!) / rows;
      if (depth < 0) { text += " "; continue; }
      // Follow the folds down each face. Nearby samples agree on the
      // direction of the hatching, but snow collects only on lit edges.
      const x = i / cols;
      const angle = x * 2 * Math.PI;
      const y = row / rows;
      const u = x + depth * 0.022 * Math.sin(5 * angle + 3 * y) + 0.009 * Math.sin(8 * angle + 28 * y) + 0.003 * Math.cos(14 * angle - 64 * y);
      const slope = (height(u + 0.006) - height(u - 0.006)) * 35;
      const light = Math.sin(20 * Math.PI * u + y * 16) + 0.65 * Math.cos(44 * Math.PI * u - y * 28);
      const snow = Math.max(0, 0.107 - depth) * 7.4 + light * 0.26 - slope * 0.22;
      const noise = random();
      if (noise > (0.65 - depth * 0.81) + 0.16 * light) text += " ";
      else if (depth < 0.23 && snow + random() * 0.55 > 0.98) {
        const ink = snow > 0.94 ? "#*■#■" : "xo+*o=";
        text += ink[Math.floor(random() * ink.length)];
      } else if (random() < 0.2 + depth * 1.7 || Math.abs(slope) < 0.19) text += random() < 0.84 ? "." : "-";
      else text += slope > 0 ? "\\" : "/";
    }
    if (text.trim()) lines.push({ row, text });
  }
  return { start, bottom, outline: `M0 ${top[0]}${outline}H${cols}V${rows * 1.3}H0Z`, lines };
}

interface RangeProps {
  seed: number;
  rows: number;
  near: boolean;
  width: number;
  tileWidth: number;
  moving: boolean;
  layer: React.RefObject<HTMLDivElement | null>;
  paper: string;
  id: string;
  horizon: number;
}

// Lay out one tile of glyphs, even on very wide banners. The painted layer
// needs just one tile of extra travel and no empty rows above the skyline.
const Range = React.memo(function Range({ seed, rows, near, width, tileWidth, paper, id, horizon, layer, moving }: RangeProps) {
  const cols = Math.round(tileWidth / 600 * rows / 0.6);
  const strip = React.useMemo(() => terrain(seed, near, cols, rows), [seed, near, cols, rows]);
  const height = strip.bottom - strip.start;
  return (
    <div ref={layer} className="absolute left-0" style={{
      willChange: moving ? "transform" : undefined,
      width: `${(width + tileWidth) / width * 100}%`,
      top: `${(strip.start / rows + horizon - 0.5) * 100}%`,
      height: `${height / rows * 100}%`,
    }}>
      <svg aria-hidden viewBox={`0 0 ${cols * (width + tileWidth) / tileWidth} ${height}`} preserveAspectRatio="none" className="size-full">
        <defs>
          <pattern id={id} patternUnits="userSpaceOnUse" width={cols} height={height}>
            <g transform={`translate(0 ${-strip.start})`}>
              <path fill={paper} d={strip.outline} />
              <g fontFamily="monospace" fontSize="1.21" textRendering="geometricPrecision">
                {strip.lines.map(({ row, text }) => (
                  <text key={row} xmlSpace="preserve" style={{ whiteSpace: "pre" }}
                    opacity={Math.max(0.55, Math.min(near ? 0.94 : 0.8, 1.76 - 1.26 * row / rows)).toFixed(2)}
                    y={row + 0.9} textLength={cols} lengthAdjust="spacingAndGlyphs">{text}</text>
                ))}
              </g>
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id})`} />
      </svg>
    </div>
  );
});

function arch(rows: number, radius: number, cell: number) {
  // Quantize both edges to complete glyphs, as on a terminal display.
  const step = 600 / rows;
  const ring = (outer: number, inner: number, fringe: boolean) => {
    let path = "";
    for (let row = 0; row < rows * 0.81; row++) {
      const y = (row + 0.5) * step - 388;
      const edge = (r: number) => Math.round(Math.sqrt(Math.max(0, r * r - y * y)) * radius / 394 / cell) * cell;
      const left = edge(inner), right = edge(outer);
      if (right <= left) continue;
      const top = row * step;
      const segment = (x: number, w: number) => `M${x.toFixed(2)} ${top.toFixed(2)}h${w.toFixed(2)}v${(step + 0.01).toFixed(2)}h-${w.toFixed(2)}Z`;
      const gap = fringe ? cell * 0.5 : 0;
      path += segment(-right, right - left - gap) + segment(left + gap, right - left - gap);
    }
    return path;
  };
  return { band: ring(394, 244, false), fringe: ring(438, 394, true) };
}

function sky(seed: number, width: number) {
  const random = seededRandom(seed);
  const dust = (count: number, w: number, top: number, dash: number) => Array.from({ length: count }, () =>
    `M${((random() - 0.5) * w).toFixed(1)} ${(top + random() * (440 - top)).toFixed(1)}h${(dash * (0.48 + random())).toFixed(1)}`).join("");
  return { stars: dust(Math.round(width / 22), width, 0, 0.7), flecks: dust(1020, 700, 140, 1.55) };
}

export function AsciiPeaks({ palette = "mono", rows: density = 108, horizon = 0.5, span = 1, children, ...props }: AsciiPeaksProps) {
  const rear = React.useRef<HTMLDivElement>(null);
  const front = React.useRef<HTMLDivElement>(null);
  const arc = React.useRef<HTMLDivElement>(null);
  const wind = React.useRef<HTMLDivElement>(null);
  const { width, root, id, seed, reducedMotion } = useScenery("ascii-peaks", props, ({ time, x, y, weight }) => {
    const pan = (x / width - 0.5) * weight;
    const lift = (y / 600 - 0.5) * weight;
    const drift = (speed: number, offset: number) =>
      `translate3d(${-wrap(time * speed + pan * offset, tileWidth) / (width + tileWidth) * 100}%,0,0)`;
    if (rear.current) rear.current.style.transform = drift(4, 18);
    if (front.current) front.current.style.transform = drift(10, 44);
    if (arc.current) arc.current.style.transform = `translate3d(${pan * 14 / width * 100}%,${lift * 2}%,0)`;
    if (wind.current) wind.current.style.transform = `translate3d(${-wrap(time * 20, 700) / dustWidth * 100}%,0,0)`;
  }, 24);

  const [paper, ink] = palettes[palette];
  const rows = Math.round(Math.min(140, Math.max(48, density)));
  const step = 600 / rows;
  const cell = step * 0.6;
  const radius = Math.min(394, width * 0.54) * Math.max(0.5, Math.min(span, 1.4));
  const tileWidth = Math.max(660, Math.min(1080, width));
  const active = !reducedMotion && props.playing !== false;
  const drifting = active && (props.speed ?? 1) > 0;
  const parallax = active && !!props.interactive;
  const paths = React.useMemo(() => arch(rows, radius, cell), [rows, radius, cell]);
  const skyMarks = React.useMemo(() => sky(seed, width), [seed, width]);
  const opening = 2 * 244 * radius / 394;
  const dustWidth = opening + 700;
  const level = Math.max(0.35, Math.min(0.65, horizon));
  return (
    <div {...root}>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 select-none" style={{ backgroundColor: paper, fill: ink }}>
        <svg aria-hidden viewBox={`0 0 ${width} 600`} preserveAspectRatio="none" className="size-full">
          <path d={skyMarks.stars} stroke={ink} strokeWidth=".8" strokeLinecap="round" opacity=".85" />
        </svg>
        {/* Translate prepainted layers. Updating an SVG transform inside the
            arch would invalidate the patterns on every frame of the drift. */}
        <div ref={arc} className="absolute inset-0" style={{ willChange: parallax ? "transform" : undefined }}>
          <svg aria-hidden viewBox={`0 0 ${width} 600`} preserveAspectRatio="none" className="size-full">
            <defs>
              <pattern id={id + "v"} patternUnits="userSpaceOnUse" width={cell * 2} height={step} viewBox="0 0 12 10">
                <path d="M.8 .7 5 9.3M7 9.3 11.2 .7" fill="none" stroke={ink} strokeWidth=".91" />
              </pattern>
              <pattern id={id + "slash"} patternUnits="userSpaceOnUse" width={cell * 4} height={step * 4} viewBox="0 0 24 40">
                <path d="M23 .7 19 9M17 11 13 19M11 21 7 29M5 31 1 39" fill="none" stroke={ink} strokeWidth="1" />
              </pattern>
            </defs>
            <g transform={`translate(${width / 2} 0)`}>
              <path d={paths.band} fill={`url(#${id}v)`} opacity=".94" />
              <path d={paths.fringe} fill={`url(#${id}slash)`} />
              <g transform={`scale(${radius / 394} 1)`} fill="none">
                <path d="M-341 146h138m-82 2h19m-46-17h101m-32 41h50m-29 43h75m-41-92h111M-180 18h87M-16 123h68" stroke={paper} strokeWidth="4" />
                <path d="M-341 146h138m-82 2h19m23 24h50m-29 43h75M-180 18h87" stroke={ink} strokeWidth=".5" />
              </g>
            </g>
          </svg>
          {/* The inner arch is an ellipse in the 600-unit coordinate system.
              Clip a pair of identical 700-unit strips to its opening. */}
          <div className="absolute overflow-hidden" style={{
            left: `${50 - opening / width * 50}%`, width: `${opening / width * 100}%`,
            top: "24%", height: `${488 / 6}%`, borderRadius: "50%",
          }}>
            <div ref={wind} className="absolute left-0" style={{
              willChange: drifting ? "transform" : undefined, width: `${dustWidth / opening * 100}%`,
              top: `${-4 / 488 * 100}%`, height: `${300 / 488 * 100}%`,
            }}>
              <svg aria-hidden viewBox={`${-opening / 2} 140 ${dustWidth} 300`} preserveAspectRatio="none" className="size-full" stroke={ink} strokeWidth=".65" opacity=".75">
                <path id={id + "dust"} d={skyMarks.flecks} />
                <use href={`#${id}dust`} x="700" />
              </svg>
            </div>
          </div>
        </div>
        {[false, true].map((near) => (
          <Range key={String(near)} layer={near ? front : rear} id={id + (near ? "near" : "far")}
            near={near} width={width} tileWidth={tileWidth} rows={rows} moving={drifting || parallax}
            seed={near ? seed + 73 : seed} paper={paper} horizon={level} />
        ))}
      </div>
      {children}
    </div>
  );
}
