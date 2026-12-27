"use client";

import * as React from "react";
import { Grain } from "@/registry/components/shaders/grain";
import { type SceneryProps, useScenery } from "@/registry/lib/scenery";
import { round, seededRandom, shaderColor, type ShaderColor } from "@/registry/lib/shader";

export type MilkyWayView = "sky" | "edge" | "spiral";

export interface MilkyWayProps extends SceneryProps {
  /** Where you are: under it at night, outside it and level with it, or high above it. When this changes, you fly there. */
  view?: MilkyWayView;
  /** The core, the glowing gas, the haze of countless stars, and the young arms. */
  colors?: readonly ShaderColor[];
  /** The night behind it. */
  background?: ShaderColor;
  /** How many stars there are, 0 to 1. */
  stars?: number;
  /** How dark the dust in front of the light is, 0 to 1. */
  dust?: number;
  /** Film grain, 0 to 1. It also hides banding in the soft light. */
  grain?: number;
  /** A shooting star every now and then. */
  meteors?: boolean;
  /** Where the core sits, to leave room for a headline. */
  align?: "left" | "center" | "right";
}

/** As a camera sees it: old stars are cream, young ones blue, hydrogen glows pink, and the rest is a grey haze. */
const natural = ["#ead8b8", "#f08db4", "#9092a8", "#9fb6ea"] as const;
const sides = { left: 0.27, center: 0.5, right: 0.73 };

const TAU = Math.PI * 2;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const ease = (from: number, to: number, value: number) => { const t = clamp((value - from) / (to - from)); return t * t * (3 - 2 * t); };
const wave = (time: number, seconds: number, phase = 0) => Math.sin((time / seconds) * TAU + phase);

/*
 * One camera sees everything. It always faces the core, from `far` away (the
 * galaxy is 1 from its core to its rim) and `high` radians above its plane.
 * The Sun is 0.53 out, so from there the galaxy is a band across the sky.
 */
interface Camera { far: number; high: number; roll: number; zoom: number; outside: number; above: number }
const SUN = 0.53;
const views: Record<MilkyWayView, (width: number) => Camera> = {
  // Lie more or less along the diagonal, whatever the shape of the page. A wide one gets a flatter band.
  sky: (w) => ({ far: SUN, high: 0.03, roll: -Math.min(1.2, Math.atan(600 / w) * mix(1.12, 0.86, ease(420, 900, w))), zoom: 520, outside: 0, above: 0 }),
  edge: (w) => ({ far: 1.9, high: 0.09, roll: -0.3, zoom: 640 * Math.min(1, w / 760), outside: 1, above: 0 }),
  spiral: (w) => ({ far: 2.3, high: 0.88, roll: -0.36, zoom: 690 * Math.min(1, w / 660), outside: 1, above: 1 }),
};
/** All three lie on one road: straight out of the band until it is a thin line, then up and over it while it opens. */
const road = ["sky", "edge", "spiral"] as const;
/** How much of that road you fly in a second, and how gently you pull away and arrive. */
const PACE = 0.56, GLIDE = 2.5;
const out = (mile: number) => Math.min(1, mile), up = (mile: number) => Math.max(0, mile - 1);

/** The arms are logarithmic spirals: how far round one is at a distance from the core. */
const wind = (r: number) => Math.log(r / 0.12) / 0.277;
const arms = [{ turn: 0, from: 0.19, to: 0.95, size: 1 }, { turn: Math.PI, from: 0.19, to: 0.95, size: 1 }, { turn: 1.5, from: 0.27, to: 0.84, size: 0.7 }, { turn: 1.5 + Math.PI, from: 0.27, to: 0.84, size: 0.7 }];

interface Star { x: number; y: number; z: number; size: number; tint: number; pace: number; phase: number; near: boolean }
const tints = ["#ffffff", "#ffe6c6", "#c6d8ff", "#ffcba8"];

/** Every star has a place in the galaxy, so it is in the band from here and in an arm from outside. */
function scatter(seed: number, amount: number): Star[] {
  const random = seededRandom(seed * 977 + 5), bell = () => random() + random() + random() - 1.5;
  const star = (x: number, y: number, z: number, size: number, tint: number, near = false): Star => ({ x, y, z, size, tint, near, pace: 0.6 + random() * 2.2, phase: random() * TAU });
  const size = () => 0.42 + random() ** 7 * 1.5;
  return [
    ...Array.from({ length: Math.round(860 * amount) }, () => {
      const arm = arms[Math.floor(random() ** 1.4 * 4)]!, r = arm.from * 0.8 + (arm.to - arm.from * 0.8) * random() ** 0.8, turn = arm.turn + wind(r) + bell() * 0.4;
      return star(r * Math.cos(turn), bell() * 0.028, r * Math.sin(turn), size(), random() < 0.1 ? 3 : random() < 0.5 ? 2 : random() < 0.5 ? 0 : 1);
    }),
    ...Array.from({ length: Math.round(220 * amount) }, () => star(bell() * 0.17, bell() * 0.08, bell() * 0.17, size(), random() < 0.7 ? 1 : 0)),
    // The Sun's own neighbours are all around you, and rush past on the way out.
    ...Array.from({ length: Math.round(240 * amount) }, () => star(bell() * 0.62, bell() * 0.4, SUN + bell() * 0.62, 0.5 + random() ** 5 * 1.3, random() < 0.45 ? 0 : random() < 0.6 ? 2 : 1, true)),
  ];
}

const at = (value: number) => value.toFixed(2);
/** One star, pointing along the way it moves: `head` ahead, `side` to each side and `tail` behind. Six corners pass for round at this size. */
function outline(head: number, side: number, tail: number, x: number, y: number, ux: number, uy: number) {
  const corner = (along: number, aside: number) => `${at(x + ux * along - uy * aside)} ${at(y + uy * along + ux * aside)}`, a = head * 0.5, b = side * 0.87;
  return head < 0.6 ? `M${corner(head, 0)}L${corner(0, side)}L${corner(-tail, 0)}L${corner(0, -side)}Z` : `M${corner(head, 0)}L${corner(a, b)}L${corner(-a, b)}L${corner(-tail, 0)}L${corner(-a, -b)}L${corner(a, -b)}Z`;
}

interface Spring { value: number; velocity: number }
const rest = (value = 0): Spring => ({ value, velocity: 0 });
/** Follow a target without ever overshooting it or starting with a jolt. */
function follow(spring: Spring, target: number, rate: number, dt: number) {
  const off = spring.value - target, pull = (spring.velocity + rate * off) * dt, left = Math.exp(-rate * dt);
  spring.value = target + (off + pull) * left;
  spring.velocity = (spring.velocity - rate * pull) * left;
}

/** Soft light: it falls off like a real glow, with no edge to see. */
const falloff = [[0, 1], [0.12, 0.94], [0.25, 0.77], [0.4, 0.52], [0.55, 0.28], [0.7, 0.115], [0.85, 0.025], [1, 0]] as const;
/** [light, x, y, half width, half height, turn, strength] */
type Glow = readonly [light: string, x: number, y: number, rx: number, ry: number, turn: number, strength: number];

