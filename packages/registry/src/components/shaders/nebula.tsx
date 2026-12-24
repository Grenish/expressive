"use client";

import * as React from "react";
import { Grain } from "@/registry/components/shaders/grain";
import { type SceneryProps, useScenery } from "@/registry/lib/scenery";
import { seededRandom, shaderColor, type ShaderColor } from "@/registry/lib/shader";

export type NebulaShape = "halo" | "horizon" | "dunes" | "river";

export interface NebulaProps extends SceneryProps {
  /** What the light forms: a ring, the edge of a planet, hills in the mist, or a stream to the horizon. When this changes, one flows into the other. */
  shape?: NebulaShape;
  /** The light itself, the haze around it, and a second glow. Every shape has its own to begin with. */
  colors?: readonly ShaderColor[];
  /** The sky behind it. */
  background?: ShaderColor;
  /** How far white light splits into its colors, 0 to 1. */
  split?: number;
  /** How many stars there are, 0 to 1. */
  stars?: number;
  /** Film grain, 0 to 1. It also hides banding in the soft light. */
  grain?: number;
  /** Where the shape sits, to leave room for a headline. */
  align?: "left" | "center" | "right";
}

const palettes: Record<NebulaShape, { colors: readonly [string, string, string]; background: string }> = {
  halo: { colors: ["#ffffff", "#2f74e8", "#ff7a70"], background: "#101118" },
  horizon: { colors: ["#efe6ff", "#7f6cff", "#5a3fc4"], background: "#151518" },
  dunes: { colors: ["#a6f0ad", "#8ba3f2", "#2f8a47"], background: "#1b2723" },
  river: { colors: ["#ffe58c", "#8785ea", "#6f9a78"], background: "#262621" },
};

/*
 * Light is drawn three times: once in red, once in green and once in blue. The
 * three are added up, so they make white where they meet and break into a
 * rainbow where they part.
 */

/** How bright a kind of light is from its middle at 0 to its edge at 1. */
const glow = (t: number) => (1 - t * t) ** 3;
const RIM = 0.62, EDGE = 0.8;
const kinds = {
  glow: { at: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], light: glow },
  /** A ring: brightest at `RIM`, softer toward the outside. */
  ring: {
    at: [0.2, 0.3, 0.38, 0.44, 0.49, 0.53, 0.57, 0.6, 0.63, 0.67, 0.71, 0.76, 0.81, 0.87, 0.93, 1],
    light: (t: number) => (1 - (1 - Math.exp(-(((t - RIM) / (t < RIM ? 0.1 : 0.155)) ** 2))) ** 1.5) * (1 - t ** 8),
  },
  /** The edge of something dark with light behind it: sharp on the inside, and a long fall outside. */
  limb: {
    at: [0.72, 0.745, 0.76, 0.772, 0.782, 0.791, 0.8, 0.812, 0.828, 0.848, 0.872, 0.9, 0.93, 0.965, 1],
    light: (t: number) => (t < EDGE ? Math.exp(-(((t - EDGE) / 0.024) ** 2)) : glow((t - EDGE) / (1 - EDGE)) * 0.55 + 0.45 * Math.exp(-(((t - EDGE) / 0.035) ** 2))),
  },
} as const;

/** The lights in the order they are painted, and the color of each: 0 the light, 1 the haze, 2 the second glow. */
const parts = [
  { name: "sky", kind: "glow", tone: 1 }, { name: "beam", kind: "glow", tone: 1 },
  { name: "far", kind: "hill", tone: 0 }, { name: "mist", kind: "glow", tone: 1 },
  { name: "left", kind: "hill", tone: 0 }, { name: "fog", kind: "glow", tone: 1 },
  { name: "near", kind: "slope", tone: 0 }, { name: "right", kind: "slope", tone: 0 },
  { name: "ring", kind: "ring", tone: 0 }, { name: "heart", kind: "glow", tone: 2 },
  { name: "planet", kind: "disc", tone: 0 }, { name: "limb", kind: "limb", tone: 0 }, { name: "bloom", kind: "glow", tone: 0 },
  ...Array.from({ length: 9 }, (_, i) => ({ name: `wave${i}` as const, kind: "glow" as const, tone: (i % 2) as 0 | 1 })),
] as const;
type Part = (typeof parts)[number]["name"];

