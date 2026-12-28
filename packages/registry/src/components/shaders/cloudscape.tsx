"use client";

import * as React from "react";
import { Grain } from "@/registry/components/shaders/grain";
import { useScenery, type SceneryProps } from "@/registry/lib/scenery";
import { round, seededRandom } from "@/registry/lib/shader";

// Sky, distant haze, deep shadow, lavender, blush, peach and the sunlit rim.
const skies = {
  twilight: ["#665b95", "#8c79ac", "#9d88bd", "#bda0c8", "#e6c0cd", "#f9d3c8", "#fdecd4"],
  dawn: ["#779bcc", "#cbabd0", "#a594c4", "#c9aed2", "#f4bdc3", "#ffd9b4", "#fff6dc"],
  moonlight: ["#242248", "#423e79", "#4b4a8a", "#767cc8", "#aeabe9", "#c6d5fb", "#f8f4ff"],
} as const;

export interface CloudscapeProps extends SceneryProps {
  palette?: keyof typeof skies;
  /** Brightness of the stars above the clouds, from 0 to 1. */
  stars?: number;
  /** Strength of the paper grain, from 0 to 1. */
  grain?: number;
}

type Point = readonly [number, number];

/** A rounded bump from one point to the next, bulging to the left of the way there. */
function bump([ax, ay]: Point, [bx, by]: Point, fullness: number) {
  const radius = round(Math.hypot(bx - ax, by - ay) * 0.5 * fullness, 1);
  return `A${radius} ${radius} 0 0 1 ${round(bx, 1)} ${round(by, 1)}`;
}

// A cauliflower head, about 100 wide and tall: a dome of a few billows, each
// edged with smaller bumps, and some of those with smaller ones again.
function crest(random: () => number) {
  const widths = Array.from({ length: 4 + Math.floor(random() * 3) }, () => 0.45 + random());
  const total = widths.reduce((sum, width) => sum + width, 0);
  let turned = 0;
  let from: Point = [-45, 58];
  let d = `M${from[0]} ${from[1]}`;
  for (let i = 0; i < widths.length; i++) {
    turned += widths[i]! / total;
    const angle = Math.PI * (1 - turned);
    const reach = i === widths.length - 1 ? 45 : 37 + random() * 11;
    const to: Point = [Math.cos(angle) * reach, 58 - Math.sin(angle) * reach];
    const dx = to[0] - from[0], dy = to[1] - from[1];
    const swell = 0.22 + random() * 0.2;
    const cuts = Array.from({ length: 2 + Math.floor(random() * 3) }, () => 0.3 + random());
    const length = cuts.reduce((sum, cut) => sum + cut, 0);
    let t = 0;
    let at = from;
    for (let j = 0; j < cuts.length; j++) {
      t = j === cuts.length - 1 ? 1 : t + cuts[j]! / length;
      const out = swell * Math.max(0, 4 * t * (1 - t)) ** 0.6;
      const next: Point = [from[0] + t * dx + dy * out, from[1] + t * dy - dx * out];
      if (random() < 0.45) {
        const split = 0.3 + random() * 0.4;
        const lift = 0.12 + random() * 0.14;
        const sx = next[0] - at[0], sy = next[1] - at[1];
        const mid: Point = [at[0] + sx * split + sy * lift, at[1] + sy * split - sx * lift];
        d += bump(at, mid, 1.04 + random() * 0.12) + bump(mid, next, 1.04 + random() * 0.12);
      } else {
        d += bump(at, next, 1.05 + random() * 0.2);
      }
      at = next;
    }
    from = to;
  }
  return d + "C47 80 28 98 0 100C-28 98-47 80-45 58Z";
}