/** The wide, soft part of the band's light. It has no detail, so it is drawn small and without a filter. */
const hazeLight: Glow[] = [["clouds", 0, 8, 770, 290, 0, 0.56], ["core", 0, -14, 380, 260, 0, 0.62], ["arms", -490, 14, 230, 110, 3, 0.36], ["arms", 490, 4, 230, 116, -3, 0.38]];
/** The light of the band, along the x axis with the core in the middle. Its brightest star clouds lie just below the dust. */
const bandLight: Glow[] = [
  ["clouds", 0, 8, 640, 150, 0, 0.78], ["core", 10, -44, 260, 160, 0, 0.6],
  ["core", -240, 44, 350, 74, 2, 0.7], ["core", 250, 38, 340, 70, -2, 0.7], ["arms", -430, 14, 180, 92, 3, 0.4], ["arms", 430, 4, 180, 98, -3, 0.46], ["clouds", 420, 4, 190, 104, -3, 0.5],
  ["white", 6, 52, 330, 96, -2, 0.95], ["white", 16, 54, 170, 56, 0, 0.95], ["white", 30, -50, 190, 90, 0, 0.6], ["white", -150, 58, 130, 36, 8, 0.5], ["white", 170, 42, 120, 34, -6, 0.5], ["white", -330, 50, 130, 30, 4, 0.42], ["white", 480, 2, 120, 38, 0, 0.45],
  // Nurseries deep in the plane. The bright ones close to us are drawn in front of the dust.
  ...([[-196, 22, 9], [-64, 14, 8], [58, 20, 9], [262, 14, 10], [330, 22, 7], [-404, 12, 9], [452, 4, 8], [-530, 14, 7]] as const).map(([x, y, size], i): Glow => ["gas", x, y, size * 2.2, size * 1.6, i * 41, 0.85]),
];
/** Gas that glows in front of the dust, all of it close to us: nurseries along the plane, and the colored clouds around Antares above the core. */
const nebulae: Glow[] = [
  ...([[-150, 16, 17, 12, 0.95], [-122, -6, 10, 8, 0.8], [118, 10, 24, 17, 0.5], [-252, 24, 11, 8, 0.6], [372, 10, 15, 11, 0.6], [540, -6, 24, 17, 0.7], [-470, 14, 15, 10, 0.5]] as const)
    .flatMap(([x, y, rx, ry, strength], i): Glow[] => [["g-gas", x, y, rx * 1.7, ry * 1.7, i * 37, strength], ["g-white", x, y, rx * 0.6, ry * 0.6, i * 37, strength * 0.7]]),
  ["red", 198, 20, 13, 9, 0, 0.85], ["red", 224, 8, 9, 7, 0, 0.7],
  ["amber", 114, -164, 46, 42, 0, 0.7], ["g-gas", 82, -138, 70, 42, -20, 0.36], ["blue", 140, -196, 40, 44, 0, 0.7], ["blue", 166, -146, 58, 40, 10, 0.36], ["blue", 214, -232, 70, 38, -18, 0.3],
];

/** The dust between us and the core. The Great Rift splits the band in two, and feathers rise out of it on both sides. Most of it lets some light through. */
const rift: Array<[d: string, width: number, depth: number]> = [
  ["M-540 -34C-500 -42 -450 -38 -400 -44S-190 -40 -110 -22", 96, 0.5], ["M-430 -40C-300 -66 -170 -58 -60 -34", 80, 0.42], ["M-560 2C-460 -8 -360 6 -260 0S-90 6 0 4S160 -8 280 -6S440 8 560 0", 38, 0.74], ["M-120 -4C-40 8 60 8 150 -6", 24, 0.55],
  ["M-60 -62C40 -100 120 -92 200 -62", 130, 0.36], ["M-10 -44C60 -60 130 -52 210 -34", 44, 0.32], ["M200 -40C270 -66 350 -60 430 -30S510 -20 550 -22", 56, 0.4], ["M40 -80C70 -100 90 -84 124 -96S160 -120 172 -110", 22, 0.66], ["M-20 -106C10 -116 30 -100 56 -112", 14, 0.6],
  ["M170 -62C196 -96 184 -128 138 -156", 15, 0.62], ["M210 -58C246 -96 226 -148 168 -178", 12, 0.55], ["M-30 -70C-60 -120 -110 -140 -190 -160", 20, 0.4], ["M-230 -60C-290 -110 -350 -116 -430 -128", 22, 0.36],
  ["M-60 20C-90 50 -130 66 -190 84", 13, 0.4], ["M100 14C140 44 190 54 250 78", 12, 0.38], ["M330 0C370 30 420 44 480 50", 14, 0.4], ["M-420 10C-450 34 -490 42 -530 46", 16, 0.4], ["M-470 4L470 4", 190, 0.15],
];

/** Part of an arm as a path, drawn 500 to 1. `behind` moves it along the turn, to where its dust is. */
function arc({ turn, from, to }: (typeof arms)[number], start: number, end: number, behind = 0) {
  return Array.from({ length: 34 }, (_, i) => {
    const r = from * start * ((to * end) / (from * start)) ** (i / 33), a = turn + wind(r) + behind;
    return `${i ? "L" : "M"}${(500 * r * Math.cos(a)).toFixed(1)} ${(500 * r * Math.sin(a)).toFixed(1)}`;
  }).join("");
}
/** Everything in the galaxy that is made of many small parts, as paths of three sizes. */
function pieces() {
  const random = seededRandom(7), bell = () => (random() + random() + random() - 1.5) / 1.5;
  const point = (r: number, a: number) => `${Math.round(500 * r * Math.cos(a))} ${Math.round(500 * r * Math.sin(a))}`;
  /** A place on an arm, more often on one of the two great ones. */
  const place = (aside: number, spread: number) => {
    const arm = arms[Math.floor(random() ** 1.3 * 4)]!, r = arm.from * (arm.to / arm.from) ** random() ** 0.85;
    return [r, arm.turn + wind(r) + aside + bell() * spread] as const;
  };
  /** An arm is no brush stroke. It is hundreds of short strands that lie along the turn, or, with a steeper `pitch`, across it. */
  const strands = (count: number, spread: number, aside: number, pitch: number, length: number) => {
    const paths = ["", "", ""];
    for (let i = 0; i < count; i++) {
      const [r, a] = place(aside, spread * 0.8), reach = length * (0.4 + random() * 1.2), climb = pitch * (0.6 + random() * 0.8);
      const at = (along: number) => point(r * Math.exp(along * reach * climb), a + along * reach);
      paths[Math.floor(random() ** 1.6 * 3)] += `M${at(-0.5)}Q${at(0)} ${at(0.5)}`;
    }
    return paths;
  };
  /** Young stars are born together: a few in each of many places. */
  const clusters = (count: number, most: number, spread: number, aside: number, wide: number) => {
    const paths = ["", "", ""];
    for (let i = 0; i < count; i++) {
      const [r, a] = place(aside, spread), size = wide * (0.4 + random());
      for (let k = 1 + random() ** 2 * most * 2; k > 0; k--) {
        const along = bell() * size;
        paths[Math.floor(random() ** 2.6 * 3)] += `M${point(r + bell() * size * 0.5 + along * 0.27, a + along / r)}h.01`;
      }
    }
    return paths;
  };
  return { arms: strands(520, 0.24, 0, 0.27, 0.26), between: strands(260, 1.1, 0.6, 0.34, 0.34), dust: strands(400, 0.24, -0.2, 0.3, 0.26), feathers: strands(240, 0.8, -0.1, 1, 0.14), young: clusters(190, 6, 0.13, 0, 0.045), nurseries: clusters(46, 2.4, 0.07, -0.07, 0.02) };
}