/** Middle, radii, turn in radians, and strength. */
type Pose = [x: number, y: number, rx: number, ry: number, turn: number, strength: number];
interface View {
  width: number;
  /** Where the shape sits, 0 to 1 across. */
  side: number;
  time: number;
  split: number;
  /** Which exposure this is: 0 red, 1 green, 2 blue. */
  color: number;
}

const TAU = Math.PI * 2;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const wave = (time: number, seconds: number, phase = 0) => Math.sin((time / seconds) * TAU + phase);

/** How far each exposure moves when light splits. Green stays near red, so the warm side turns gold. */
const DRIFT = [-1, -0.42, 1] as const;

/** The hills wait below the page until they are called for. */
const buried = ({ width: w }: View): Partial<Record<Part, Pose>> => ({
  far: [w * 1.08, 1180, w * 0.4 + 105, 410, -0.03, 1], left: [w * 0.19, 1230, w * 0.36 + 160, 430, 0.05, 1],
  near: [w * 0.34, 1420, w * 1.05, 480, -0.17, 1], right: [w * 0.92, 1300, w * 0.3 + 180, 430, 0.02, 1],
});

/*
 * Where every light of a shape is. When one shape turns into another, each light
 * travels from the first place to the second, so a light with a strength of 0
 * says where it goes to fade, or where it comes from.
 */
