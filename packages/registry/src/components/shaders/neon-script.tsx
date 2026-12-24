"use client";

import * as React from "react";
import { isStill, round, useShaderId, useShaderLoop } from "@/registry/lib/shader";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

// Single-line pen strokes in a shared writing space. Most letters meet at
// y=67, with the baseline at 80. A new M lifts the pen.
const glyphs: Record<string, [advance: number, path: string]> = {
  a: [54, "M0 67C6 45 28 13 41 38C26 22 -9 83 15 80Q26 79 40 43Q35 102 54 67"],
  b: [48, "M0 67C26 41 28 -16 14 -8Q4 -2 5 64C3 96 34 77 37 48C41 22 14 34 11 61Q15 84 48 67"],
  c: [49, "M0 67C4 42 35 15 34 42C34 32 23 30 12 47C-9 81 13 94 49 67"],
  d: [57, "M0 67Q19 19 38 40C27 24 -8 83 15 80Q32 78 42 33L48 -10C44 12 28 112 57 67"],
  e: [57, "M0 67C31 64 47 24 30 25C10 24 -5 85 24 81Q41 79 57 64"],
  f: [40, "M0 67C25 31 35 -18 19 -7C8 1 21 134 4 123C-6 116 19 69 40 67M0 47Q20 40 37 42"],
  g: [55, "M0 67Q19 19 38 40C27 24 -9 83 15 80Q31 77 41 38C39 91 42 136 17 121C2 107 35 82 55 67"],
  h: [52, "M0 67Q22 35 14 -8L6 80C15 50 39 10 36 48Q32 101 52 67"],
  i: [26, "M0 67Q12 52 12 36Q3 103 26 67M13 14L14 11"],
  j: [31, "M0 67L15 35C19 89 15 130 -5 119Q-18 107 31 67M17 14L18 10"],
  k: [52, "M0 67Q17 16 14 -7L7 80M10 62Q25 54 40 31M19 55Q36 96 52 67"],
  l: [29, "M0 67C24 16 28 -24 14 -8C2 10 -3 113 29 67"],
  m: [74, "M0 67Q16 6 9 79C21 33 41 5 33 79C56 14 61 24 57 58Q54 96 74 67"],
  n: [53, "M0 67Q16 6 9 79C23 35 44 8 37 58Q34 96 53 67"],
  o: [50, "M0 67C11 21 49 20 35 57C26 86 -5 90 3 56Q9 34 26 33C17 46 21 80 50 67"],
  p: [61, "M0 67L14 33Q8 92 9 143M11 65C30 15 61 13 40 56Q28 78 18 74Q36 86 61 67"],
  q: [55, "M0 67Q17 20 38 38C26 25 -8 79 14 80Q30 80 40 38L40 118Q39 79 55 67"],
  r: [54, "M0 67C23 35 17 14 10 30C4 46 30 42 37 35Q22 104 54 67"],
  s: [49, "M0 67Q17 48 24 27C12 43 50 75 19 81Q5 83 5 72Q24 85 49 67"],
  t: [36, "M0 67Q17 35 17 -5C12 31 -2 110 36 67M-3 35Q15 30 36 31"],
  u: [56, "M0 67L10 35C-3 105 30 85 40 34Q30 102 56 67"],
  v: [48, "M0 67Q6 55 7 33C5 126 47 48 33 34Q27 61 48 67"],
  w: [70, "M0 67L8 33C1 107 26 82 31 43C35 111 66 49 54 33Q51 62 70 67"],
  x: [57, "M0 64Q9 55 14 31C21 46 29 100 57 67M49 30L8 82"],
  y: [58, "M0 67L9 34C0 107 31 78 41 34C44 89 35 149 14 119Q6 101 58 67"],
  z: [49, "M0 67Q6 31 34 34Q26 54 6 76C54 31 38 132 13 117Q0 103 49 67"],
  A: [74, "M-5 83Q17 32 50 -10Q51 98 74 67M1 55L67 46"],
  B: [73, "M8 83L18 0M-4 18C39 -24 88 3 17 39C92 20 57 85 9 81Q40 94 73 67"],
  C: [75, "M58 17C78 -24 23 -4 7 46C-8 95 33 91 75 67"],
  D: [82, "M10 79L15 2M-3 12C67 -29 99 61 17 79Q46 91 82 67"],
  E: [79, "M63 8C54 -24 -25 37 31 34C-28 60 -4 111 79 64"],
  F: [60, "M-4 10Q20 -3 70 -3M27 3L16 83M4 44L52 38"],
  G: [76, "M58 12C54 -25 -2 12 6 65Q14 99 51 54M32 49Q81 38 76 67M53 47L46 88"],
  H: [82, "M18 -5L7 82M4 51L68 37M67 -5Q44 107 82 67"],
  I: [38, "M-2 6L42 -2M24 1L11 78M-4 85L38 74"],
  J: [56, "M6 4L60 -1M40 1C35 67 25 113 -9 67"],
  K: [82, "M18 -4L7 81M72 -3L13 47Q63 95 82 67"],
  L: [64, "M-1 65C47 30 39 -37 19 10Q8 35 9 80Q35 68 64 77"],
  M: [100, "M0 80L23 -3L38 62L81 -7Q66 95 100 67"],
  N: [85, "M1 79L18 -4L55 78Q61 42 76 -7"],
  O: [83, "M54 0C25 -18 -20 74 20 80C62 85 86 -6 42 7Q19 38 83 67"],
  P: [68, "M10 83L18 -1M-4 17C35 -25 102 16 20 48"],
  Q: [83, "M54 0C25 -18 -20 74 20 80C62 85 86 -6 42 7M32 56Q53 88 83 76"],
  R: [76, "M8 82L19 2M-4 17C44 -31 94 26 17 42Q60 94 76 67"],
  S: [69, "M59 12C76 -21 -27 14 20 37C99 69 -3 105 2 63M38 78Q58 79 69 67"],
  T: [60, "M-10 14Q19 -1 73 -5M33 3L21 80"],
  U: [86, "M12 -6C-17 113 39 99 65 1Q46 99 86 67"],
  V: [78, "M0 12Q8 49 19 81L78 -9"],
  W: [109, "M1 3L12 79L52 13L63 81L108 -8"],
  X: [76, "M6 1L62 81M70 -6L0 83"],
  Y: [68, "M5 3Q16 26 28 40L69 -5M28 40L19 83"],
  Z: [72, "M1 9L69 -2L0 80Q41 69 72 73"],
  "0": [54, "M28 7C-3 7 -13 99 26 77C49 66 57 -4 25 8"],
  "1": [35, "M0 29L23 7L13 79"],
  "2": [54, "M3 25C14 -7 69 6 27 46L1 79L48 74"],
  "3": [53, "M6 16C44 -13 60 21 21 39C62 29 43 100 -1 74"],
  "4": [53, "M29 6L0 58L47 55M37 23L30 80"],
  "5": [53, "M48 7L15 9L6 43C61 13 38 99 0 75"],
  "6": [53, "M38 6C0 19 -11 97 24 79C54 63 41 23 7 49"],
  "7": [48, "M0 13L48 7L13 81"],
  "8": [56, "M23 42C-33 72 50 107 40 59C32 37 3 41 10 20C26 -14 72 12 23 42"],
  "9": [53, "M42 33C45 -16 -15 16 6 44Q18 59 42 27L16 81"],
  ".": [22, "M5 77L6 74"],
  "!": [26, "M16 1L8 54M6 78L7 75"],
  "?": [44, "M-2 18C18 -14 70 11 19 46L16 54M13 77L14 74"],
  "-": [41, "M4 55L32 50"],
  " ": [29, ""],
};

