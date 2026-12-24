"use client";

import * as React from "react";
import { Landscape, useScenery, type SceneryProps } from "@/registry/lib/scenery";
import { round, seededRandom, shaderColor, type ShaderColor } from "@/registry/lib/shader";

export interface MeadowProps extends SceneryProps {
  /** Petal colors, including theme color roles. */
  flowers?: ShaderColor[];
  /** Strength of the breeze, 0 to 1. */
  wind?: number;
}

function field(width: number, seed: number) {
  const random = seededRandom(seed);
  return Array.from({ length: 82 }, (_, i) => {
    const depth = i / 82;
    const x = round(random() * width, 1);
    const size = (0.14 + depth ** 2 * 1.5) * Math.min(1, 0.62 + width / 1900) * (0.6 + random() * 0.65);
    const y = 395 + depth * 244 + Math.sin(x * 0.008) * 14;
    return { x, y: round(y, 1), size: round(size), lean: round((random() - 0.5) * 43, 1), color: Math.floor(random() * 10) };
  });
}

function grass(width: number, seed: number) {
  const random = seededRandom(seed);
  return Array.from({ length: 520 }, () => {
    const x = random() * width;
    const y = 420 + random() * 199;
    const length = (y - 405) * random() * 0.3;
    return `M${x.toFixed(1)} ${y.toFixed(1)}q-2 -8 ${(length * 0.3).toFixed(1)} ${-length.toFixed(1)}l0 ${length.toFixed(1)}Z`;
  }).join("");
}

export function Meadow({ wind = 0.6, flowers = ["#fffde6", "#ff653a", "#ffbb23", "#fffde6", "#ff93ac"], children, ...props }: MeadowProps) {
  const stems = React.useRef<SVGGElement>(null);
  const sails = React.useRef<SVGGElement>(null);
  const clouds = React.useRef<SVGGElement>(null);
  const { id, width: w, seed, root } = useScenery("meadow", props, (f) => {
    sails.current?.setAttribute("transform", `rotate(${f.time * 24 * wind + 20})`);
    clouds.current?.setAttribute("transform", `translate(${Math.sin(f.time * 0.1) * 60 * wind * scale} 0)`);
    plants.forEach(({ x, y, size, lean }, i) => {
      const phase = x * 0.014 - f.time * 1.85;
      const breeze = (Math.sin(phase) * 10 + Math.sin(phase * 2.4 + y) * 4) * wind;
      const distance = (x - f.x) / 80;
      const gust = f.weight * 84 * distance * Math.exp(-(distance ** 2) - ((y - size * 70 - f.y) / 185) ** 2);
      stems.current?.children[i]?.setAttribute("transform", `translate(${x} ${y}) rotate(${lean + breeze + gust}) scale(${size})`);
    });
  });
  const plants = React.useMemo(() => field(w, seed), [w, seed]);
  const scale = Math.min(1, w / 650);
  const blades = React.useMemo(() => grass(w, seed + 25), [w, seed]);
  return (
    <div {...root}>
      <Landscape width={w}>
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor="#3986ee" /><stop offset=".3" stopColor="#82dafa" /><stop offset=".6" stopColor="#fffdce" />
          </linearGradient>
          <linearGradient id={id + "hill"} x2="0" y2="1">
            <stop stopColor="#c3ef52" /><stop offset=".4" stopColor="#77bb3b" /><stop offset="1" stopColor="#116550" />
          </linearGradient>
          <path id={id + "cloud"} d="M-158 0Q-135 -12 -93 -13Q-90 -36 -54 -36C-51 -109 55 -100 57 -46Q94 -53 106 -17Q145 -17 156 -2Q21 8 -158 0Z" />
          <g id={id + "flower"}>
            <path d="M0 0Q-5 -25 0 -69" fill="none" stroke="#306d39" strokeWidth="2.7" />
            <path d="M-2 -18q-22 -7 -19 -22q18 4 19 22M-2 -29q3 -20 20 -24q0 15 -20 24" fill="#37823b" />
            <g transform="translate(0 -68)" fill="currentColor">
              {Array.from({ length: 7 }, (_, i) => <ellipse key={i} cy="-10" rx="6.5" ry="11" transform={`rotate(${i * 360 / 7})`} />)}
              <circle r="6.5" fill="#ef8a17" /><circle cy="-1" r="5" fill="#ffd845" />
            </g>
          </g>
        </defs>
        <rect width={w} height="600" fill={`url(#${id})`} />
        <g ref={clouds} fill="#fffef4">
          <use href={`#${id}cloud`} transform={`translate(${w * 0.13} 211) scale(${1.3 * scale})`} />
          <use href={`#${id}cloud`} transform={`translate(${w * 0.36} 244) scale(${.55 * scale})`} />
          <use href={`#${id}cloud`} transform={`translate(${w * 0.79} 148) scale(${.83 * scale})`} />
          <use href={`#${id}cloud`} transform={`translate(${w * 0.95} 260) scale(${1.4 * scale})`} />
        </g>
        <g transform={`scale(${w / 1000} 1)`}>
          <path fill="#79c5a2" d="M0 323Q164 233 432 330T1000 302V600H0Z" />
          <path fill="#4aab67" d="M0 375Q230 421 470 327T1000 356V600H0Z" />
          <path fill="#97d846" d="M0 318Q235 280 556 404T1000 344V600H0Z" />
        </g>
        <g transform={`translate(${w * 0.35} 329) scale(${Math.min(1, w / 400)})`}>
          <path fill="#fff6d5" d="M-22 6L-14 -65H14L23 6Z" />
          <path fill="#e9b484" d="M8 -65H14L23 6H12Z" />
          <path fill="#d55231" d="M-21 -60L0 -87L21 -60Z" />
          <path fill="#63394b" d="M-5 6V-8a5 5 0 0 1 10 0V6Z M-3 -33h6v8h-6Z" />
          <g transform="translate(0 -64)">
            <g ref={sails} transform="rotate(20)">
              {[0, 90, 180, 270].map((angle) => <path key={angle} transform={`rotate(${angle})`} d="M0 0V-61H11L5 -18H0" fill="#fffef2" stroke="#87564b" strokeWidth="2" />)}
            </g>
            <circle r="5" fill="#623443" />
          </g>
        </g>
        <path transform={`scale(${w / 1000} 1)`} d="M0 327Q242 309 487 350T1000 331V600H0Z" fill={`url(#${id}hill)`} />
        <path d={blades} fill="#e1fa75" opacity=".45" />
        <g ref={stems}>
          {plants.map(({ x, y, size, lean, color }, i) => (
            <use key={i} href={`#${id}flower`} color={shaderColor(flowers[color % flowers.length] ?? "#fff")}
              transform={`translate(${x} ${y}) rotate(${lean}) scale(${size})`} />
          ))}
        </g>
      </Landscape>
      {children}
    </div>
  );
}