const shapes: Record<NebulaShape, (view: View) => Partial<Record<Part, Pose>>> = {
  halo(view) {
    const { width: w, side, time: t, split, color } = view;
    const size = Math.min(1, w / 460), x = w * side + 8 * wave(t, 19), y = 300 + 9 * wave(t, 13, 1), rx = (140 + 8 * wave(t, 11)) * size, ry = (192 + 9 * wave(t, 11, 2.4)) * size;
    // Warm light pulls one way and cold light the other, along a line that slowly turns. The warm ring is also the wider one.
    const c = color - 1, a = 0.5 + 0.9 * wave(t, 37) + t * 0.05, off = -38 * split * size * c, aside = color === 1 ? 26 * split * size : 0, turn = 0.14 * wave(t, 23) - 0.1 * split * c;
    const px = x + off * Math.cos(a) - aside * Math.sin(a), py = y + off * Math.sin(a) + aside * Math.cos(a), wider = split * c * (0.075 + 0.04 * wave(t, 14));
    const across = rx * (1 - wider), down = ry * (1 + wider * 0.6);
    return {
      ...buried(view),
      sky: [w / 2, y, w * 0.78, 330, 0, 0.95],
      beam: [px, py - 40, rx * 1.35, ry * 1.2, turn, 0.9],
      ring: [px, py, across / RIM, down / RIM, turn, 1],
      limb: [px, py, across / EDGE, down / EDGE, turn, 0],
      planet: [px, py, across / EDGE, down / EDGE, turn, 0],
      heart: [x + 12 * wave(t, 17), y + ry * 0.46, rx * 1.1, ry * 0.66, 0.1, 0.72],
      bloom: [x, y + ry * 0.2, rx * 1.15, ry * 1.1, 0, 0.42],
    };
  },
  horizon(view) {
    const { width: w, side, time: t, split, color } = view;
    const c = DRIFT[color]!, x = w * (0.02 + side * 0.36) + 14 * wave(t, 21), y = 330 + 12 * wave(t, 15, 1), reach = 0.6 * w;
    const r = Math.max(280, (reach * reach + 72900) / 540), own = r * (1 + c * split * (0.21 + 0.07 * wave(t, 17)));
    return {
      ...buried(view),
      sky: [w * 0.98, 440 + 16 * wave(t, 18), w * 0.66, 230, 0.32, 1],
      beam: [x - w * 0.03 + 18 * wave(t, 24), 70, 130 + w * 0.09, 420, 0.06 + 0.05 * wave(t, 20), 1],
      fog: [x - w * 0.06, y - 30, w * 0.4 + 60, 150, 0.12, 1],
      limb: [x, y + own, own / EDGE, own / EDGE, 0, 1],
      planet: [x, y + own, own / EDGE, own / EDGE, 0, 0.85],
      ring: [x, y + own, own / RIM, own / RIM, 0, 0],
      heart: [x + w * 0.34, 320, w * 0.44, 190, 0.35, 0.75],
      bloom: [x - w * 0.06, y - 22, w * 0.3 + 60, 78, 0.06, 0.55],
    };
  },
  dunes({ width: w, side, time: t, split, color }) {
    const c = DRIFT[color]!, shift = (side - 0.5) * w * 0.2, s = split * 16 * c;
    return {
      ring: [w * 0.34 + s, 1000, (w * 1.05) / RIM, 480 / RIM, -0.17, 0],
      limb: [w * 0.34 + s, 1000, (w * 1.05) / EDGE, 480 / EDGE, -0.17, 0],
      sky: [w * 0.62 + 60 * wave(t, 26), 286 + 14 * wave(t, 17), w * 0.82, 200 + 24 * wave(t, 14), -0.14, 1],
      far: [w * 1.08 + shift + 44 * wave(t, 23) + s, 640 + 10 * wave(t, 13), w * 0.4 + 105, 410, -0.03, 0.96],
      mist: [w * 0.8 + 50 * wave(t, 19, 2), 372 + 12 * wave(t, 16), w * 0.72, 100, 0.05, 1],
      left: [w * 0.19 + shift + 46 * wave(t, 21, 1) + s, 752 + 16 * wave(t, 15), w * 0.36 + 160, 430, 0.05 + 0.03 * wave(t, 18), 1],
      fog: [w * 0.08 + 70 * wave(t, 22), 478 + 8 * wave(t, 12), w * 0.56, 72, -0.05, 1],
      near: [w * 0.34 + shift + 50 * wave(t, 25) + s, 978 + 14 * wave(t, 16, 2), w * 1.05, 480, -0.17 + 0.02 * wave(t, 20), 1],
      right: [w * 0.92 + shift + 48 * wave(t, 20, 2) + s, 880 + 16 * wave(t, 14, 1), w * 0.3 + 180, 430, 0.02, 1],
    };
  },
  river(view) {
    const { width: w, side, time: t, split, color } = view;
    const c = DRIFT[color]!, x = w * side, bend = [x - w * 0.36 + 14 * wave(t, 20) + 70 * split * c, 806 + 10 * wave(t, 16) - 50 * split * c] as const, pose: Partial<Record<Part, Pose>> = {
      ...buried(view),
      sky: [x, 250, w, 280, 0, 0.42],
      fog: [x + w * 0.36, 520, w * 0.5, 150, 0.4, 0.95],
      heart: [x - w * 0.26, 440, w * 0.46, 74, 0.14, 0.95],
      ring: [...bend, (w * 0.62 + 90) / RIM, 330 / RIM, 0.12, 0.95],
      limb: [...bend, (w * 0.62 + 90) / EDGE, 330 / EDGE, 0.12, 0],
    };
    // Reflections drift from the horizon toward you, swinging wider as they come.
    for (let i = 0; i < 9; i++) {
      const far = ((i + t * 0.09) % 9) / 9, near = far ** 1.7, swing = far * 13 + t * 0.12;
      pose[`wave${i}` as Part] = [
        x + (34 + 120 * near) * Math.sin(swing) + c * split * (18 + 50 * near), 286 + 178 * near,
        60 + (w * 0.2 + 60) * near, 7 + 26 * near, 0.1 * Math.cos(swing), Math.sin(far * Math.PI) ** 0.6,
      ];
    }
    return pose;
  },
};