const inks = {
  candy: ["#f065ce", "#6037b6", "#60c9fa", "#83f0ff", "#ec7ad4"],
  citrus: ["#ff722b", "#ec318b", "#ffb43e", "#fff9a4", "#ff9e48"],
  mint: ["#56f0c7", "#145a95", "#6d8dff", "#befff6", "#69f8cd"],
};

export interface NeonScriptProps extends Omit<React.ComponentProps<"div">, "children"> {
  text: string;
  palette?: keyof typeof inks;
  underline?: boolean;
  /** Tilt of the baseline in degrees. */
  tilt?: number;
  /** Width of the tube in lettering units. */
  thickness?: number;
  /** Animate the pen strokes on mount. */
  write?: boolean;
  speed?: number;
  playing?: boolean;
  motion?: MotionProp;
}

function lettering(text: string, underline: boolean) {
  const paths: string[] = [];
  let width = 0;
  let fallback = false;
  for (const char of text) {
    const glyph = glyphs[char];
    if (!glyph) fallback = true;
    const [advance, path] = glyph ?? [65, ""];
    if (path) {
      const translated = path.replace(/(-?\d+) (-?\d+)/g, (_, x, y) => `${Number(x) + width} ${y}`);
      paths.push(...translated.split(/(?=M)/));
    }
    width += advance;
  }
  if (fallback) paths.length = 0;
  if (underline && width > 0) {
    paths.push(`M${width * 0.12} 122C${width * 0.63} 99 ${width * 1.14} 88 ${width + 30} 151`);
  }
  return { width, paths, fallback };
}

