"use client";

import * as React from "react";
import { Grain } from "@/registry/components/shaders/grain";
import { type SceneryProps, useScenery } from "@/registry/lib/scenery";
import { round, shaderColor, type ShaderColor } from "@/registry/lib/shader";

export interface UmbraProps extends SceneryProps {
  /** The light, the glow close to it, and the sky further out. */
  colors?: readonly ShaderColor[];
  /** Black ink for a dark, dramatic picture, or white for a light page. */
  ink?: "black" | "white";
  /** How wide the ribbons of ink are, 0 to 1. */
  weight?: number;
  /** How far the ink keeps away from the light, 0 to 1. At 0 it closes over it. */
  open?: number;
  /** How far light breaks into color along the edges, 0 to 1. */
  split?: number;
  /** Film grain, 0 to 1. It also hides banding in the soft light. */
  grain?: number;
  /** Where the light sits, to leave room for a headline. */
  align?: "left" | "center" | "right";
}

const TAU = Math.PI * 2, DEGREE = Math.PI / 180;
const COLORS = ["#ffffff", "#ecc9e8", "#5c80cc"] as const;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const ease = (a: number, b: number, value: number) => { const t = clamp((value - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
const swell = (time: number, seconds: number, phase = 0) => Math.sin((time / seconds) * TAU + phase);

/*
 * The ink is a landscape nobody sees: three long, soft waves laid over each other as
 * gradients. A color table then turns heights into ink. The low valleys and the
 * high hills let light through, everything between them is black, so the ribbons follow
 * the slopes, and flow, part and join by themselves when the waves turn.
 */

/** The third wave runs through the other two. More of it would push the light around in jumps. */
const THIRD = 0.115;
/** Direction in radians, length, where its crest is (in turns), and its share of the height. */
type Wave = [angle: number, length: number, phase: number, share: number];

/** Height, slope and curvature at a point. */
function survey(waves: readonly Wave[], x: number, y: number) {
  let height = 0, sx = 0, sy = 0, xx = 0, xy = 0, yy = 0;
  for (const [angle, length, phase, share] of waves) {
    const kx = (Math.cos(angle) * TAU) / length, ky = (Math.sin(angle) * TAU) / length, at = kx * x + ky * y + phase * TAU;
    const rise = Math.cos(at) * 0.5 * share, slope = -Math.sin(at) * 0.5 * share;
    height += 0.5 * share + rise;
    sx += slope * kx; sy += slope * ky;
    xx -= rise * kx * kx; xy -= rise * kx * ky; yy -= rise * ky * ky;
  }
  return { height, sx, sy, xx, xy, yy };
}

/** The pass between two hills, where two ribbons come closest. That is where the light sits. */
function pass(waves: readonly Wave[], x: number, y: number, steps: number): [number, number] {
  for (let i = 0; i < steps; i++) {
    const { sx, sy, xx, xy, yy } = survey(waves, x, y), flat = xx * yy - xy * xy;
    if (!flat) break;
    const dx = (sx * yy - sy * xy) / flat, dy = (sy * xx - sx * xy) / flat, far = Math.min(1, 60 / (Math.hypot(dx, dy) || 1));
    x -= dx * far; y -= dy * far;
  }
  return [x, y];
}

/** Heights at which light fades into ink and comes back out of it. */
const LOW = [0.26, 0.36] as const, HIGH = [0.448, 0.512] as const;
/*
 * Heights are kept in the alpha channel, because Safari mixes colors inside a filter
 * differently. Layers multiply what they let through, so every wave lets through e^-height
 * and the heights add up.
 */
const DEPTH = 2;
const cover = (height: number) => 1 - Math.exp(-DEPTH * height);
/** Only these heights matter, so they get the whole range of the color table. */
const FROM = cover(0.15), SPAN = cover(0.56) - FROM, TABLE = 80;
const stretch = `0 0 0 ${round(1 / SPAN, 4)} ${round(-FROM / SPAN, 4)} `.repeat(3) + "0 0 0 0 1";
/** How much red, green or blue gets through at every height. Red comes out of the ink first, blue goes in last. */
function table(channel: number, split: number, weight: number, white: boolean): string {
  const into = [-0.8, -0.08, 0.8][channel]! * split * 0.032, out = [-0.85, 0.2, 0.45][channel]! * split * 0.032, thin = (0.5 - weight) * 0.14;
  return Array.from({ length: TABLE + 1 }, (_, i) => {
    const height = -Math.log(1 - FROM - (SPAN * i) / TABLE) / DEPTH, light = Math.min(1, 1 - ease(LOW[0] + into + thin, LOW[1] + into + thin, height) + ease(HIGH[0] + out, HIGH[1] + out, height));
    return round(white ? 1 - light : light, 3);
  }).join(" ");
}

interface Spring { value: number; velocity: number }
const rest = (value = 0): Spring => ({ value, velocity: 0 });
/** Follow a target without ever overshooting it or starting with a jolt. */
function follow(spring: Spring, target: number, rate: number, dt: number) {
  const off = spring.value - target, pull = (spring.velocity + rate * off) * dt, left = Math.exp(-rate * dt);
  spring.value = target + (off + pull) * left;
  spring.velocity = (spring.velocity - rate * pull) * left;
}
/** Let go of it: it swings past the target once and settles. */
function swing(spring: Spring, target: number, rate: number, damping: number, dt: number) {
  for (let left = dt; left > 0; left -= 0.004) {
    const step = Math.min(left, 0.004);
    spring.velocity += (rate * rate * (target - spring.value) - 2 * damping * rate * spring.velocity) * step;
    spring.value += spring.velocity * step;
  }
}

/** Soft patches of light behind the ink, around the light itself: middle, radii, turn, and which color. */
const patches = [
  [0, 0, 640, 320, 28, "glow"], [0, 0, 260, 150, 30, "warm"], [460, -250, 480, 340, 0, "mist"],
  [-420, 300, 560, 360, 0, "pale"], [460, 360, 460, 330, 0, "blush"], [-900, -120, 520, 420, 0, "mist"], [960, 60, 520, 460, 0, "pale"],
] as const;

const fall = Array.from({ length: 13 }, (_, i) => ({ at: round(i / 12, 3), light: round((1 - (i / 12) ** 2) ** 3) }));
/** Half a wave, from its crest to its trough. */
const slope = Array.from({ length: 25 }, (_, i) => ({ at: round(i / 24, 3), rise: 0.5 + 0.5 * Math.cos((Math.PI * i) / 24) }));
/** A ring that swells and falls without an edge. */
const crest = Array.from({ length: 17 }, (_, i) => ({ at: round(0.2 + i / 20, 3), light: round((0.5 - 0.5 * Math.cos((TAU * i) / 16)) ** 1.5) }));
const sides = { left: 0.3, center: 0.5, right: 0.7 };
/** How high the pass lies above the ink. Below 0 the ribbons touch, and near -0.1 the ink has closed. */
const height = (open: number) => mix(-0.1, 0.034, clamp(open));

/*
 * Ribbons of liquid ink in front of a white light. They flow, part and join, and light
 * bursts through where two of them nearly touch. With `interactive` the light follows
 * the pointer and stirs the ink; hold to close the ink over it, let go to release it.
 *   <Umbra interactive className="grid min-h-dvh place-items-center">
 *     <h1 className="text-display-large text-white">Hello</h1>
 *   </Umbra>
 */
export function Umbra({
  colors, ink = "black", weight = 0.5, open = 0.75, split = 0.5, grain = 0.2, align = "center", children, onPointerDown, ...props
}: UmbraProps) {
  const side = sides[align], white = ink === "white", neck = height(open);
  const light = React.useRef<SVGGElement>(null), slopes = React.useRef<SVGGElement>(null), field = React.useRef<SVGGElement>(null), bloom = React.useRef<SVGGElement>(null), tables = React.useRef<SVGFEComponentTransferElement>(null);
  const [state] = React.useState(() => ({
    time: 0, side: rest(side), neck: rest(neck), weight: rest(weight), split: rest(split), burst: rest(), flash: rest(), x: rest(), y: rest(), stir: 0,
    held: 0, wound: false, ripple: { age: 9, force: 0 }, share: 0.53, at: [0, 0] as [number, number], found: false, table: "", drawn: [] as number[],
  }));

  const { width, id, seed, reducedMotion, root } = useScenery("umbra", {
    ...props,
    onPointerDown(event) {
      onPointerDown?.(event);
      // Even the shortest tap makes the light blink.
      if (props.interactive && props.playing !== false) state.held = 0.22;
    },
  }, ({ time, x, y, weight: near, delta, pressing }) => {
    state.time = time;
    settle(delta, (x - width * side) * near, (y - 300) * near, pressing);
    draw();
    return moving(pressing);
  // 72 divides evenly into fast screens and leaves the common 60 alone. An even pace looks smoother than more frames.
  }, 72);

  function settle(dt: number, x: number, y: number, pressing: boolean) {
    const holding = pressing || state.held > 0;
    state.held = Math.max(0, state.held - dt);
    follow(state.side, side, 2.4, dt);
    follow(state.weight, weight, 3, dt);
    follow(state.split, split, 4, dt);
    follow(state.x, x * 0.5, 2.4, dt);
    follow(state.y, y * 0.5, 2.4, dt);
    // Moving the light pushes waves through the ink.
    state.stir += Math.hypot(state.x.velocity, state.y.velocity) * dt * 0.0011;
    if (holding) follow(state.neck, -0.125, 3.2, dt);
    else {
      if (state.wound && state.neck.value < neck - 0.012) {
        // The light that was held back runs out.
        const force = Math.min(1, (neck - state.neck.value) / 0.13);
        state.ripple = { age: 0, force };
        state.flash.velocity += 10 * force;
        state.burst.velocity += 2.4 * force;
      }
      swing(state.neck, neck, 4.2, 0.42, dt);
    }
    state.wound = holding;
    follow(state.flash, 0, 3, dt);
    follow(state.burst, 0, 2.6, dt);
    state.ripple.age = Math.min(9, state.ripple.age + dt);
  }
  const off = (spring: Spring, target: number, near: number) => Math.abs(spring.value - target) > near || Math.abs(spring.velocity) > near * 4;
  const moving = (pressing: boolean) => pressing || state.held > 0 || state.ripple.age < 3 || off(state.side, side, 0.0005) || off(state.neck, neck, 0.0003) || off(state.weight, weight, 0.001)
    || off(state.split, split, 0.001) || off(state.burst, 0, 0.002) || off(state.flash, 0, 0.002) || Math.abs(state.x.velocity) + Math.abs(state.y.velocity) > 0.4;

  /** Everything one frame needs, as attributes. */
  function compose() {
    const time = state.time + (seed - 1) * 71, x = width * state.side.value + state.x.value, y = 300 + state.y.value;
    // Fill tall phones and wide banners alike.
    const size = Math.max(Math.min(1, 0.42 + width / 1800), width / 1500);
    // The waves turn together, slowly, and each a little on its own.
    const turn = 17 * swell(time, 83) + 7 * swell(time, 37, 1);
    const waves: Wave[] = [
      [(-35 + turn + 11 * swell(time, 47)) * DEGREE, 1000 + 100 * swell(time, 41), 0, state.share],
      [(60 + turn + 13 * swell(time, 59, 0.4)) * DEGREE, 1300 + 140 * swell(time, 53), 0.5, 1 - state.share - THIRD],
      [(6 + turn * 0.6) * DEGREE, 780 + 60 * swell(time, 29), 0.25 + time / 26 + state.stir, THIRD],
    ];
    // Keep the light in the pass between the hills, and the pass as high as asked, whatever the waves do.
    const goal = HIGH[1] + state.neck.value;
    for (let i = state.found ? 2 : 24; i > 0; i--) {
      state.at = pass(waves, ...state.at, state.found ? 2 : 6);
      const miss = goal - survey(waves, ...state.at).height;
      waves[0]![3] += miss * 0.9; waves[1]![3] -= miss * 0.9;
    }
    state.found = true;
    state.share = waves[0]![3];
    const [px, py] = state.at, { xx, xy, yy } = survey(waves, px, py);
    // The light stretches along the gap it shines through.
    const along = (0.5 * Math.atan2(2 * xy, xx - yy)) / DEGREE;
    const gap = ease(-0.1, 0.01, state.neck.value), shine = gap * (1 + 0.5 * state.flash.value);
    const run = 1 - Math.exp(-state.ripple.age * 1.5), ring = size * mix(120, 1500, run);
    const move = `translate(${x.toFixed(2)} ${y.toFixed(2)})`;
    return {
      waves: waves.map(([angle, length, phase, share]) => ({
        // From its crest to its trough.
        transform: `${move} scale(${size.toFixed(4)}) translate(${(-px).toFixed(2)} ${(-py).toFixed(2)}) rotate(${(angle / DEGREE).toFixed(3)}) translate(${(-phase * length).toFixed(2)} 0) scale(${(length / 2).toFixed(2)})`,
        share: round(share, 4),
      })),
      ripple: { transform: `${move} scale(${ring.toFixed(2)})`, strength: (0.24 * state.ripple.force * ease(0, 0.5, state.ripple.age) * Math.exp(-state.ripple.age * 1.5)).toFixed(4) },
      light: `${move} scale(${size.toFixed(4)}) rotate(${(turn * 0.5).toFixed(2)})`,
      bloom: { transform: `${move} rotate(${along.toFixed(2)}) scale(${(size * mix(0.3, 1, gap) * (1 + 0.6 * state.flash.value)).toFixed(4)})`, strength: Math.min(1, shine).toFixed(3) },
    };
  }

  function draw() {
    const now = compose(), layers = field.current?.children, gradients = slopes.current?.children;
    if (!layers || !gradients) return;
    now.waves.forEach(({ transform, share }, i) => {
      const gradient = gradients[i]!;
      gradient.setAttribute("gradientTransform", transform);
      if (share === state.drawn[i]) return;
      state.drawn[i] = share;
      slope.forEach(({ rise }, k) => gradient.children[k]!.setAttribute("stop-opacity", cover(share * rise).toFixed(4)));
    });
    const ripple = layers[now.waves.length]!;
    ripple.setAttribute("fill-opacity", now.ripple.strength);
    if (Number(now.ripple.strength)) ripple.setAttribute("transform", now.ripple.transform);
    light.current?.setAttribute("transform", now.light);
    bloom.current?.setAttribute("transform", now.bloom.transform);
    bloom.current?.setAttribute("fill-opacity", now.bloom.strength);
    // The table only changes while the light is breaking, or for a new setting.
    const breaking = state.split.value + state.burst.value, key = `${breaking.toFixed(3)} ${state.weight.value.toFixed(3)} ${ink}`;
    if (key === state.table) return;
    state.table = key;
    [...(tables.current?.children ?? [])].slice(0, 3).forEach((channel, c) => channel.setAttribute("tableValues", table(c, breaking, state.weight.value, white)));
  }

  // The first picture stays in the markup, and frames are written straight to it.
  const [first] = React.useState(() => ({ ...compose(), tables: [0, 1, 2].map((c) => table(c, split, weight, white)) }));
  const still = reducedMotion || props.motion === "none" || props.playing === false || props.speed === 0;
  React.useLayoutEffect(() => {
    if (!still) return;
    Object.assign(state.side, rest(side));
    Object.assign(state.neck, rest(neck));
    Object.assign(state.weight, rest(weight));
    Object.assign(state.split, rest(split));
  // A pause keeps the picture as it is. Only a new setting moves it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [side, neck, weight, split, reducedMotion]);
  React.useLayoutEffect(draw);

  const [near = COLORS[0], around = COLORS[1], far = COLORS[2]] = colors ?? COLORS, main = shaderColor(near), glow = shaderColor(around), sky = shaderColor(far);
  const blend = (from: string, to: string, share: number) => `color-mix(in srgb, ${to} ${share}%, ${from})`;
  const tones = { light: main, halo: blend(glow, main, 45), glow, warm: blend(glow, main, 40), mist: blend(sky, "#fff", 40), pale: blend(sky, "#fff", 68), blush: blend(blend(glow, sky, 25), "#fff", 30) };
  const fade = reducedMotion ? undefined : "color 1.2s";
  // A little past the edges, so the blur has something to work with there.
  const page = { x: -10, y: -10, width: width + 20, height: 620 };

  return (
    <div {...root}>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        {/* One drawing, because Firefox is slow to blend whole layers. */}
        <svg aria-hidden viewBox={`0 0 ${width} 600`} preserveAspectRatio="none" className="absolute inset-0 size-full isolate">
          <defs>
            {(Object.keys(tones) as Array<keyof typeof tones>).map((tone) => (
              <radialGradient key={tone} id={`${id}-${tone}`} style={{ color: tones[tone], transition: fade }}>
                {fall.map(({ at, light }) => <stop key={at} offset={at} stopColor="currentColor" stopOpacity={light} />)}
              </radialGradient>
            ))}
            <radialGradient id={`${id}-ring`}>{crest.map(({ at, light }) => <stop key={at} offset={at} stopOpacity={light} />)}</radialGradient>
            <filter id={`${id}-ink`} filterUnits="userSpaceOnUse" {...page} colorInterpolationFilters="sRGB">
              <feColorMatrix values={stretch} />
              {/* Softens the steps between heights. The waves are far too long to notice. */}
              <feGaussianBlur stdDeviation="6" />
              <feComponentTransfer ref={tables}>
                <feFuncR type="table" tableValues={first.tables[0]} /><feFuncG type="table" tableValues={first.tables[1]} /><feFuncB type="table" tableValues={first.tables[2]} />
                <feFuncA type="linear" slope="0" intercept="1" />
              </feComponentTransfer>
            </filter>
            <g ref={slopes}>
              {first.waves.map(({ transform, share }, i) => (
                <linearGradient key={i} id={`${id}-wave${i}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1" y2="0" spreadMethod="reflect" gradientTransform={transform}>
                  {slope.map(({ at, rise }) => <stop key={at} offset={at} stopOpacity={cover(share * rise).toFixed(4)} />)}
                </linearGradient>
              ))}
            </g>
          </defs>
          <rect {...page} style={{ fill: sky, transition: reducedMotion ? undefined : "fill 1.2s" }} />
          <g ref={light} transform={first.light}>
            {patches.map(([x, y, rx, ry, turn, tone], i) => <circle key={i} r="1" fill={`url(#${id}-${tone})`} transform={`translate(${x} ${y}) rotate(${turn}) scale(${rx} ${ry})`} />)}
          </g>
          <g style={{ mixBlendMode: white ? "screen" : "multiply" }}>
            <g ref={field} filter={`url(#${id}-ink)`}>
              {first.waves.map((_, i) => <rect key={i} {...page} fill={`url(#${id}-wave${i})`} />)}
              <circle r="1" fill={`url(#${id}-ring)`} transform={first.ripple.transform} fillOpacity={first.ripple.strength} />
            </g>
          </g>
          <g ref={bloom} transform={first.bloom.transform} fillOpacity={first.bloom.strength}>
            <ellipse rx="170" ry="104" fill={`url(#${id}-halo)`} />
            <ellipse rx="98" ry="64" fill={`url(#${id}-light)`} />
          </g>
        </svg>
        {/* Half size, so it stays fine on dense screens. */}
        {grain > 0 && <Grain opacity={grain} size={0.5} />}
      </div>
      {children}
    </div>
  );
}