/** Bright stars with rays: place, size and strength. */
const beacons: Record<NebulaShape, (width: number, side: number) => Array<[x: number, y: number, size: number, strength: number]>> = {
  halo: (w, side) => [[w * side, 300, 40, 1], [w * side, 300, 0, 0]],
  horizon: (w, side) => [[w * (0.05 + side * 0.36) + w * 0.24, 296, 44, 1], [w * (0.05 + side * 0.36) + w * 0.28, 270, 24, 0.8]],
  dunes: (w, side) => [[w * (0.16 + side * 0.7), 186, 60, 1], [w * side, 186, 0, 0]],
  river: (w, side) => [[w * side, 170, 46, 1], [w * side, 170, 0, 0]],
};
const names = Object.keys(shapes) as NebulaShape[];

const rgb = (channel: number, value: string | number, alpha: string | number) => `rgb(${[0, 1, 2].map((i) => (i === channel ? value : 0)).join(" ")} / ${alpha})`;
const byte = (color: ShaderColor, channel: number) => (/^#[\da-f]{6}$/i.test(color) ? parseInt(color.slice(1 + channel * 2, 3 + channel * 2), 16) : null);
/** What one exposure sees of a light: pure red, green or blue, as strong as the color has of it. */
function expose(color: ShaderColor, channel: number, strength: number): string {
  const value = byte(color, channel);
  if (value !== null) return rgb(channel, 255, Number(((strength * value) / 255).toFixed(3)));
  return `rgb(from ${shaderColor(color)} ${rgb(channel, 255, `calc(${"rgb"[channel]} / 255 * ${strength.toFixed(3)})`).slice(4)}`;
}
/** What it sees of a hill, which is solid. */
function blend([light, , second]: readonly [ShaderColor, ShaderColor, ShaderColor], channel: number, stop: ReturnType<typeof crest>[number]): string {
  const [a, b] = [byte(light, channel), byte(second, channel)];
  if (a !== null && b !== null) return rgb(channel, Math.round(mix(b * stop.glow, a, stop.light)), Number(stop.solid.toFixed(3)));
  const mixed = `color-mix(in srgb, ${shaderColor(light)} ${(stop.light * 100).toFixed(1)}%, color-mix(in srgb, ${shaderColor(second)} ${(stop.glow * 100).toFixed(1)}%, #000))`;
  return `rgb(from ${mixed} ${rgb(channel, "rgb"[channel]!, stop.solid.toFixed(3)).slice(4)}`;
}

/** A hill hides what is behind it: dark inside, then the second glow, then the light along its crest. A slope does the same with a wider, softer crest. */
const hills = {
  hill: { dark: 0.6, glow: 0.9, crest: 0.97 },
  slope: { dark: 0.6, glow: 0.87, crest: 0.955 },
} as const;
/** Its colors as shares of the light and the second glow, and how solid it is, from its middle to its edge. */
function crest({ dark, glow: warm, crest: top }: (typeof hills)[keyof typeof hills]) {
  const ease = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
  return [0, dark, ...Array.from({ length: 15 }, (_, i) => dark + (1 - dark) * (1 - ((14 - i) / 15) ** 1.5))].map((at) => ({
    at: Number(at.toFixed(3)), glow: ease(dark, warm, at), light: ease(warm - 0.08, top, at), solid: 1 - ease(top - 0.02, 1, at),
  }));
}

interface Spring { value: number; velocity: number }
const rest = (value = 0): Spring => ({ value, velocity: 0 });
/** Follow a target without ever overshooting it or starting with a jolt. */
function follow(spring: Spring, target: number, rate: number, dt: number) {
  const off = spring.value - target, pull = (spring.velocity + rate * off) * dt, left = Math.exp(-rate * dt);
  spring.value = target + (off + pull) * left;
  spring.velocity = (spring.velocity - rate * pull) * left;
}

interface Sky { width: number; side: number; time: number; split: number; weights: number[]; lean: Array<readonly [number, number]> }

/** How much each part leans toward the pointer. What is closer leans more. */
const LEAN: Partial<Record<Part, number>> = { ring: 0.34, bloom: 0.34, heart: 0.26, beam: 0.2, sky: 0.08, limb: 0.12, near: 0.12, right: 0.1, left: 0.07, far: 0.04, fog: 0.09, mist: 0.05 };

/** Where every light of one exposure is, and how strong. */
function arrange({ width, side, time, split, weights, lean }: Sky, color: number): Array<Pose | null> {
  const seen = names.map((name, i) => (weights[i]! > 0.001 ? shapes[name]({ width, side, time, split, color }) : null));
  return parts.map(({ name }, p) => {
    const sum: Pose = [0, 0, 0, 0, 0, 0];
    let total = 0;
    seen.forEach((shape, i) => {
      const pose = shape?.[name], weight = weights[i]!;
      if (!pose) return;
      total += weight;
      for (let k = 0; k < 6; k++) sum[k]! += pose[k]! * weight;
    });
    for (let k = 0; k < 5; k++) sum[k]! /= total;
    const near = LEAN[name] ?? 0.05 + 0.014 * (p % 9);
    sum[0] += lean[color]![0] * near;
    sum[1] += lean[color]![1] * near;
    // Leave out what is too dim to see, or below the page.
    return sum[5] < 0.004 || sum[1] - top(sum) > 600 ? null : sum;
  });
}

/** How far it reaches up from its middle. */
const top = ([, , rx, ry, turn]: Pose) => Math.hypot(rx * Math.sin(turn), ry * Math.cos(turn));
const place = ([x, y, rx, ry, turn]: Pose) => {
  const c = Math.cos(turn), s = Math.sin(turn);
  return `matrix(${(c * rx).toFixed(2)} ${(s * rx).toFixed(2)} ${(-s * ry).toFixed(2)} ${(c * ry).toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)})`;
};

/** Dots of light in three tints. */
function dust(seed: number, width: number, amount: number) {
  const random = seededRandom(seed * 613 + 11), tints = ["", "", ""];
  for (let i = Math.round(width * 1.9 * amount); i > 0; i--) tints[Math.floor(random() * 3)] += `M${(random() * (width + 40) - 20).toFixed(1)} ${(random() * 640 - 20).toFixed(1)}h.01`;
  return tints;
}

/*
 * Soft light in deep space: one white light, split into red, green and blue
 * that drift apart and back together. With `interactive` it leans toward the
 * pointer, each color at its own pace, and a press breaks it into a rainbow.
 *   <Nebula interactive shape="halo" className="grid min-h-dvh place-items-center">
 *     <h1 className="text-display-large text-white">Hello</h1>
 *   </Nebula>
 */
export function Nebula({
  shape = "halo", colors, background, split = 0.5, stars = 0.6, grain = 0.5, align = "center", children, onPointerDown, ...props
}: NebulaProps) {
  const lights = React.useRef<SVGGElement>(null), flares = React.useRef<SVGGElement>(null), near = React.useRef<HTMLDivElement>(null), far = React.useRef<HTMLDivElement>(null);
  const [state] = React.useState(() => ({
    time: 0, side: rest({ left: 0.27, center: 0.5, right: 0.73 }[align]), weights: names.map((name) => rest(name === shape ? 1 : 0)),
    lean: [0, 1, 2].map(() => [rest(), rest()] as const), burst: rest(), split: rest(split),
  }));
  const goal = { left: 0.27, center: 0.5, right: 0.73 }[align];

  const { width, id, seed, reducedMotion, root } = useScenery("nebula", {
    ...props,
    onPointerDown(event) {
      onPointerDown?.(event);
      if (props.interactive && props.playing !== false) state.burst.velocity = Math.min(9, state.burst.velocity + 6);
    },
  }, ({ time, x, y, weight, delta }) => {
    state.time = time;
    settle(delta, [(x - width / 2) * weight, (y - 300) * weight]);
    draw();
    return moving();
  // 72 divides evenly into fast screens and leaves the common 60 alone. Behind a pointer it draws as often as the screen does.
  }, 72, (pointing) => (pointing ? 0 : 72));

  const sky = (): Sky => {
    const weights = state.weights.map(({ value }) => value), change = 1 - Math.max(...weights);
    return { width, side: state.side.value, time: state.time, split: state.split.value + state.burst.value + change * 1.3, weights, lean: state.lean.map(([x, y]) => [x.value, y.value] as const) };
  };
  function settle(dt: number, [x, y]: readonly [number, number]) {
    names.forEach((name, i) => follow(state.weights[i]!, name === shape ? 1 : 0, 2.3, dt));
    follow(state.side, goal, 2.6, dt);
    follow(state.split, split, 4, dt);
    follow(state.burst, 0, 2.7, dt);
    // Red is the slowest and blue the fastest, so a quick move pulls them apart.
    state.lean.forEach(([across, down], i) => { follow(across, x, 2.2 + i * 1.9, dt); follow(down, y, 2.2 + i * 1.9, dt); });
  }
  const moving = () => state.weights.some(({ value }, i) => Math.abs(value - (names[i] === shape ? 1 : 0)) > 0.001) || Math.abs(state.side.value - goal) > 0.0005 || Math.abs(state.burst.value) + Math.abs(state.burst.velocity) > 0.002
    || Math.abs(state.split.value - split) > 0.002 || state.lean.some((axes) => axes.some(({ velocity }) => Math.abs(velocity) > 0.5));

  function draw() {
    const now = sky();
    for (let c = 0; c < 3; c++) arrange(now, c).forEach((pose, i) => {
      const light = lights.current?.children[c]?.children[i];
      if (!light) return;
      if (pose) light.setAttribute("transform", place(pose));
      light.setAttribute("opacity", pose ? Math.min(1, pose[5]).toFixed(3) : "0");
    });
    spark(now).forEach((d, i) => {
      flares.current?.children[i]?.setAttribute("transform", d.transform);
      flares.current?.children[i]?.setAttribute("opacity", d.opacity);
    });
    const [dx, dy] = now.lean[1]!;
    if (near.current) { near.current.style.transform = `translate3d(${(dx * 0.03).toFixed(2)}px,${(dy * 0.03).toFixed(2)}px,0)`; near.current.style.opacity = (0.75 + 0.25 * wave(now.time, 5)).toFixed(3); }
    if (far.current) far.current.style.transform = `translate3d(${(dx * 0.012).toFixed(2)}px,${(dy * 0.012).toFixed(2)}px,0)`;
  }
  /** The bright stars twinkle, and turn a little. */
  function spark({ width: w, side, time, weights, lean }: Sky) {
    return [0, 1].map((i) => {
      const [x, y, size, strength] = names.map((name) => beacons[name](w, side)[i]!).reduce<[number, number, number, number]>((sum, star, k) => sum.map((v, j) => v + star[j]! * weights[k]!) as typeof sum, [0, 0, 0, 0]);
      const twinkle = 1 + 0.1 * wave(time, 3.1, i * 2) + 0.06 * wave(time, 1.3, i);
      const own = 0.08 + i * 0.03;
      return { transform: `translate(${(x + lean[2]![0] * own).toFixed(2)} ${(y + lean[2]![1] * own).toFixed(2)}) rotate(${(5 + 4 * wave(time, 17)).toFixed(2)}) scale(${(Math.max(0.01, size) * twinkle).toFixed(2)})`, opacity: strength.toFixed(3) };
    });
  }

  // The first picture stays in the markup, and frames are written straight to it.
  const [first] = React.useState(() => ({ lights: [0, 1, 2].map((c) => arrange(sky(), c)), flares: spark(sky()) }));
  const still = reducedMotion || props.motion === "none" || props.playing === false || props.speed === 0;
  React.useLayoutEffect(() => {
    if (!still) return;
    names.forEach((name, i) => Object.assign(state.weights[i]!, rest(name === shape ? 1 : 0)));
    Object.assign(state.side, rest(goal));
    Object.assign(state.split, rest(split));
  // A pause keeps the light where it is. Only a new setting moves it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shape, goal, split, reducedMotion]);
  React.useLayoutEffect(draw);

  const [main, haze = main, second = haze] = colors?.length ? colors : palettes[shape].colors, tones = [main!, haze!, second!] as const;
  const specks = React.useMemo(() => [dust(seed, width, stars * 0.72), dust(seed + 40, width, stars * 0.28)], [seed, width, stars]);
  const fade = reducedMotion ? undefined : "stop-color 1.4s";
  const fills = React.useMemo(() => [0, 1, 2].map((c) => ({
    glow: tones.map((tone) => kinds.glow.at.map((at) => [at, expose(tone, c, glow(at))] as const)),
    ring: kinds.ring.at.map((at) => [at, expose(tones[0], c, kinds.ring.light(at))] as const),
    limb: kinds.limb.at.map((at) => [at, expose(tones[0], c, kinds.limb.light(at))] as const),
    hill: crest(hills.hill).map((stop) => [stop.at, blend(tones, c, stop)] as const),
    slope: crest(hills.slope).map((stop) => [stop.at, blend(tones, c, stop)] as const),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  })), [tones[0], tones[1], tones[2]]);

  const ramp = (name: string, stops: ReadonlyArray<readonly [number, string]>, focus?: { fx: number; fy: number }) => (
    <radialGradient key={name} id={`${id}-${name}`} {...focus}>
      {stops.map(([at, color]) => <stop key={at} offset={at} stopColor={color} style={{ transition: fade }} />)}
    </radialGradient>
  );
  return (
    <div {...root}>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" style={{ background: shaderColor(background ?? palettes[shape].background), transition: reducedMotion ? undefined : "background-color 1.4s" }}>
        <svg aria-hidden viewBox={`0 0 ${width} 600`} preserveAspectRatio="none" className="absolute inset-0 size-full">
          <defs>
            {fills.map((fill, c) => [
              ...fill.glow.map((stops, tone) => ramp(`glow${tone}${c}`, stops)), ramp(`ring0${c}`, fill.ring), ramp(`limb0${c}`, fill.limb),
              ramp(`hill0${c}`, fill.hill, { fx: 0.3, fy: 0.66 }), ramp(`slope0${c}`, fill.slope, { fx: 0.62, fy: 0.62 }),
            ])}
            {/* The planet is the same darkness in every color. */}
            <radialGradient id={`${id}-disc`}><stop offset=".745" /><stop offset=".775" stopOpacity=".6" /><stop offset=".803" stopOpacity="0" /></radialGradient>
            <radialGradient id={`${id}-flare`}>
              <stop stopColor="#fff" /><stop offset=".16" stopColor="#fff" stopOpacity=".9" /><stop offset=".4" stopColor="#ffe9d6" stopOpacity=".28" /><stop offset="1" stopColor="#ffd9b8" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g ref={lights}>
            {first.lights.map((poses, c) => (
              <g key={c} style={{ mixBlendMode: "screen" }}>
                {parts.map(({ name, kind, tone }, i) => <circle key={name} r="1" fill={`url(#${id}-${kind === "disc" ? kind : `${kind}${tone}${c}`})`} transform={poses[i] ? place(poses[i]!) : undefined} opacity={poses[i] ? Math.min(1, poses[i]![5]).toFixed(3) : "0"} />)}
              </g>
            ))}
          </g>
          <g ref={flares} fill={`url(#${id}-flare)`}>
            {first.flares.map(({ transform, opacity }, i) => (
              <g key={i} transform={transform} opacity={opacity}>
                <circle r=".5" opacity=".6" />
                <circle r=".17" />
                <ellipse rx="1" ry=".028" /><ellipse rx=".026" ry="1.25" />
              </g>
            ))}
          </g>
        </svg>
        {stars > 0 && specks.map((tints, layer) => (
          <div key={layer} ref={layer ? near : far} className="absolute inset-0 motion-safe:will-change-transform">
            <svg aria-hidden viewBox={`0 0 ${width} 600`} preserveAspectRatio="none" className="size-full" strokeLinecap="round" strokeWidth={layer ? 1.5 : 1}>
              {tints.map((d, i) => <path key={i} d={d} stroke={["#fff", "#ffc9a8", "#a9d4ff"][i]} opacity={layer ? 0.9 : 0.55} />)}
            </svg>
          </div>
        ))}
        {/* Half size, so it stays fine on dense screens. */}
        {grain > 0 && <Grain opacity={grain} size={0.5} />}
      </div>
      {children}
    </div>
  );
}
