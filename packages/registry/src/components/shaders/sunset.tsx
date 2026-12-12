"use client";

import * as React from "react";
import { Landscape, ridge, useScenery, type SceneryProps } from "@/registry/lib/scenery";
import { seededRandom } from "@/registry/lib/shader";

const skies = {
  peach: ["#6452b8", "#fc8090", "#ffc36c", "#fff4bd", "#cb6278", "#844477", "#4c3064", "#241c49"],
  ember: ["#592368", "#f13f4c", "#ff9530", "#fff4ac", "#d54c41", "#9b2945", "#5f1c42", "#241435"],
  lilac: ["#332072", "#aa79ec", "#ffadc4", "#fff4dc", "#9961ad", "#623989", "#342267", "#191335"],
} as const;

export interface SunsetProps extends SceneryProps {
  palette?: keyof typeof skies;
  /** Height of the sun above the water, 0 to 1. */
  elevation?: number;
  /** Radius in a 600-unit tall scene. */
  radius?: number;
}

function reflections(seed: number) {
  const random = seededRandom(seed);
  return Array.from({ length: 5 }, (_, i) => {
    let path = "";
    for (let j = 0; j < 35; j++) {
      const distance = random() ** 2;
      const y = 361 + distance * 240;
      const x = (random() - 0.5) * (92 + distance * 165);
      const length = (3 + random() * 39) * (1.6 - distance);
      path += `M${(x - length / 2).toFixed(1)} ${y.toFixed(1)}h${length.toFixed(1)}`;
    }
    return <path key={i} d={path} strokeWidth={i * 0.65 + 1} opacity={0.5 + i * 0.12} />;
  });
}

/** A mountain lake at dusk. The reflection tracks the sun even as the water moves. */
export function Sunset({ palette = "peach", elevation = 0.4, radius = 80, children, ...props }: SunsetProps) {
  const [top, mid, horizon, light, far, near, shore, ink] = skies[palette];
  const sun = React.useRef<SVGGElement>(null);
  const shimmer = React.useRef<SVGGElement>(null);
  const birds = React.useRef<SVGGElement>(null);
  const clouds = React.useRef<SVGGElement>(null);
  const y = 360 - 255 * Math.min(1, Math.max(0, elevation));
  const { id, width: w, seed, root } = useScenery("sunset", props, (f) => {
    const x = w * 0.48 + (f.x - w * 0.48) * f.weight;
    const height = y + (Math.min(360, Math.max(60, f.y)) - y) * f.weight;
    sun.current?.setAttribute("transform", `translate(${x} ${height})`);
    shimmer.current?.setAttribute("transform", `translate(${x} 0)`);
    Array.from(shimmer.current?.children ?? []).forEach((layer, i) => {
      const phase = f.time * (1.5 + i * 0.22) + i * 5;
      layer.setAttribute("transform", `translate(${Math.sin(phase) * (4 + 2 * i)} ${Math.cos(phase) * 1.5})`);
      layer.setAttribute("opacity", String(0.64 + 0.35 * Math.sin(phase)));
    });
    birds.current?.setAttribute("transform", `translate(${w * (0.31 + 0.13 * Math.sin(f.time * 0.16))} ${148 + 16 * Math.sin(f.time * 0.41)})`);
    clouds.current?.setAttribute("transform", `translate(${35 * Math.sin(f.time * 0.09)} 0)`);
  });
  const ripples = React.useMemo(() => reflections(seed), [seed]);
  const r = Math.min(w * 0.23, radius);
  return (
    <div {...root}>
      <Landscape width={w}>
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor={top} /><stop offset=".54" stopColor={mid} /><stop offset=".9" stopColor={horizon} /><stop offset="1" stopColor={light} />
          </linearGradient>
          <linearGradient id={id + "lake"} x2="0" y2="1">
            <stop stopColor={horizon} /><stop offset=".22" stopColor={mid} /><stop offset=".76" stopColor={near} /><stop offset="1" stopColor={shore} />
          </linearGradient>
          <radialGradient id={id + "halo"}>
            <stop stopColor={light} /><stop offset=".4" stopColor={horizon} stopOpacity=".65" /><stop offset="1" stopColor={horizon} stopOpacity="0" />
          </radialGradient>
          <pattern id={id + "water"} width="162" height="42" patternUnits="userSpaceOnUse">
            <path d="M0 5h30m25 3h42m14 16h47M17 31h64m9 8h19M32 17h18" stroke={light} strokeWidth="1.5" opacity=".28" />
          </pattern>
        </defs>
        <path fill={`url(#${id})`} d={`M0 0H${w}V360H0Z`} />
        <g ref={sun} transform={`translate(${w * 0.48} ${y})`}>
          <circle r={r * 3.7} fill={`url(#${id}halo)`} />
          <circle r={r} fill={light} />
        </g>
        <g ref={clouds} fill={light} opacity=".33">
          <path d={`M${w * 0.66} 113q48 -7 73 -6q34 -14 78 -4q22 -5 112 7Z M${w * 0.58} 125l139 -4l-74 5Z`} />
          <path d="M-90 191Q8 175 55 180Q98 169 128 184L235 189Z M65 201l213 -5l-113 6Z" />
        </g>
        <path fill={far} opacity=".65" d={ridge(w, [230, 260, 212, 297, 316, 326, 298, 279, 219, 255, 235], seed, 32)} />
        <path fill={near} d={ridge(w, [218, 245, 293, 317, 338, 355, 343, 320, 265, 222, 193], seed + 2, 23)} />
        <path fill={shore} d={ridge(w, [257, 285, 306, 341, 366, 370, 365, 338, 322, 289, 266], seed + 4, 12)} />
        <rect y="360" width={w} height="240" fill={`url(#${id}lake)`} />
        <rect y="360" width={w} height="240" fill={`url(#${id}water)`} />
        <g ref={shimmer} transform={`translate(${w * 0.48} 0)`} stroke={light} strokeLinecap="round">{ripples}</g>
        <g fill={shore} transform={`translate(${w * 0.68} 419) scale(${Math.min(1, w / 500)})`}>
          <path d="M-24 0H25L16 6H-16Z M-1 -3V-67Q-4 -38 -22 -3Z M2 -54L21 -3H2Z" />
          <path opacity=".55" d="M-19 10h37l-5 3h-27ZM-13 17h19v2h-22ZM-8 23h22v1h-22Z" />
        </g>
        <g ref={birds} transform={`translate(${w * 0.31} 148)`} fill={ink}>
          {["", "translate(35 -23) scale(.65)", "translate(68 -14) scale(.44)", "translate(-23 19) scale(.5)"].map((t) => (
            <path key={t} transform={t} d="M-16 -6Q-4 -6 0 0Q4 -7 15 -8Q4 -4 0 4Q-6 -3 -16 -6" />
          ))}
        </g>
        <path fill={ink} d={ridge(w, [417, 461, 498, 525, 575, 633, 667, 614, 553, 535, 513], seed + 5, 13)} />
      </Landscape>
      {children}
    </div>
  );
}
