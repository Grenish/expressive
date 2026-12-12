"use client";

import * as React from "react";
import { Grain } from "@/registry/components/shaders/grain";
import { useScenery, type SceneryProps } from "@/registry/lib/scenery";
import { svgDataUri } from "@/registry/lib/shader";

const palettes = {
  opal: ["#06051b", "#1c1249", "#542bcd", "#599bff", "#64faff", "#fcf6ff", "#f1a3ff", "#ff768a", "#70245f", "#14102f"],
  pearl: ["#fffaf6", "#ece6fc", "#b7b0f4", "#89caff", "#d7faff", "#ffffff", "#ffdee5", "#ffaf93", "#cb91b8", "#faecf5"],
  tide: ["#01151e", "#05313b", "#036779", "#06becb", "#82ffdc", "#effff0", "#a2f8ac", "#b5de58", "#146950", "#042638"],
  ember: ["#190910", "#511029", "#b91d3e", "#ff5320", "#ffa448", "#fffee5", "#ffd992", "#ff5464", "#8c2857", "#270c28"],
};

export interface SilkProps extends Omit<SceneryProps, "seed"> {
  palette?: keyof typeof palettes;
  /** Keep an area quiet for foreground content. */
  focus?: "left" | "center" | "right";
  /** Opacity of the folds above the base color, 0–1. */
  intensity?: number;
  /** Fine surface noise, 0–1. */
  grain?: number;
}

type Curve = [number, number, number, number, number, number, number, number];
type Profile = Array<[offset: number, color: number]>;

const cool: Profile = [[0, 0], [0.41, 1], [0.63, 2], [0.79, 3], [0.91, 4], [0.96, 5], [0.98, 6], [1, 7]];
const warm: Profile = [[0, 0], [0.14, 1], [0.42, 2], [0.6, 2], [0.79, 6], [0.91, 7], [0.97, 5], [1, 6]];
const reverse: Profile = [[0, 6], [0.02, 5], [0.1, 2], [0.28, 1], [0.44, 0], [0.6, 1], [0.8, 2], [1, 0]];

// Each pair of cubic guides describes one piece of cloth. Where the guides
// converge, the highlight narrows. Where they cross, the cloth turns over.
const folds: Array<[Curve, Curve, Profile]> = [
  [[-150, -390, 430, 0, 420, -330, 950, -430], [-150, 35, 360, 595, 420, -150, 950, -150], cool],
  [[-150, -240, 470, 270, 300, -350, 1220, -320], [-150, 114, 263, 270, 230, -260, 1020, -260], warm],
  [[-170, 855, 620, 1000, 810, 440, 1390, 480], [-170, 600, 785, 1040, 650, 25, 1390, -8], warm],
  [[-150, 1090, 430, 420, 960, 1140, 1450, 515], [-150, 788, 590, 292, 658, 1092, 1450, -265], cool],
  [[-250, 644, 307, 584, 638, 1116, 1440, -116], [-200, 990, 430, 1000, 690, 1300, 1350, 480], reverse],
];

function shade(colors: string[], profile: Profile, t: number) {
  const next = profile.findIndex(([offset]) => offset > t);
  const [start, from] = profile[next - 1]!;
  const [end, to] = profile[next]!;
  const ratio = (t - start) / (end - start);
  return "#" + [1, 3, 5].map((channel) => {
    const a = parseInt(colors[from]!.slice(channel, channel + 2), 16);
    const b = parseInt(colors[to]!.slice(channel, channel + 2), 16);
    return Math.round(a + (b - a) * ratio).toString(16).padStart(2, "0");
  }).join("");
}

// Bake the curved color ramps once per palette. Moving a layer only changes
// its transform, with no path generation or filter animation on each frame.
function strips([a, b, profile]: (typeof folds)[number], colors: string[]) {
  const steps = 88;
  return Array.from({ length: steps }, (_, i) => {
    const curve = (at: number) => a.map((v, j) => Math.round(v + ((b[j]! - v) * at) / steps));
    const [x, y, u, v, s, t, r, h] = curve(i);
    const [X, Y, U, V, S, T, R, H] = curve(i + 1);
    const color = shade(colors, profile, i / steps);
    // A little overlap prevents seams between antialiased strips.
    return `<path fill="${color}" stroke="${color}" d="M${x} ${y}C${u} ${v} ${s} ${t} ${r} ${h}L${R} ${H}C${S} ${T} ${U} ${V} ${X} ${Y}Z"/>`;
  }).join("");
}