// Horizontal center, top, breadth, height and light level. The tallest
// clouds catch sunlight long after the banks in front have fallen into shade.
type Bank = readonly [x: number, y: number, width: number, height: number, light: 0 | 1 | 2 | 3 | 4][];
const far: Bank = [
  [-17, 453, 84, 103, 2], [44, 473, 104, 91, 0], [75, 498, 113, 115, 1], [116, 470, 75, 110, 2],
  [613, 527, 102, 90, 0], [661, 557, 96, 88, 0], [802, 573, 116, 89, 0], [860, 573, 96, 94, 1],
  [1159, 579, 116, 94, 0], [1219, 570, 126, 105, 1],
];
const towers: Bank = [
  [286, 275, 104, 125, 4], [231, 297, 70, 86, 4], [346, 317, 90, 126, 4],
  [321, 324, 145, 168, 4], [262, 302, 116, 125, 4], [201, 346, 67, 90, 3],
  [426, 355, 99, 101, 4], [480, 390, 76, 87, 4], [466, 418, 104, 139, 4],
  [274, 330, 157, 158, 4], [311, 377, 152, 194, 4], [239, 348, 108, 116, 3],
  [157, 393, 70, 109, 3], [201, 388, 129, 114, 2], [433, 398, 93, 166, 4],
  [389, 401, 97, 150, 3], [271, 409, 86, 131, 4], [334, 421, 80, 139, 4],
  [487, 481, 104, 98, 3], [551, 476, 116, 127, 3], [513, 516, 133, 144, 2],
  [385, 465, 147, 145, 4], [947, 513, 84, 110, 3], [985, 497, 116, 116, 3],
  [1041, 526, 76, 114, 3], [913, 539, 77, 114, 3], [997, 535, 146, 160, 3],
];
const middle: Bank = [
  [-19, 492, 146, 160, 2], [82, 511, 135, 156, 2], [131, 484, 93, 144, 3],
  [189, 454, 116, 147, 3], [243, 423, 163, 166, 3], [175, 493, 165, 170, 2],
  [273, 444, 140, 134, 3], [370, 491, 153, 168, 3], [472, 527, 112, 135, 3],
  [333, 504, 133, 155, 1], [410, 573, 140, 142, 3], [507, 563, 115, 145, 3],
  [605, 561, 158, 146, 3], [569, 569, 86, 95, 2], [704, 578, 110, 123, 2],
  [748, 545, 83, 99, 3], [804, 600, 133, 139, 3], [874, 565, 80, 117, 2],
  [969, 553, 145, 121, 2], [1021, 587, 138, 154, 3], [1100, 584, 121, 123, 3],
  [1170, 600, 121, 140, 3], [1241, 650, 120, 110, 2],
];
const near: Bank = [
  [-12, 525, 120, 133, 3], [92, 549, 103, 144, 3], [162, 576, 89, 140, 3],
  [15, 554, 119, 128, 3], [96, 582, 113, 142, 1], [259, 590, 99, 151, 3],
  [205, 608, 180, 153, 1], [75, 631, 118, 131, 1], [403, 584, 114, 135, 1],
  [506, 621, 137, 115, 2], [402, 606, 132, 148, 0], [341, 641, 105, 124, 0],
  [533, 660, 119, 115, 1], [628, 660, 158, 140, 1], [727, 635, 132, 152, 2],
  [696, 654, 114, 139, 1], [854, 632, 105, 114, 3], [947, 664, 100, 87, 2],
  [1014, 608, 110, 153, 3], [1117, 635, 146, 106, 3], [1055, 637, 123, 140, 1],
  [1157, 660, 107, 105, 2], [1240, 613, 120, 146, 2],
  [295, 640, 79, 76, 1], [231, 678, 97, 90, 1], [925, 665, 94, 71, 2], [991, 688, 112, 95, 1],
  [1, 640, 126, 114, 1], [138, 650, 90, 115, 1], [476, 675, 79, 68, 1], [1240, 667, 109, 85, 0],
];