const box = (x: number, y: number) => ({ x: -x, y: -y, width: x * 2, height: y * 2, filterUnits: "userSpaceOnUse", colorInterpolationFilters: "sRGB" }) as const;
const ALPHA = "0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0";

/** Gives soft light its texture: noise pushes it around, then lets more of it through in some places than in others. */
function Clouds({ id, area, frequency, octaves, push, contrast, veil = 0 }: { id: string; area: ReturnType<typeof box>; frequency: string; octaves: number; push: number; contrast: string; veil?: number }) {
  return (
    <filter id={id} {...area}>
      <feTurbulence type="fractalNoise" baseFrequency={frequency} numOctaves={octaves} seed="8" result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale={push} xChannelSelector="R" yChannelSelector="G" result="torn" />
      <feColorMatrix in="noise" values={`${ALPHA} ${contrast}`} result="gaps" />
      <feComposite in="torn" in2="gaps" operator="in" result="bright" />
      <feComponentTransfer in="torn"><feFuncA type="linear" slope={veil} /></feComponentTransfer>
      <feMerge><feMergeNode /><feMergeNode in="bright" /></feMerge>
    </filter>
  );
}
/** The stars too many to count. They crowd where the light under them is bright. */
function Specks({ id, area }: { id: string; area: ReturnType<typeof box> }) {
  return (
    <filter id={id} {...area}>
      <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="3" />
      <feColorMatrix values=".6 0 0 0 .6 0 .3 0 0 .7 0 0 .8 0 .55 0 4.4 4.4 0 -4.8" />
      <feComposite in2="SourceGraphic" operator="in" />
    </filter>
  );
}

const cq = (units: number) => `${(units / 6).toFixed(3)}cqh`;
const degrees = (radians: number) => `${((radians * 180) / Math.PI).toFixed(3)}deg`;
const LAYER = "absolute left-1/2 top-1/2 max-w-none motion-safe:will-change-transform";
/*
 * Noise is slow to draw, so the layers are laid out smaller than they look and scaled back up, more so on dense screens.
 * It also keeps them below 2048 pixels: Safari splits larger ones into tiles, and draws those again whenever they come back into sight.
 */
const FINE = "[--dense:0.7] [@media_(min-resolution:1.5dppx)_and_(max-resolution:2.49dppx)]:[--dense:0.55] [@media_(min-resolution:2.5dppx)]:[--dense:0.36] [--tall:1] [@container_(min-height:1080px)]:[--tall:0.55]";
const fine = (units: number) => `calc(${cq(units)} * var(--dense) * var(--tall))`;
const grow = (x: number, y = x) => `scale(calc(${x.toFixed(4)} / var(--dense) / var(--tall)), calc(${y.toFixed(4)} / var(--dense) / var(--tall)))`;
/** What a drawn layer keeps when it is out of sight, too little to see. Hidden for real, it would have to be drawn again. */
const KEPT = 0.004;
/** Firefox runs the filters of a solid layer again for every frame, but draws one that is a touch see-through only once. From 0.99 it counts as solid. */
const SOLID = 0.98;
/** What has no detail is drawn at this share of its size. */
const COARSE = 0.34;
/** A tilt too small to see. Firefox draws a flat layer again at every new size, but keeps the drawing of one in space. */
const TILT = "perspective(9000px) rotateX(.01deg)";

/** Something you set off, or that comes by itself: a shooting star, or a star that blows up. */
interface Burst { x: number; y: number; angle: number; reach: number; age: number; life: number; kind: "meteor" | "nova" }

/*
 * The Milky Way, from where you stand to where nobody has been. Its light, gas
 * and dust are SVG noise filters that are drawn once and then only moved, and
 * its stars have real places in one galaxy: change `view` and you fly out of
 * the band in the sky until you see it whole.
 *   <MilkyWay interactive view="sky" className="grid min-h-dvh place-items-center">
 *     <h1 className="text-display-large text-white">Hello</h1>
 *   </MilkyWay>
 */