// The two overlapping rear folds share a surface, leaving the front fold
// free to move across them. Crop transparent space in the 1200 × 720 scene,
// leaving 60 units on either side for horizontal travel and blur.
const surfaces = [
  { top: -72, width: 750, height: 330, folds: [0] },
  { top: -72, width: 456, height: 228, folds: [1] },
  { top: 0, width: 1320, height: 792, folds: [2, 3] },
  { top: 132, width: 1320, height: 660, folds: [4] },
];

function sheet({ top, width, height, folds: indices }: (typeof surfaces)[number], colors: string[]) {
  const image = svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 ${top} ${width} ${height}" preserveAspectRatio="none" stroke-width="2">
    <filter id="soft"><feGaussianBlur stdDeviation="1.65" color-interpolation-filters="sRGB"/></filter>
    <g filter="url(#soft)">${indices.map((index) => strips(folds[index]!, colors)).join("")}</g></svg>`);
  return {
    // Use the frontmost fold's motion and compensate for the cropped bounds.
    motion: indices[indices.length - 1]!,
    scaleX: 1440 / width,
    scaleY: 864 / height,
    style: {
      backgroundImage: `url("${image}")`, backgroundSize: "100% 100%",
      left: "-5%", top: `${100 * top / 720}%`, width: `${100 * width / 1200}%`, height: `${100 * height / 720}%`,
      // Tilt around the scene center, even when it falls outside this crop.
      transformOrigin: `${100 * 660 / width}% 50%`,
    },
  };
}

// Large composited layers compete with scrolling for bandwidth. Only limit
// how often they update. Phase still follows elapsed time at every size.
function silkFrameRate(pixels: number) {
  return pixels > 6_000_000 ? 15 : pixels > 3_200_000 ? 20 : 30;
}

export function Silk({ palette = "opal", focus = "center", intensity = 1, grain = 0.16, children, ...props }: SilkProps) {
  const colors = palettes[palette];
  const visible = intensity > 0;
  const layers = React.useMemo(() => visible ? surfaces.map((surface) => sheet(surface, colors)) : [], [colors, visible]);
  const cloth = React.useRef<HTMLDivElement>(null);
  const { width, root } = useScenery("silk", visible ? props : { ...props, playing: false }, ({ time, x, y, weight }) => {
    const dx = (x / width - 0.5) * weight * (focus === "right" ? -1 : 1);
    const dy = (y / 600 - 0.5) * weight;
    layers.forEach(({ motion: i, scaleX, scaleY }, index) => {
      const layer = cloth.current?.children[index] as HTMLElement | undefined;
      if (!layer) return;
      const phase = time * (0.21 + i * 0.031) + i * 2.1;
      const depth = (i % 2 ? -1 : 1) * (1 + i / 5);
      const lift = (1.45 * Math.sin(phase) + dy * 2.8) * depth;
      // Bound the edge displacement in viewBox units even on ultra-wide banners.
      const tilt = (Math.cos(phase * 0.83) + dx * 2) * depth * (17 / width);
      const shiftX = dx * depth * 4 * scaleX;
      const shiftY = lift * scaleY;
      layer.style.transform = `translate3d(${shiftX}%,${shiftY}%,0) matrix(1,${tilt},0,1,0,0)`;
    });
  }, silkFrameRate);
  const [base, shadow, , blue, ice, , pink, rose, plum] = colors;
  const center = focus === "center";
  return (
    <div {...root}>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10" style={{ backgroundColor: base }}>
        <div className="absolute inset-0" style={{ opacity: intensity, transform: focus === "right" ? "scaleX(-1)" : undefined }}>
          <div
            ref={cloth}
            className="absolute inset-0"
            style={{ background: `radial-gradient(ellipse at 55% 44%, ${shadow}, transparent 75%)` }}
          >
            {layers.map(({ style }, i) => (
              <div key={i} className="absolute motion-safe:will-change-transform" style={style} />
            ))}
          </div>
          <div className="absolute inset-0" style={{
            background: [
              `radial-gradient(ellipse ${center ? "57% 45% at 50% 50%" : "55% 61% at 25% 50%"}, ${base} 8%, ${base}db 41%, transparent)`,
              `radial-gradient(ellipse 55% 65% at 100% 88%, ${base}e6, transparent 93%)`,
              `radial-gradient(ellipse 34% 39% at 97% 5%, ${blue}bb, ${ice}66 48%, transparent)`,
              `radial-gradient(ellipse 32% 33% at 0% 22%, ${pink}88, ${rose}52 38%, ${plum}00)`,
            ].join(","),
          }} />
        </div>
        {grain > 0 && <Grain opacity={grain * 0.32} blend="normal" />}
      </div>
      {children}
    </div>
  );
}
