"use client";

import * as React from "react";
import { Landscape, ridge, useScenery, type SceneryProps } from "@/registry/lib/scenery";
import { round, seededRandom, shaderColor, type ShaderColor } from "@/registry/lib/shader";

export interface AuroraProps extends SceneryProps {
  /** Colors along the curtain, left to right. */
  colors?: [ShaderColor, ShaderColor, ShaderColor];
  /** Vertical reach of the lights, 0 to 1. */
  intensity?: number;
}

function nightSky(seed: number, width: number) {
  const random = seededRandom(seed);
  const stars = Array.from({ length: 260 }, () => {
    const x = random() * width;
    const y = random() * 450;
    const r = 0.35 + random() ** 5 * 1.05;
    return `M${x.toFixed(1)} ${y.toFixed(1)}h${r.toFixed(1)}`;
  });
  return stars.join("");
}

function forest(seed: number, width: number) {
  const random = seededRandom(seed);
  const count = Math.min(160, Math.ceil(width / 7));
  return Array.from({ length: count }, (_, i) => {
    const x = (i / count) * width;
    const h = 42 + (0.14 + (2 * x / width - 1) ** 2) * (40 + random() * 140);
    const part = (size: number) => round(h * size, 2);
    return `M${x.toFixed(1)} ${(615 - h).toFixed(1)}l${part(-0.12)} ${part(0.62)}l${part(0.06)} ${part(-0.04)}l${part(-0.13)} ${part(0.42)}h${part(0.38)}l${part(-0.13)} ${part(-0.42)}l${part(0.06)} ${part(0.04)}Z`;
  }).join("");
}

// A single animated contour, repeated upward at falling opacity to form the veil.
function curtain(width: number, time: number, bend: number, lift: number) {
  const a = 0.23 + 0.08 * Math.sin(time * 0.43) + bend;
  const b = 0.67 + 0.14 * Math.sin(time * 0.32) + bend;
  const y = 195 + Math.sin(time * 0.56) * 42 + lift;
  return `M-40 144C${width * a} ${520 + lift} ${width * (a - 0.11)} ${y - 90} ${width * b} ${y}
    S${width * (b - 0.19)} 282 ${width * (b + 0.01)} ${340 + lift}
    Q${width * (b + 0.16)} 393 ${width + 40} 215`;
}

export function Aurora({ colors = ["#44fbf3", "#6bffa3", "#a382ff"], intensity = 0.8, children, ...props }: AuroraProps) {
  const line = React.useRef<SVGPathElement>(null);
  const stars = React.useRef<SVGGElement>(null);
  const { id, width: w, seed, root } = useScenery("aurora", props, (f) => {
    const bend = (f.x / w - 0.5) * f.weight * 0.43;
    line.current?.setAttribute("d", curtain(w, f.time, bend, (f.y - 300) * f.weight * 0.38));
    stars.current?.setAttribute("opacity", String(0.73 + Math.sin(f.time * 1.7) * 0.22));
  });
  const sky = React.useMemo(() => nightSky(seed, w), [seed, w]);
  const pines = React.useMemo(() => forest(seed + 12, w), [seed, w]);
  return (
    <div {...root}>
      <Landscape width={w}>
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor="#040629" /><stop offset=".37" stopColor="#102069" />
            <stop offset=".67" stopColor="#227daa" /><stop offset=".83" stopColor="#ffa2bd" /><stop offset="1" stopColor="#493f86" />
          </linearGradient>
          <linearGradient id={id + "light"}>
            {colors.map((color, i) => <stop key={i} offset={i / 2} stopColor={shaderColor(color)} />)}
          </linearGradient>
          <radialGradient id={id + "glow"}>
            <stop stopColor="#bbfcff" stopOpacity=".42" /><stop offset="1" stopColor="#bbfcff" stopOpacity="0" />
          </radialGradient>
          <path id={id + "veil"} ref={line} d={curtain(w, 0, 0, 0)} />
        </defs>
        <rect width={w} height="600" fill={`url(#${id})`} />
        <g stroke="#fff" strokeLinecap="round">
          <path d={sky} opacity=".62" />
          <g ref={stars} opacity=".73" strokeWidth="2">
            <path d={nightSky(seed + 9, w)} />
          </g>
        </g>
        <g transform={`translate(${w * 0.3} 119)`}>
          <circle r="102" fill={`url(#${id}glow)`} />
          <path d="M-6 -26A27 27 0 1 0 26 6A25 25 0 0 1 -6 -26Z" fill="#fffbe2" />
        </g>
        <g fill="none" stroke={`url(#${id}light)`} style={{ mixBlendMode: "screen" }}>
          {Array.from({ length: 40 }, (_, i) => (
            <use key={i} href={`#${id}veil`} transform={`translate(${i * 0.7} ${-i * 5 * intensity})`}
              strokeWidth={14 + i * 0.7} opacity={round(0.34 * (1 - i / 40) ** 3)} />
          ))}
          {Array.from({ length: 9 }, (_, i) => (
            <use key={i} href={`#${id}veil`} strokeWidth={18 + 9 * i} opacity={round(0.055 * (1 - i / 9) ** 2)} />
          ))}
        </g>
        <path fill="#62558e" d={ridge(w, [382, 407, 358, 434, 461, 428, 442, 411, 368, 421, 381], seed, 43)} />
        <path fill="#292959" d={ridge(w, [386, 423, 454, 473, 501, 479, 449, 467, 434, 388, 344], seed + 1, 34)} />
        <path fill="#0d1539" d={ridge(w, [438, 472, 485, 495, 521, 543, 507, 488, 458, 444, 405], seed + 2, 22)} />
        <path fill="#060b24" d={pines} />
      </Landscape>
      {children}
    </div>
  );
}