// Where the smaller heads sit on a cloud: offset from its middle, size and lean.
// The first few lie in shadow, low and to the left. The others catch the sun.
const shaded = [[-20, 63, 0.45, -30], [2, 78, 0.56, 6], [23, 72, 0.38, 28]] as const;
const sunlit = [[16, 36, 0.42, 24], [-5, 32, 0.4, -8], [24, 53, 0.3, 46], [-21, 46, 0.33, -34], [5, 49, 0.44, 8], [-13, 63, 0.3, -18], [21, 66, 0.28, 30]] as const;

function clouds(id: string, seed: number) {
  const random = seededRandom(seed);
  const shapes = Array.from({ length: 8 }, (_, i) => <path key={i} id={id + "crest" + i} d={crest(random)} />);
  // Each head comes in shade, half light and full sun. The painted billows are
  // reused with the outline, so a whole bank takes one use per cloud.
  const puffs = Array.from({ length: 18 }, (_, i) => {
    const tone = Math.floor(i / 6);
    const shape = () => `#${id}crest${Math.floor(random() * shapes.length)}`;
    const head = ([x, y, size, lean]: readonly [number, number, number, number], j: number, fill: string) => (
      <use
        key={j} href={shape()} fill={fill}
        transform={`translate(${round(x + random() * 10 - 5, 1)} ${round(y + random() * 8 - 4, 1)}) rotate(${Math.round(lean + random() * 20 - 10)}) scale(${round(size * (0.85 + random() * 0.32), 2)}) translate(0 -54)`}
      />
    );
    return (
      <g key={i} id={id + "puff" + i}>
        <use href={`#${id}crest${i % shapes.length}`} stroke={`url(#${id}line)`} strokeWidth={tone ? 0.6 : 0.9} />
        {shaded.map((place, j) => head(place, j, `url(#${id}shade)`))}
        {sunlit.map((place, j) => head(place, j, `url(#${id}${tone === 0 ? "rim" : tone === 2 && j < 4 ? "gleam" : "pearl"})`))}
      </g>
    );
  });
  const layers = [far, towers, middle, near].map((bank) => bank.map(([x, y, w, h, light], i) => {
    const tone = light === 4 ? 2 : light >= 2 ? 1 : 0;
    const puff = tone * 6 + Math.floor(random() * 6);
    return <use key={i} href={`#${id}puff${puff}`} transform={`translate(${x} ${y}) scale(${w / 100} ${h / 100})`} fill={`url(#${id}light${light})`} />;
  }));
  return { shapes, puffs, layers };
}

function starsAbove(id: string, seed: number) {
  const random = seededRandom(seed + 29);
  return Array.from({ length: 3 }, (_, i) => {
    let d = "";
    for (let j = 0; j < 90; j++) {
      const x = Math.round(random() * 1200);
      const hill = 150 * Math.exp(-(((x - 320) / 260) ** 2));
      const y = Math.round(530 - hill + (x - 600) * 0.08 - random() ** 3 * 128 + random() * 66);
      d += `M${x} ${y}h.15`;
    }
    return (
      <g key={i}>
        <path d={d} fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={round(0.7 + i * 0.5, 2)} opacity=".9" />
        <use href={`#${id}star`} transform={["translate(28 411) scale(.9)", "translate(42 455) scale(1.1)", "translate(1152 498) scale(1.2)"][i]} />
        {Array.from({ length: 7 }, (_, j) => (
          <use key={j} href={`#${id}star`} transform={`translate(${Math.round(random() * 1200)} ${Math.round(395 + random() * 195)}) scale(${round(0.4 + random() * 0.7, 2)})`} />
        ))}
      </g>
    );
  });
}

/*
 * The clouds never change shape, so each bank is a drawing of its own that the
 * browser slides around without painting it again. Blending big layers is what
 * costs time then, so a drawing only covers the strip its clouds fill, with
 * room on both sides to move.
 */
const tops = [446, 268, 417, 519];
const FLOOR = 716;
const SIDE = { left: -60, width: 1320 };

function strip(top: number, opacity?: number) {
  const height = FLOOR - top;
  return {
    viewBox: `${SIDE.left} ${top} ${SIDE.width} ${height}`,
    style: { left: `${SIDE.left / 12}%`, top: `${(top / 7.06).toFixed(3)}%`, width: `${SIDE.width / 12}%`, height: `${(height / 7.06).toFixed(3)}%`, opacity },
  };
}