export function MilkyWay({
  view = "sky", colors, background = "#05070e", stars = 0.7, dust = 0.8, grain = 0.15, meteors = true, align = "center", children, onPointerDown, ...props
}: MilkyWayProps) {
  const refs = {
    sky: React.useRef<SVGSVGElement>(null), band: React.useRef<SVGSVGElement>(null), dust: React.useRef<SVGSVGElement>(null), gas: React.useRef<SVGSVGElement>(null),
    disk: React.useRef<SVGSVGElement>(null), bloom: React.useRef<SVGSVGElement>(null), haze: React.useRef<SVGSVGElement>(null), core: React.useRef<SVGGElement>(null), stars: React.useRef<SVGGElement>(null), flares: React.useRef<SVGGElement>(null), events: React.useRef<SVGGElement>(null),
  };
  const goal = sides[align];
  const [state] = React.useState(() => ({
    time: 0, turn: 0, held: 0, side: rest(goal), mile: road.indexOf(view), out: rest(out(road.indexOf(view))), up: rest(up(road.indexOf(view))), lean: [rest(), rest()] as const, shutter: 0,
    // It opens a little closer and turned, and glides back to its place.
    opening: rest(props.playing === false || props.speed === 0 || props.motion === "none" ? 0 : 1),
    events: [] as Burst[], next: 5, random: seededRandom((props.seed ?? 1) * 31 + 2), last: null as Camera | null, gone: null as { haze: string; band: string; dust: string; gas: string } | null, heading: view, wait: 0,
  }));

  const { width, id, seed, reducedMotion, root } = useScenery("milky-way", {
    ...props,
    onPointerDown(event) {
      onPointerDown?.(event);
      if (!props.interactive || props.playing === false || reducedMotion) return;
      const at = event.currentTarget.getBoundingClientRect();
      if (at.width && at.height) launch(((event.clientX - at.left) / at.width) * width, ((event.clientY - at.top) / at.height) * 600);
    },
  }, ({ time, x, y, weight, delta }) => {
    const passed = time - state.time;
    state.time = time;
    state.turn += passed * 0.022 * camera().outside;
    if (meteors && (state.next -= passed) < 0) {
      state.next = 6 + state.random() * 9;
      if (camera().outside < 0.1) launch(width * (0.1 + state.random() * 0.8), 30 + state.random() * 260);
    }
    // Leave once the layers for the new view are drawn. Two frames later they are on the screen.
    if (state.heading !== view && --state.wait < 0) state.heading = view;
    settle(delta, [((x - width / 2) / 600) * weight, ((y - 300) / 600) * weight]);
    draw();
    return moving();
  // 72 divides evenly into fast screens and leaves the common 60 alone. Behind a pointer it draws as often as the screen does.
  }, 72, (pointing) => (pointing ? 0 : 72));

  /** From the ground it falls across the sky. From outside, a star blows up. */
  function launch(x: number, y: number) {
    if (state.events.length > 3) state.events.shift();
    const outside = camera().outside > 0.5, left = state.random() < 0.5;
    state.events.push({ x, y, angle: left ? 2.45 + state.random() * 0.4 : 0.3 + state.random() * 0.4, reach: 300 + state.random() * 240, age: 0, life: outside ? 2.6 : 2.2, kind: outside ? "nova" : "meteor" });
  }

  function camera(): Camera {
    const sum: Camera = { far: 0, high: 0, roll: 0, zoom: 0, outside: 0, above: 0 }, shares = [1 - state.out.value, state.out.value - state.up.value, state.up.value];
    road.forEach((name, i) => {
      const weight = shares[i]!, at = views[name](width);
      // Distance is felt in steps of twice as far, so blend its logarithm.
      sum.far += Math.log(at.far) * weight;
      for (const key of ["high", "roll", "zoom", "outside", "above"] as const) sum[key] += at[key] * weight;
    });
    sum.far = Math.exp(sum.far);
    const t = state.time, [across, down] = state.lean;
    sum.roll += 0.035 * wave(t, 71) + across.value * 0.03 + state.opening.value * 0.08;
    // It leans into the flight and takes in a little more while it is fast, and both ease off by themselves.
    sum.roll += 0.1 * state.out.velocity - 0.16 * state.up.velocity;
    sum.zoom *= (1 + state.opening.value * 0.1) * (1 - 0.1 * Math.abs(state.up.velocity));
    sum.high += sum.above * (0.05 * wave(t, 47) + down.value * 0.24);
    return sum;
  }
  function settle(dt: number, [x, y]: readonly [number, number]) {
    // The mile runs at an even pace and you follow it, so you never jolt, cut a corner or stop half way, even if you turn round.
    const left = road.indexOf(state.heading) - state.mile;
    state.mile += Math.sign(left) * Math.min(Math.abs(left), PACE * dt);
    follow(state.out, out(state.mile), GLIDE, dt);
    follow(state.up, up(state.mile), GLIDE, dt);
    follow(state.side, goal, 2.2, dt);
    follow(state.opening, 0, 1.1, dt);
    follow(state.lean[0], x, 3.2, dt);
    follow(state.lean[1], y, 3.2, dt);
    state.shutter = dt;
    state.events.forEach((event) => { event.age += dt; });
    state.events = state.events.filter(({ age, life }) => age < life);
  }
  const moving = () => state.heading !== view || state.events.length > 0 || state.opening.value > 0.0005 || Math.abs(state.out.value - out(road.indexOf(view))) + Math.abs(state.up.value - up(road.indexOf(view))) > 0.0005 || Math.abs(state.side.value - goal) > 0.0005 || state.lean.some(({ velocity }) => Math.abs(velocity) > 0.001);

  const cloud = React.useMemo(() => scatter(seed, stars), [seed, stars]);
  /** The brightest neighbours in sight of the Sun get rays. */
  const beacons = React.useMemo(() => cloud.filter(({ near, x, y, z }) => near && SUN - z > 0.12 && Math.abs(x) < (SUN - z) * 1.1 && Math.abs(y) < (SUN - z) * 0.6).sort((a, b) => b.size - a.size).slice(0, 7), [cloud]);

  /** Everything that changes from one frame to the next. */
  function picture() {
    const now = camera(), before = state.last ?? now, t = state.time, turnOf = (at: Camera) => state.turn - 1.15 * (1 - at.above), lean = [state.lean[0].value, state.lean[1].value] as const;
    // You step aside as you look around, so what is near moves more than what is far.
    const step = (at: Camera) => [(lean[0] * 0.075 + 0.012 * wave(t, 43)) * at.far, (lean[1] * 0.075 + 0.009 * wave(t, 31, 1)) * at.far] as const;
    const x = width * state.side.value, spread = Math.max(1, Math.hypot(width, 600) / 1240), per = now.zoom / now.far, [sx, sy] = step(now);
    const across = (state.side.value - 0.5) * 100, shift = (depth: number) => `${TILT} translate(${across.toFixed(3)}cqw, 0) translate(${cq(-sx * per * depth)}, ${cq(-sy * per * depth)})`;

    const project = (at: Camera) => {
      const [ox, oy] = step(at), rise = Math.sin(at.high), flat = Math.cos(at.high), cr = Math.cos(at.roll), sr = Math.sin(at.roll), ct = Math.cos(turnOf(at)), st = Math.sin(turnOf(at));
      return (star: Star): readonly [number, number, number] => {
        const px = star.near ? star.x : star.x * ct - star.z * st, pz = star.near ? star.z : star.x * st + star.z * ct;
        const depth = at.far - star.y * rise - pz * flat, scale = at.zoom / depth, u = (px - ox) * scale, v = (pz * rise - star.y * flat - oy) * scale;
        return [x + u * cr - v * sr, 300 + u * sr + v * cr, depth];
      };
    };
    const place = project(now), was = project(before), paths = tints.map(() => ""), blur = state.shutter > 0 ? Math.min(1.6, 0.022 / state.shutter) : 0, small = mix(1, Math.min(1, 0.4 + per / 480), now.outside);
    for (const star of cloud) {
      const [px, py, depth] = place(star);
      if (depth < 0.025 || px < -30 || px > width + 30 || py < -30 || py > 630) continue;
      const near = Math.min(1.9, 0.7 / Math.sqrt(depth)) * (star.near ? 1 - 0.75 * now.outside : 1 - 0.3 * now.outside + 0.85 * now.above), r = Math.min(1.25, star.size * near) * small * (1 + 0.28 * Math.sin(t * star.pace + star.phase));
      if (r < 0.16) continue;
      // In flight a star is a streak, as long as the way it went while the shutter was open.
      const [bx, by, bz] = was(star), dx = bz > 0.025 ? (px - bx) * blur : 0, dy = bz > 0.025 ? (py - by) * blur : 0, length = Math.hypot(dx, dy);
      const [ux, uy] = length > 0.01 ? [dx / length, dy / length] : [1, 0], tail = r + Math.min(90, length), thin = r / (1 + Math.min(1, length / 40));
      paths[star.tint] += outline(r, thin, tail, px, py, ux, uy);
    }
    const flares = beacons.map((star) => {
      const [px, py, depth] = place(star), size = star.size * Math.min(2.2, 0.6 / Math.sqrt(Math.max(0.05, depth))) * 15 * (1 + 0.12 * Math.sin(t * star.pace * 1.7 + star.phase));
      return { transform: `translate(${px.toFixed(2)} ${py.toFixed(2)}) scale(${size.toFixed(2)})`, opacity: (depth < 0.05 ? 0 : (1 - ease(0.1, 0.7, now.outside)) * ease(0.05, 0.16, depth) * 0.85).toFixed(3) };
    });

    // From the rim, the band and the disk are the same thin line with a bulge. That is where one takes over from the other, and nobody sees it.
    const inside = 1 - ease(0.05, 0.36, now.above), outside = ease(0.03, 0.15, now.above), veil = 1 - ease(0.05, 0.4, now.above), flare = ease(0, 0.4, now.above) * (1 - ease(0.4, 1, now.above));
    const size = spread * (1 + state.opening.value * 0.1) * (0.58 * (now.zoom / 640) / spread) ** now.outside, slope = Math.sin(now.high) * per;
    // It draws in as it opens, to stay within the rim. On the way out you pass the dust at an angle, so it slides along in front of the light.
    const narrow = 1 + 0.18 * now.outside - 0.36 * ease(0, 0.3, now.above), pass = 4 * now.outside * (1 - now.outside) * (1 - now.above);
    // A layer that is out of sight waits without moving, since moving it could mean drawing it again: the band where it was last seen, the disk where it is going.
    const pose = (roll: number, high: number, from: number) => (depth: number, drift: number, down = 0) => `${shift(depth)} rotate(${degrees(roll)}) translate(${cq(drift)}, ${cq(down)}) ${grow(from * narrow, from * high)}`;
    const tall = mix(1, 0.5, now.outside) - 0.14 * ease(0, 0.2, now.above) + 1.5 * ease(0.1, 0.7, now.above), band = pose(now.roll, tall, size), drift = 5 * wave(t, 53);
    if (veil || !state.gone) {
      const at = veil ? band : pose(views.sky(width).roll, 1, spread);
      // Rising, you look down on the near side of the dust, so it slides across the core.
      state.gone = { haze: at(1, drift), band: at(1, drift), dust: at(1.32, drift + 9 * wave(t, 61, 1) - 46 * pass, veil ? 0.62 * slope * ease(0, 0.3, now.above) : 0), gas: at(1.5, drift + 6 * wave(t, 61, 1) - 74 * pass) };
    }
    // It is all but gone when it is this flat and near, and browsers struggle to draw it so.
    const over = outside ? { ...now, far: Math.max(1.7, now.far), high: Math.max(0.15, now.high) } : views.spiral(width), wide = over.zoom / over.far, aside = outside && wide;
    if (outside) state.held = turnOf(now);
    const wane = mix(1, 0.8, now.above);
    return {
      now, paths, flares,
      core: `scale(${((mix(1, 0.72, now.outside) * (1 + flare * 0.5) * (1 + 0.03 * wave(t, 9))) / wane).toFixed(2)} ${((mix(1, 1.2, now.outside) * (1 + flare * 0.9) * (1 + 0.05 * wave(t, 9))) / wane).toFixed(2)})`,
      layers: {
        // Larger than the page, so that no edge shows when it moves.
        sky: { transform: `${TILT} translate(${cq(-lean[0] * 9)}, ${cq(-lean[1] * 9)}) scale(${(1 - 0.03 * now.outside).toFixed(4)})`, opacity: 0.85 },
        haze: { transform: state.gone.haze, opacity: inside * SOLID },
        band: { transform: state.gone.band, opacity: inside * SOLID },
        dust: { transform: state.gone.dust, opacity: veil * Math.min(dust * 1.2, SOLID) },
        gas: { transform: state.gone.gas, opacity: inside * (1 - ease(0, 0.6, now.outside)) * (0.9 + 0.08 * wave(t, 13)) },
        disk: { transform: `translate(${across.toFixed(3)}cqw, 0) perspective(${cq(over.zoom)}) translate(${cq(-sx * aside)}, ${cq(-sy * aside)}) rotate(${degrees(over.roll)}) rotateX(${degrees(Math.PI / 2 - over.high)}) rotate(${degrees(-state.held)}) ${grow(wide / 500)}`, opacity: outside * SOLID },
        bloom: { transform: `${shift(1)} rotate(${degrees(now.roll)}) ${grow(size * wane)}`, opacity: SOLID },
      },
    };
  }

  function draw() {
    const { now, paths, flares, layers, core } = picture();
    state.last = now;
    refs.core.current?.setAttribute("transform", core);
    for (const name of Object.keys(layers) as Array<keyof typeof layers>) {
      const style = refs[name].current?.style, { transform, opacity } = layers[name];
      if (!style) continue;
      style.transform = transform;
      style.opacity = Math.max(KEPT, opacity).toFixed(3);
    }
    paths.forEach((d, i) => refs.stars.current?.children[i]?.setAttribute("d", d));
    flares.forEach(({ transform, opacity }, i) => {
      refs.flares.current?.children[i]?.setAttribute("transform", transform);
      refs.flares.current?.children[i]?.setAttribute("opacity", opacity);
    });
    // These wander so slowly that a dozen steps a second look the same, and the layer is drawn again for each.
    glints(Math.floor(state.time * 12) / 12).forEach((d, i) => refs.bloom.current?.children[i + 1]?.setAttribute("transform", d));
    [0, 1, 2, 3].forEach((i) => {
      const slot = refs.events.current?.children[i] as SVGGElement | undefined, event = state.events[i];
      if (!slot) return;
      const [meteor, nova] = Array.from(slot.children);
      slot.setAttribute("opacity", event ? "1" : "0");
      if (!event) return;
      const t = event.age / event.life, fall = event.kind === "meteor";
      meteor!.setAttribute("opacity", fall ? "1" : "0");
      nova!.setAttribute("opacity", fall ? "0" : "1");
      if (fall) {
        // It burns up in the first half. The train of glowing air it leaves behind takes longer to fade.
        const u = Math.min(1, t / 0.5), gone = 1 - (1 - u) ** 2.2, head = gone * event.reach, length = event.reach * 0.62 * ease(0, 0.35, u) * (1 - 0.5 * ease(0.5, 1, u));
        const [tail, halo, core, train] = Array.from(meteor!.children), light = (ease(0, 0.08, u) * (1 - ease(0.55, 1, u))).toFixed(3);
        meteor!.setAttribute("transform", `translate(${(event.x + Math.cos(event.angle) * head).toFixed(1)} ${(event.y + Math.sin(event.angle) * head).toFixed(1)}) rotate(${((event.angle * 180) / Math.PI).toFixed(2)})`);
        tail!.setAttribute("transform", `scale(${Math.max(0.1, length).toFixed(1)} ${(1.5 * (1 - 0.5 * u)).toFixed(2)})`);
        for (const part of [tail!, halo!, core!]) part.setAttribute("opacity", light);
        train!.setAttribute("transform", `scale(${Math.max(0.1, head).toFixed(1)} ${(0.7 + 1.5 * t).toFixed(2)})`);
        train!.setAttribute("opacity", (0.42 * ease(0.1, 0.4, t) * (1 - ease(0.4, 1, t))).toFixed(3));
      } else {
        nova!.setAttribute("transform", `translate(${event.x.toFixed(1)} ${event.y.toFixed(1)}) rotate(${((now.roll * 180) / Math.PI).toFixed(1)})`);
        const [flash, ring] = Array.from(nova!.children), peak = ease(0, 0.06, t) * (1 - t) ** 2.4, wide = 1 - (1 - t) ** 3;
        flash!.setAttribute("transform", `scale(${(8 + 105 * peak).toFixed(2)})`);
        flash!.setAttribute("opacity", Math.min(1, peak * 1.6).toFixed(3));
        ring!.setAttribute("transform", `scale(${(8 + 88 * wide).toFixed(1)} ${((8 + 88 * wide) * mix(0.3, Math.sin(now.high), now.above)).toFixed(1)})`);
        ring!.setAttribute("opacity", (ease(0, 0.1, t) * (1 - t) ** 1.4).toFixed(3));
      }
    });
  }
  /** Colored light behind the band: the glow of the air itself. */
  const lamps = [[0.12, 90, 0.5, 330], [0.9, 560, 0.52, 330], [0.72, 40, 0.42, 270], [0.22, 590, 0.44, 250]] as const;

  /** Colored light that wanders through the clouds. It only brightens what already glows. */
  const glints = (t: number) => ([
    [-330 + 210 * wave(t, 34), 30 * wave(t, 21, 1), 330, 190], [300 + 230 * wave(t, 41, 2), 34 * wave(t, 26), 340, 200], [60 + 420 * wave(t, 58, 4), 50 * wave(t, 23, 3), 230, 170],
  ] as const).map(([x, y, rx, ry]) => `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${rx} ${ry})`);

  // The first picture stays in the markup, and frames are written straight to it.
  const [first] = React.useState(() => ({ ...picture(), glints: glints(0) }));
  const still = reducedMotion || props.motion === "none" || props.playing === false || props.speed === 0;
  React.useLayoutEffect(() => {
    if (!still) return;
    state.mile = road.indexOf(view);
    Object.assign(state.out, rest(out(state.mile)));
    Object.assign(state.up, rest(up(state.mile)));
    Object.assign(state.side, rest(goal));
    Object.assign(state.opening, rest());
    Object.assign(state, { last: null, gone: null, heading: view });
  // A pause keeps you where you are. Only a new setting moves you.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, goal, reducedMotion]);
  React.useLayoutEffect(draw);

  // What a view never shows is not drawn until you first go there.
  const [visited, setVisited] = React.useState<readonly MilkyWayView[]>([view]);
  if (!visited.includes(view)) setVisited([...visited, view]);
  const hasBand = visited.some((name) => name !== "spiral"), hasDisk = visited.includes("spiral");
  React.useLayoutEffect(() => { state.wait = 3; }, [state, hasBand, hasDisk]);

  const [core, gas = core, clouds = gas, far = clouds] = colors?.length ? colors : natural;
  const url = (name: string) => `url(#${id}-${name})`;
  const specks = React.useMemo(() => {
    const random = seededRandom(seed * 613 + 11), paths = ["", "", ""];
    for (let i = Math.round(width * 1.1 * stars); i > 0; i--) paths[Math.floor(random() * 3)] += `M${(random() * width).toFixed(1)} ${(random() * 600).toFixed(1)}h.01`;
    return paths;
  }, [seed, width, stars]);

  const glow = (name: string, color: ShaderColor, strength = 1) => (
    <radialGradient key={name} id={`${id}-${name}`}>
      {falloff.map(([at, light]) => <stop key={at} offset={at} stopColor={shaderColor(color)} stopOpacity={round(light * strength, 3)} />)}
    </radialGradient>
  );
  const styleOf = (name: keyof typeof first.layers): React.CSSProperties => ({ transform: first.layers[name].transform, opacity: round(Math.max(KEPT, first.layers[name].opacity), 3) });
  /** A layer of `w` by `h` around the core, or `y` below it. What has no detail is drawn small. */
  const layer = (name: keyof typeof first.layers, w: number, h: number, blend?: "multiply" | "screen" | "color-dodge", y = 0): React.SVGProps<SVGSVGElement> => ({
    ref: refs[name], "aria-hidden": true, viewBox: `${-w / 2} ${y - h / 2} ${w} ${h}`, className: LAYER,
    style: { width: fine(w), height: fine(h), marginLeft: fine(-w / 2), marginTop: fine(y - h / 2), transformOrigin: `50% ${round(50 - (y / h) * 100, 3)}%`, mixBlendMode: blend, ...styleOf(name) },
  });
  const [diskArt] = React.useState(() => ({ ...pieces(), wide: arms.map((arm) => arc(arm, 1, 1)), lanes: arms.map((arm) => arc(arm, 0.75, 0.92, -0.2)) }));
  const ellipses = (glows: readonly Glow[]) => glows.map(([light, x, y, rx, ry, turn, strength], i) => <ellipse key={i} rx={rx} ry={ry} fill={url(light)} fillOpacity={round(strength, 3)} transform={`translate(${x} ${y}) rotate(${turn})`} />);
  /** Paths of three sizes, each with its own width and strength. */
  const sizes = (paths: readonly string[], widths: readonly number[], strengths: readonly number[]) => paths.map((d, i) => <path key={i} d={d} strokeWidth={widths[i]} strokeOpacity={strengths[i]} />);

  return (
    <div {...root}>
      <div aria-hidden className="pointer-events-none absolute inset-0 isolate -z-10 overflow-hidden" style={{ background: shaderColor(background), containerType: "size" }}>
        <div className={FINE}>
          <svg ref={refs.sky} aria-hidden viewBox={`0 0 ${width} 600`} preserveAspectRatio="none" className="absolute motion-safe:will-change-transform" strokeLinecap="round" style={{ inset: "-3%", width: "106%", height: "106%", ...styleOf("sky") }}>
            <defs>
            {glow("lamp0", clouds!, 0.15)}{glow("lamp1", "#2c7a66", 0.09)}{glow("lamp2", gas!, 0.06)}{glow("lamp3", far!, 0.13)}
            <filter id={`${id}-faint`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
              {/* Most are barely there and a few are bright, as real stars are, and they thin out in places. */}
              <feTurbulence type="fractalNoise" baseFrequency=".84" numOctaves="1" seed="17" />
              <feColorMatrix values=".9 0 0 0 .42 0 .4 0 0 .64 0 0 .9 0 .5 0 4.6 3.6 0 -5.35" result="stars" />
              <feTurbulence type="fractalNoise" baseFrequency=".013" numOctaves="3" seed="6" result="patches" />
              {/* Noise this fine would line up with the pixels in rows. */}
              <feDisplacementMap in="stars" in2="patches" scale="34" xChannelSelector="R" yChannelSelector="G" result="strewn" />
              <feColorMatrix in="patches" values={`${ALPHA} 3.4 0 -.95`} />
              <feComposite in="strewn" operator="in" />
            </filter>
          </defs>
          {lamps.map(([across, y, rx, ry], i) => <ellipse key={i} cx={round(across * width, 1)} cy={y} rx={round(rx * width, 1)} ry={ry} fill={url(`lamp${i}`)} />)}
          {stars > 0 && <rect width={width} height="600" filter={url("faint")} opacity={round(0.9 * Math.min(1, 0.3 + stars), 3)} />}
          {specks.map((d, i) => <path key={i} d={d} stroke={tints[i]} strokeWidth={[0.7, 1, 1.4][i]} opacity={[0.5, 0.65, 0.8][i]} />)}
          </svg>

          {hasBand && (
            <>
              <svg {...layer("haze", 1500, 580)} style={{ ...layer("haze", 1500, 580).style, "--dense": COARSE } as React.CSSProperties}>
                <defs>{glow("core", core!)}{glow("clouds", clouds!)}{glow("arms", far!)}{glow("gas", gas!)}{glow("white", "#fff8ec")}</defs>
                {ellipses(hazeLight)}
              </svg>
              {/* Firefox draws a moving layer once if it is not much larger than the page, and for every frame if it is. So those with noise are cut to fit. */}
              <svg {...layer("band", 1240, 420)}>
                <defs>
                  <Clouds id={`${id}-clouds-torn`} area={box(620, 210)} frequency=".006 .0085" octaves={6} push={80} contrast="1.5 0 .22" />
                  <Specks id={`${id}-specks`} area={box(620, 210)} />
                </defs>
                <g filter={url("clouds-torn")}>{ellipses(bandLight)}</g>
                <g filter={url("specks")} fill={url("white")}><ellipse rx="640" ry="208" opacity=".5" /><ellipse rx="630" ry="130" opacity=".6" /><ellipse rx="300" ry="160" opacity=".7" /></g>
              </svg>
              <svg {...layer("dust", 1240, 440, "multiply", -45)}>
                <defs>
                  <filter id={`${id}-dust`} {...box(620, 220)} y="-265">
                    <feGaussianBlur stdDeviation="20" result="soft" />
                    <feTurbulence type="fractalNoise" baseFrequency=".0078 .011" numOctaves="8" seed="21" result="noise" />
                    <feDisplacementMap in="soft" in2="noise" scale="130" xChannelSelector="R" yChannelSelector="G" result="torn" />
                    <feColorMatrix in="noise" values={`${ALPHA} 4.4 0 -1.7`} result="patches" />
                    {/* The other kind of noise is zero along thin creases. Those become the dark veins. */}
                    <feTurbulence type="turbulence" baseFrequency=".017 .024" numOctaves="7" seed="4" />
                    <feDisplacementMap in2="noise" scale="66" xChannelSelector="G" yChannelSelector="B" />
                    <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -5.2 0 0 0 1.42" result="veins" />
                    <feComposite in="torn" in2="patches" operator="arithmetic" k1=".95" k2=".13" result="thin" />
                    <feComposite in="torn" in2="veins" operator="arithmetic" k1=".82" />
                    <feComposite in2="thin" operator="arithmetic" k2="1" k3="1" />
                    {/* Dust takes the blue out of the light behind it first, then the green. Where it is thick, nothing gets through. */}
                    <feColorMatrix values="0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 1" />
                    <feComponentTransfer>
                      <feFuncR type="table" tableValues="1 .93 .81 .65 .46 .3 .2" /><feFuncG type="table" tableValues="1 .87 .67 .46 .3 .21 .16" /><feFuncB type="table" tableValues="1 .78 .48 .28 .19 .16 .15" />
                    </feComponentTransfer>
                  </filter>
                </defs>
                {/* Chrome runs a filter again for every frame if it is alone in its layer, or if shapes inside it have an `opacity` of their own. So they fade by their color, and a dot that nobody sees keeps it company. */}
                <path d="M0 0h1" stroke="#fff" strokeOpacity=".02" />
                <g filter={url("dust")} fill="none" stroke="#000" strokeLinecap="round">{rift.map(([d, stroke, depth]) => <path key={d} d={d} strokeWidth={stroke} strokeOpacity={depth} />)}</g>
              </svg>
              <svg {...layer("gas", 1200, 600, "screen")}>
                <defs>
                  {glow("g-gas", gas!)}{glow("red", "#e0553c")}{glow("amber", "#c98a4a")}{glow("blue", "#5b8bd6")}{glow("g-white", "#ffe9ee")}
                  <filter id={`${id}-wisps`} {...box(600, 300)}>
                    <feTurbulence type="fractalNoise" baseFrequency=".028" numOctaves="5" seed="5" result="noise" />
                    <feDisplacementMap in="SourceGraphic" in2="noise" scale="40" xChannelSelector="R" yChannelSelector="G" result="torn" />
                    <feColorMatrix in="noise" values={`${ALPHA} 3 0 -.6`} />
                    <feComposite in="torn" operator="in" />
                  </filter>
                </defs>
                <path d="M0 0h1" stroke="#000" strokeOpacity=".02" />
                {/* These lie far apart, so a sheet of black, which adds no light, holds them together. */}
                <g filter={url("wisps")}><rect x="-600" y="-300" width="1200" height="600" fillOpacity=".004" />{ellipses(nebulae)}</g>
              </svg>
            </>
          )}

          {hasDisk && (
            <svg {...layer("disk", 1020, 1020)} strokeLinecap="round">
              <defs>
                {glow("d-core", core!)}{glow("d-white", "#fff3d6")}
                {([
                  // Old stars fill the whole disk and thin out evenly. Young ones light up the arms.
                  ["old", [[0, core!, 1], [0.1, core!, 0.84], [0.2, core!, 0.56], [0.34, clouds!, 0.46], [0.55, clouds!, 0.25], [0.78, far!, 0.09], [1, far!, 0]]],
                  ["young", [[0.12, core!, 0.8], [0.34, "#d6d3dc", 0.9], [0.62, far!, 0.92], [0.84, far!, 0.6], [1, far!, 0]]],
                  ["dirt", [[0.08, "#7a5230", 0], [0.18, "#6b4527", 0.72], [0.4, "#4a3023", 0.72], [0.7, "#241c20", 0.7], [0.95, "#0b0d16", 0]]],
                ] as const).map(([name, stops]) => (
                  <radialGradient key={name} id={`${id}-${name}`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="490">
                    {stops.map(([at, color, light]) => <stop key={at} offset={at} stopColor={shaderColor(color)} stopOpacity={light} />)}
                  </radialGradient>
                ))}
                <filter id={`${id}-soft`}><feGaussianBlur stdDeviation="15" /></filter>
                <filter id={`${id}-softer`}><feGaussianBlur stdDeviation="2.6" /></filter>
                <filter id={`${id}-halo`}><feGaussianBlur stdDeviation="1.6" /></filter>
                <Clouds id={`${id}-disk-torn`} area={box(510, 510)} frequency=".021" octaves={7} push={34} contrast="4.4 0 -1.5" veil={0.55} />
                <Specks id={`${id}-disk-specks`} area={box(510, 510)} />
                <filter id={`${id}-lanes`} {...box(510, 510)}>
                  <feGaussianBlur stdDeviation="1.1" result="soft" />
                  <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="6" seed="12" result="noise" />
                  <feDisplacementMap in="soft" in2="noise" scale="24" xChannelSelector="R" yChannelSelector="G" result="torn" />
                  <feColorMatrix in="noise" values={`${ALPHA} 4 0 -1.35`} result="gaps" />
                  <feComposite in="torn" in2="gaps" operator="arithmetic" k1="1.1" k2=".18" />
                </filter>
              </defs>
              <circle r="500" fill={url("old")} />
              <g filter={url("disk-torn")} fill="none" stroke={url("young")}>
                <g filter={url("soft")} opacity=".5">{diskArt.wide.map((d, i) => <path key={i} d={d} strokeWidth={60 * arms[i]!.size} />)}</g>
                <g filter={url("softer")}>{sizes(diskArt.between, [3, 7, 13], [0.3, 0.2, 0.12])}{sizes(diskArt.arms, [2, 5, 11], [0.62, 0.4, 0.2])}</g>
              </g>
              <g filter={url("lanes")} fill="none" stroke={url("dirt")} opacity={round(Math.min(1, dust * 1.2))}>
                <g opacity=".3">{diskArt.lanes.map((d, i) => <path key={i} d={d} strokeWidth={18 * arms[i]!.size} />)}</g>
                {sizes(diskArt.dust, [1.4, 3, 6], [0.62, 0.42, 0.28])}{sizes(diskArt.feathers, [0.9, 1.7, 2.8], [0.55, 0.4, 0.3])}
              </g>
              <g filter={url("disk-specks")} fill={url("d-white")}><circle r="530" opacity=".7" /><circle r="330" opacity=".6" /></g>
              <g filter={url("halo")}>
                <g stroke={shaderColor(gas!)}>{sizes(diskArt.nurseries, [4, 7, 11], [0.5, 0.45, 0.4])}</g>
                <g stroke={shaderColor(far!)}>{sizes(diskArt.young, [0, 5, 8], [0, 0.34, 0.42])}</g>
              </g>
              <g stroke="#ffd3e0">{sizes(diskArt.nurseries, [1, 1.6, 2.6], [0.85, 0.85, 0.85])}</g>
              <g stroke="#e2ebff">{sizes(diskArt.young, [0.9, 1.5, 2.3], [0.62, 0.8, 0.95])}</g>
              {/* A bar of old stars runs through the core. */}
              <g transform="rotate(28)">
                <ellipse rx="230" ry="170" fill={url("d-core")} opacity=".5" /><ellipse rx="168" ry="54" fill={url("d-core")} opacity=".85" /><ellipse rx="96" ry="46" fill={url("d-white")} opacity=".9" />
              </g>
              <circle r="26" fill={url("d-white")} />
            </svg>
          )}

          <svg {...layer("bloom", 1500, 560, "color-dodge")} style={{ ...layer("bloom", 1500, 560, "color-dodge").style, "--dense": COARSE } as React.CSSProperties}>
            {/* It only brightens what already glows. Color dodge turns a full channel into pure light, so all of these stay well below it. */}
            <defs>
              {([["glint0", far!, 34], ["glint1", core!, 26], ["glint2", clouds!, 34], ["b-core", core!, 25], ["b-white", "#fff3dc", 28]] as const).map(([name, color, share]) => glow(name, `color-mix(in srgb, ${shaderColor(color)} ${share}%, #000)`))}
            </defs>
            {first.glints.map((transform, i) => <circle key={i} r="1" fill={url(`glint${i}`)} transform={transform} />)}
            <g ref={refs.core} transform={first.core}><ellipse rx="430" ry="180" fill={url("b-core")} /><ellipse rx="180" ry="80" fill={url("b-white")} /></g>
          </svg>

          <svg aria-hidden viewBox={`0 0 ${width} 600`} preserveAspectRatio="none" className="absolute inset-0 size-full motion-safe:will-change-transform">
            <defs>
              <radialGradient id={`${id}-flare`}><stop stopColor="#fff" /><stop offset=".14" stopColor="#fff" stopOpacity=".9" /><stop offset=".38" stopColor="#cfe0ff" stopOpacity=".26" /><stop offset="1" stopColor="#a9c6ff" stopOpacity="0" /></radialGradient>
              <radialGradient id={`${id}-shell`}>
                <stop stopColor={shaderColor(gas!)} stopOpacity="0" /><stop offset=".4" stopColor={shaderColor(gas!)} stopOpacity=".04" /><stop offset=".64" stopColor={shaderColor(gas!)} stopOpacity=".2" /><stop offset=".8" stopColor="#fff0d2" stopOpacity=".42" /><stop offset=".9" stopColor={shaderColor(core!)} stopOpacity=".16" /><stop offset="1" stopColor={shaderColor(core!)} stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`${id}-head`}><stop stopColor="#d8fff0" stopOpacity=".3" /><stop offset=".4" stopColor="#9fe6cf" stopOpacity=".08" /><stop offset="1" stopColor="#9fe6cf" stopOpacity="0" /></radialGradient>
            <linearGradient id={`${id}-trail`} gradientUnits="userSpaceOnUse" x1="-1" x2="0"><stop stopColor="#8fb6ff" stopOpacity="0" /><stop offset=".6" stopColor="#bcd4ff" stopOpacity=".35" /><stop offset="1" stopColor="#fff" /></linearGradient>
            </defs>
            <g ref={refs.stars}>{first.paths.map((d, i) => <path key={i} d={d} fill={tints[i]} opacity=".92" />)}</g>
            <g ref={refs.flares} fill={url("flare")}>
              {first.flares.map(({ transform, opacity }, i) => (
                <g key={i} transform={transform} opacity={opacity}><circle r=".6" opacity=".42" /><circle r=".19" /><ellipse rx=".8" ry=".022" opacity=".6" /><ellipse rx=".022" ry=".8" opacity=".6" /></g>
              ))}
            </g>
            <g ref={refs.events} fill={url("flare")}>
              {[0, 1, 2, 3].map((i) => (
                <g key={i} opacity="0">
                  <g><path d="M-1 0L-.02 -1Q.012 0 -.02 1Z" fill={url("trail")} /><circle r="42" fill={url("head")} /><circle r="6.5" /><path d="M-1 0Q-.4 -1 0 0Q-.4 1 -1 0Z" fill="#9fdcc8" /></g>
                  <g><g><circle r="1" opacity=".7" /><circle r=".3" /><ellipse rx="1.8" ry=".03" /><ellipse rx=".03" ry="1.4" /></g><circle r="1" fill={url("shell")} /></g>
                </g>
              ))}
            </g>
          </svg>
        </div>
        {/* Half size, so it stays fine on dense screens. */}
        {grain > 0 && <Grain opacity={grain} size={0.5} />}
      </div>
      {children}
    </div>
  );
}