/** A layered glass-tube sign. Each stroke is shared by the rim and the core. */
export function NeonScript({
  text, palette = "candy", underline = true, tilt = -10, thickness = 15, write = false,
  speed = 1, playing = true, motion, className, ...props
}: NeonScriptProps) {
  const id = useShaderId("neon");
  const label = text.trim();
  const { paths, width, fallback } = React.useMemo(() => lettering(label, underline), [label, underline]);
  const root = React.useRef<HTMLDivElement>(null);
  const pen = React.useRef<SVGGElement>(null);
  const reveal = React.useRef<SVGRectElement>(null);
  const shine = React.useRef<SVGLinearGradientElement>(null);
  const elapsed = React.useRef(0);
  const [edge, shadow, mid, light, accent] = inks[palette];
  const { reducedMotion } = useShaderLoop(root, (_, dt) => {
    if (!playing || !speed) return false;
    const before = elapsed.current;
    elapsed.current += dt * speed;
    const time = elapsed.current;
    if (write && before < 2) {
      reveal.current?.setAttribute("width", String((width + 60) * Math.min(1, time / 1.52)));
      paths.forEach((_, i) => {
        const progress = underline && i === paths.length - 1
          ? (time - 1.52) / 0.48
          : time / 1.52 * (paths.length - Number(underline)) - i;
        const path = pen.current?.children[i];
        if (!path) return;
        if (progress <= 0) path.setAttribute("visibility", "hidden");
        else {
          path.removeAttribute("visibility");
          path.setAttribute("stroke-dashoffset", String(Math.max(0, 1 - progress)));
        }
      });
    }
    shine.current?.setAttribute("gradientTransform", `translate(${Math.sin(time * 0.85) * width * 0.17} 0)`);
    return false;
  }, { playing: playing && speed > 0, motion, fps: 30 });

  React.useLayoutEffect(() => {
    elapsed.current = 0;
    const start = write && playing && speed > 0 && !isStill(root.current, motion, reducedMotion);
    reveal.current?.setAttribute("width", String(start ? 0 : width + 60));
    for (const path of pen.current?.querySelectorAll("path") ?? []) {
      if (start) path.setAttribute("visibility", "hidden");
      else path.removeAttribute("visibility");
      path.removeAttribute("stroke-dashoffset");
    }
  }, [paths, write, reducedMotion, motion, width]);

  const height = round((underline ? 222 : 214) + width * Math.abs(Math.sin(tilt * Math.PI / 180)), 2);
  const end = width + 105;
  return (
    <div {...props} data-slot="neon-script" ref={root} className={cn("relative", className)}>
      <svg role="img" aria-hidden={!label || undefined} aria-label={label} viewBox={`0 0 ${end} ${height}`} className="block size-full">
        <defs>
          <linearGradient id={id + "edge"} gradientUnits="userSpaceOnUse" x2={width}>
            <stop stopColor={edge} /><stop offset=".45" stopColor={accent} /><stop offset="1" stopColor={edge} />
          </linearGradient>
          <linearGradient ref={shine} id={id + "core"} gradientUnits="userSpaceOnUse" x1="0" y1="90" x2={width} y2="0">
            <stop stopColor={shadow} /><stop offset=".1" stopColor={mid} />
            <stop offset=".27" stopColor={light} /><stop offset=".37" stopColor={accent} />
            <stop offset=".52" stopColor={light} /><stop offset=".86" stopColor={mid} /><stop offset="1" stopColor={shadow} />
          </linearGradient>
          <filter id={id + "soft"} colorInterpolationFilters="sRGB" x="-30%" y="-40%" width="160%" height="180%">
            <feGaussianBlur stdDeviation={thickness * 0.082} />
          </filter>
          {fallback && (
            <clipPath id={id + "reveal"}>
              <rect ref={reveal} x="-30" y="-40" width={width + 60} height="200" />
            </clipPath>
          )}
          <g id={id} ref={pen} fill="none" strokeLinecap="round" strokeLinejoin="round">
            {paths.map((path, i) => <path key={i} d={path} pathLength={1} strokeDasharray="1 1" />)}
            {fallback && <text clipPath={`url(#${id}reveal)`} x="0" y="80" fontFamily="cursive" fontSize="95" textLength={width} lengthAdjust="spacingAndGlyphs" fill={light} strokeWidth={thickness * 0.22}>{label}</text>}
          </g>
        </defs>
        <g transform={`translate(${end / 2} ${height / 2}) rotate(${tilt}) skewX(-14) translate(${-width / 2} ${underline ? -70 : -57})`}>
          <use href={`#${id}`} stroke={`url(#${id}edge)`} strokeWidth={thickness} />
          <use href={`#${id}`} stroke="#ecabf5" strokeWidth={thickness * 0.86} opacity=".48" />
          <use href={`#${id}`} stroke={`url(#${id}core)`} strokeWidth={thickness * 0.68} filter={`url(#${id}soft)`} />
        </g>
      </svg>
    </div>
  );
}