/*
 * Firefox moves a flat layer by whole pixels. At this pace each bank would sit
 * still and then jump, at a different moment from the others. A turn too small
 * to see makes it draw every position in between. It would then turn a bank
 * tile by tile, at a quarter of the speed, unless the bank is a little see-through:
 * that has it flattened first. From 0.99 up it counts as solid.
 */
const TURN = "rotate(.02deg)";
const FLATTEN = 0.98;

/** Glides after a goal without a jolt or an overshoot, however suddenly the goal moves. */
function follow(spring: { value: number; velocity: number }, goal: number, dt: number) {
  const rate = 2.2;
  const off = spring.value - goal;
  const pull = (spring.velocity + rate * off) * dt;
  const left = Math.exp(-rate * dt);
  spring.value = goal + (off + pull) * left;
  spring.velocity = (spring.velocity - rate * pull) * left;
  return spring.value;
}

/** A bank of towering clouds at twilight, lit from the upper right. */
export function Cloudscape({ palette = "twilight", stars = 0.9, grain = 0.07, children, ...props }: CloudscapeProps) {
  const banks = React.useRef<HTMLDivElement>(null);
  const sparks = React.useRef<HTMLDivElement>(null);
  /** How far you have looked sideways and up or down, from -1 to 1, and how fast that is changing. */
  const look = React.useRef([{ value: 0, velocity: 0 }, { value: 0, velocity: 0 }]);
  const { width, id, seed, root } = useScenery("cloudscape", props, ({ time, weight, x, y, delta }) => {
    const [side, rise] = [x / width, y / 600].map((at, i) => {
      const goal = weight * (Math.max(0, Math.min(1, at)) * 2 - 1);
      return follow(look.current[i]!, goal, delta);
    });
    // One slow breeze carries every bank the same way, and nearer banks go further.
    const dx = Math.sin(time * 0.08) * 7 - side! * 6;
    const dy = -rise! * 1.2;
    Array.from(banks.current?.children ?? []).forEach((bank, i) => {
      const near = (i + 1) * 100;
      (bank as SVGSVGElement).style.transform = `translate3d(${((dx * near) / SIDE.width).toFixed(4)}%, ${((dy * near) / (FLOOR - tops[i]!)).toFixed(4)}%, 0) ${TURN}`;
    });
    Array.from(sparks.current?.children ?? []).forEach((group, i) => {
      (group as SVGSVGElement).style.opacity = (0.68 + 0.3 * Math.sin(time * (1 + i * 0.25) + 2 * i)).toFixed(3);
    });
    return look.current.some(({ velocity }) => Math.abs(velocity) > 0.001);
  }, 60);
  const [sky, haze, shadow, lavender, blush, peach, sun] = skies[palette];
  const lights = [
    [lavender, shadow, shadow, shadow], [blush, lavender, lavender, shadow],
    [peach, blush, lavender, lavender], [sun, peach, blush, lavender], [sun, sun, peach, blush],
  ];
  const { shapes, puffs, layers } = React.useMemo(() => clouds(id, seed), [id, seed]);
  const starscape = React.useMemo(() => starsAbove(id, seed), [id, seed]);
  // Narrow frames keep the big tower and crop the sides, and very narrow or very
  // wide ones keep the clouds from filling the whole height.
  const zoom = round(Math.max(1, Math.min(2.1, 840 / width)));
  const height = round(Math.min(1, 0.62 + width / 2200));
  const place = `translate(250 706) scale(${zoom} ${height}) translate(-250 -706)`;

  return (
    <div {...root}>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" style={{ backgroundColor: sky }}>
        <svg aria-hidden viewBox="0 0 1200 706" preserveAspectRatio="none" className="absolute inset-0 size-full">
          <defs>
            {shapes}
            {puffs}
            {lights.map(([top, rim, warm, cool], i) => (
              <linearGradient key={i} id={id + "light" + i} x1=".72" y1=".02" x2=".34" y2=".84">
                <stop stopColor={top} /><stop offset=".18" stopColor={rim} />
                <stop offset=".46" stopColor={warm} /><stop offset=".78" stopColor={cool} stopOpacity=".86" />
                <stop offset="1" stopColor={cool} stopOpacity="0" />
              </linearGradient>
            ))}
            <linearGradient id={id + "line"} x1=".05" y1=".15" x2=".4" y2=".65">
              <stop stopColor={shadow} stopOpacity=".34" /><stop offset="1" stopColor={shadow} stopOpacity="0" />
            </linearGradient>
            {/* The edge of a billow facing the sun, one turned half away, and one in full shade. */}
            <linearGradient id={id + "gleam"} x1=".68" y1="0" x2=".42" y2=".66">
              <stop stopColor={sun} stopOpacity=".86" /><stop offset=".3" stopColor={peach} stopOpacity=".66" /><stop offset="1" stopColor={blush} stopOpacity="0" />
            </linearGradient>
            <linearGradient id={id + "pearl"} x1=".68" y1="0" x2=".4" y2=".7">
              <stop stopColor={peach} stopOpacity=".92" /><stop offset=".34" stopColor={blush} stopOpacity=".56" /><stop offset="1" stopColor={lavender} stopOpacity="0" />
            </linearGradient>
            <linearGradient id={id + "rim"} x1=".66" y1="0" x2=".4" y2=".68">
              <stop stopColor={blush} stopOpacity=".55" /><stop offset=".4" stopColor={lavender} stopOpacity=".28" /><stop offset="1" stopColor={lavender} stopOpacity="0" />
            </linearGradient>
            <linearGradient id={id + "shade"} x1=".4" y1="0" x2=".34" y2=".82">
              <stop stopColor={shadow} stopOpacity=".5" /><stop offset=".45" stopColor={shadow} stopOpacity=".18" />
              <stop offset="1" stopColor={haze} stopOpacity="0" />
            </linearGradient>
            <linearGradient id={id + "base"} x2="0" y2="1">
              <stop stopColor={haze} /><stop offset="1" stopColor={shadow} />
            </linearGradient>
            <radialGradient id={id + "spark"}>
              <stop stopColor={peach} stopOpacity=".34" /><stop offset="1" stopColor={peach} stopOpacity="0" />
            </radialGradient>
            <g id={id + "star"} fill="currentColor">
              <circle r="6" fill={`url(#${id}spark)`} /><circle r=".85" />
              <path d="M0-5Q.5-.6 4 0Q.5.45 0 5Q-.5.5-4 0Q-.5-.55 0-5Z" />
            </g>
          </defs>
        </svg>
        {stars > 0 && (
          <div ref={sparks} className="absolute inset-0" style={{ color: sun, opacity: Math.min(1, stars) }}>
            {starscape.map((group, i) => (
              <svg
                key={i} aria-hidden {...strip(230)} preserveAspectRatio="none"
                className="absolute max-w-none motion-safe:will-change-[opacity]"
              >
                <g transform={place}>{group}</g>
              </svg>
            ))}
          </div>
        )}
        <div ref={banks} className="absolute inset-0">
          {layers.map((layer, i) => (
            <svg
              key={i} aria-hidden {...strip(tops[i]!, FLATTEN)} preserveAspectRatio="none"
              className="absolute max-w-none motion-safe:will-change-transform"
            >
              <g transform={place}>
                {i === 0 && <path fill={`url(#${id}base)`} d="M-100 556L70 545L142 474L284 385L525 575L751 624L997 594L1300 646V800H-100Z" />}
                {layer}
              </g>
            </svg>
          ))}
        </div>
        {grain > 0 && <Grain blend="soft-light" opacity={Math.min(1, grain)} />}
      </div>
      {children}
    </div>
  );
}
