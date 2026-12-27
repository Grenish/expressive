"use client";

import * as React from "react";
import { HEIGHT, reachSurface } from "@/registry/lib/reach";
import { type SceneryProps, useScenery } from "@/registry/lib/scenery";
import { seededRandom, type ShaderColor, shaderColor } from "@/registry/lib/shader";

export interface AsciiReachProps extends SceneryProps {
  /** Vertical placement of both hands. */
  align?: "top" | "center" | "bottom";
  /** Repeat your words across the hands instead of shading with ASCII marks. */
  text?: string;
  color?: ShaderColor;
  background?: ShaderColor;
  /** Character rows across the band the hands occupy, 32 to 96. */
  rows?: number;
  /** Distance between the index fingers, from 0 (touching) to 1. */
  gap?: number;
  /** Size of the hands relative to the frame, 0.7 to 1.25. */
  zoom?: number;
}

const marks = [".,:", ":;~", "-;=r", "+ixt", "czou", "oaeX", "O0HU", "#%8B", "WM@#", "MW#@", "o%ax", ":-+."];
const tones = [0.88, 1, 0.86];
const positions = { top: "8%", center: "50%", bottom: "92%" };
// Pivots in the drawing, measured from the horizontal center and the top.
const hands = [
  { sign: 1, tipX: -24.5, tipY: 128, jointX: -96.5, jointY: 94, rate: 0.73 },
  { sign: -1, tipX: 44.5, tipY: 120, jointX: 136.5, jointY: 158, rate: 0.92 },
] as const;

type Hand = typeof hands[number];
interface Line { x: number; row: number; length: number; text: string }

// Lay out the letters and highlights only when the type or framing changes.
// The projection buffers can be collected once the four SVG layers are built.
function typeset(rows: number, span: number, text: string, seed: number) {
  const cols = Math.min(640, Math.round(rows * span / (HEIGHT * 0.6)));
  const cell = span / cols;
  // Leave enough forearm beyond each edge for the full reach and pointer travel.
  const padding = Math.ceil(64 / cell);
  const stride = cols + 2 * padding;
  const light = reachSurface(cols, rows, span, padding);
  const words = Array.from(text.trim().replace(/\s+/g, " "));
  if (words.length) words.push(" ");
  const random = seededRandom(seed);

  function layer(hand: Hand, part: "palm" | "fingers") {
    const lines = tones.map(() => [] as Line[]);
    let fill = "";
    const split = Math.round(cols / 2);
    const from = hand.sign > 0 ? -padding : split;
    const to = hand.sign > 0 ? split : cols + padding;
    let x0 = to, x1 = from, y0 = rows, y1 = 0;
    for (let row = 0; row < rows; row++) {
      const offset = Math.floor(row * 0.618034 * words.length) + padding;
      let start = from;
      for (let col = from; col <= to; col++) {
        const shade = col < to ? light(row * stride + col + padding, part) : -1;
        const grain = shade < 0 ? 0 : random();
        const value = 0.1 + shade * 0.92 + (grain - 0.5) * 0.115;
        const tone = value < 0.5 ? 0 : value < 0.79 ? 1 : 2;
        if (tone !== 2) {
          if (start < col) fill += `M${start} ${row}h${col - start}v1.01h${start - col}z`;
          start = col + 1;
        }
        if (shade < 0) continue;
        x0 = Math.min(x0, col);
        x1 = Math.max(x1, col + 1);
        y0 = Math.min(y0, row);
        y1 = row + 1;
        const set = marks[Math.min(marks.length - 1, Math.floor(value * marks.length))]!;
        const glyph = words.length ? words[(col + offset) % words.length]! : set[Math.floor(grain * set.length)]!;
        if (glyph === " ") continue;
        const group = lines[tone]!;
        let line = group[group.length - 1];
        if (line?.row !== row) {
          line = { x: col, row, length: 0, text: "" };
          group.push(line);
        }
        line.text += " ".repeat(col - line.x - line.length) + glyph;
        line.length = col + 1 - line.x;
      }
    }
    // Crop each layer to its ink so the compositor needn't store a full-screen surface.
    const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
    return {
      part, viewBox: `${x0} ${y0} ${w} ${h}`,
      style: {
        left: `${100 * x0 / cols}%`, width: `${100 * w / cols}%`,
        top: `${100 * y0 / rows}%`, height: `${100 * h / rows}%`,
        transformOrigin: `${100 * (cols / 2 + hand.jointX / cell - x0) / w}% ${100 * (hand.jointY * rows / HEIGHT - y0) / h}%`,
      },
      ink: (
        <>
          <path d={fill} />
          {lines.map((group, i) => (
            <g key={i} fillOpacity={tones[i]} fontWeight={i === 1 ? 700 : 400} fill={i === 2 ? "var(--reach-paper)" : undefined}>
              {group.map(({ x, row, length, text }) => (
                <text key={row} x={x} y={row + 0.78} textLength={length} lengthAdjust="spacingAndGlyphs" style={{ whiteSpace: "pre" }}>{text}</text>
              ))}
            </g>
          ))}
        </>
      ),
    };
  }
  return hands.map(hand => [layer(hand, "fingers"), layer(hand, "palm")]);
}

// A fast slider drag can request several full layouts before the browser has
// painted one. Show the first change immediately, then print the latest value
// at most every 80 ms. The animation runs independently of these updates.
function useRows(density: number) {
  const value = Math.round(Math.min(96, Math.max(32, density)));
  const [rows, setRows] = React.useState(value);
  const last = React.useRef(-Infinity);
  React.useLayoutEffect(() => {
    if (value === rows) return;
    const print = () => {
      last.current = performance.now();
      setRows(value);
    };
    const delay = 80 - (performance.now() - last.current);
    if (delay <= 0) return print();
    const timer = window.setTimeout(print, delay);
    return () => window.clearTimeout(timer);
  }, [value, rows]);
  return rows;
}

function shift(hand: Hand, span: number, time: number, gap: number, x: number, y: number) {
  const { sign, rate } = hand;
  const close = Math.max(0, 1 - gap / 34);
  const angle = (sign * (y / 230 + Math.sin(time * rate) * 0.028) - close * 0.022) * Math.min(1, 603 / span);
  return `translate(${(x + sign * (34.5 - gap)) * 100 / span}%, ${(y - sign * close * 4) * 100 / HEIGHT}%) rotate(${angle}rad)`;
}

/** Two hands reaching into a band of type. Hold to bring the fingertips together. */
export function AsciiReach({
  align = "center", text = "", color = "#faf9f6", background = "#000", rows: density = 68,
  gap = 0.5, zoom = 1, children, ...props
}: AsciiReachProps) {
  const arms = React.useRef<(HTMLDivElement | null)[]>([]);
  const fingers = React.useRef<(SVGSVGElement | null)[]>([]);
  const hold = React.useRef(0);
  const distance = 69 * Math.max(0, Math.min(1, gap));
  const { width, root, seed, reducedMotion } = useScenery("ascii-reach", props, ({ time, x, y, weight, pressing, delta }) => {
    const aim = pressing ? 1 : 0;
    hold.current += (aim - hold.current) * (1 - Math.exp(-delta * 7));
    if (Math.abs(aim - hold.current) < 0.002) hold.current = aim;
    const breath = Math.sin(time * 0.76) * 0.23 + Math.sin(time * 1.49) * 0.06;
    const reach = distance * (1 - hold.current) * (1 - breath - 0.22 * weight);
    const steer = (at: number) => (Math.min(1, Math.max(0, at)) - 0.5) * 32 * weight;
    const offset = steer(x / width);
    const lift = steer(y / 600) + 3 * Math.sin(time * 0.55);
    // Move only the four composited layers. The work per frame is independent of rows.
    const curl = Math.sin(time * 1.16) * 0.046 - hold.current * 0.034;
    for (let i = 0; i < hands.length; i++) {
      const hand = hands[i]!, arm = arms.current[i], digits = fingers.current[i];
      if (arm) arm.style.transform = shift(hand, span, time, reach, offset, lift);
      if (digits) digits.style.transform = `rotate(${hand.sign * curl}rad)`;
    }
    return aim !== hold.current;
  }, 60);

  const rows = useRows(density);
  const frame = Math.max(603, width * HEIGHT / (600 * 0.72));
  const span = frame / Math.min(1.25, Math.max(0.7, zoom));
  const art = React.useMemo(() => typeset(rows, span, text, seed), [rows, span, text, seed]);
  const paper = shaderColor(background), top = positions[align];
  const moving = !reducedMotion && props.playing !== false && ((props.speed ?? 1) > 0 || props.interactive);
  const willChange = moving ? "transform" : undefined;
  return (
    <div {...root}>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 select-none" style={{ backgroundColor: paper }}>
        <div className="absolute left-0 w-full font-mono" style={{
          top, height: `${(100 * width * HEIGHT) / (600 * span)}%`, transform: `translateY(-${top})`,
          fill: shaderColor(color), "--reach-paper": paper, fontVariantLigatures: "none", fontKerning: "none",
        } as React.CSSProperties}>
          {hands.map((hand, i) => (
            <div key={hand.sign} ref={node => { arms.current[i] = node; }} className="absolute inset-0" style={{
              willChange, transformOrigin: `${50 + 100 * hand.tipX / span}% ${100 * hand.tipY / HEIGHT}%`,
              transform: shift(hand, span, 0, distance, 0, 0),
            }}>
              {art[i]!.map(({ part, style, viewBox, ink }) => (
                <svg key={part} ref={part === "fingers" ? node => { fingers.current[i] = node; } : undefined}
                  aria-hidden className="absolute" viewBox={viewBox} preserveAspectRatio="none"
                  fontSize="1" textRendering="geometricPrecision" style={part === "fingers" ? { ...style, willChange } : style}>
                  {ink}
                </svg>
              ))}
            </div>
          ))}
        </div>
      </div>
      {children}
    </div>
  );
}
