"use client";

import * as React from "react";
import { AsciiFigure, type AsciiFigureProps, clamp, type Figure, type Sample, smooth, type Vec } from "@/registry/lib/ascii-figure";
import { type Plate, plate, unit } from "@/registry/lib/ascii-mesh";
import { seededRandom, type ShaderColor } from "@/registry/lib/shader";

export interface AsciiYinYangProps extends AsciiFigureProps {
  /** The words of the fire. Without them it uses `text`. */
  yangText?: string;
  /** The words of the water. Without them it uses `text`. */
  yinText?: string;
  /** Colors of the fire, from its heart out: flame, fire and ember. */
  yang?: readonly ShaderColor[];
  /** Colors of the water, from the crest down: foam, water and deep. */
  yin?: readonly ShaderColor[];
  /** Color of the eight trigrams. */
  ring?: ShaderColor;
  /** Ring it with the eight trigrams, which read the wheel as it turns below them. */
  trigrams?: boolean;
  /** How far the flames and the waves reach out of the wheel, 0 to 1. */
  wild?: number;
  /** Let fire and water trade places when pressed, and now and then on their own. */
  trade?: boolean;
  /** Open with six seconds of creation: the wheel falls into a point, bursts into two comets and comes together again. */
  intro?: boolean;
}

const YANG_NOTES = [
  "The sun gets up before anyone asks.", "Sparks know the way out.", "Say it louder.", "Noon has no secrets.",
  "Bread, drums, summer, brass.", "Strike while it is bright.", "A match is a very small morning.", "Run first, name it later.",
  "The kettle sings when it is ready.", "Every ember remembers the tree.", "Up is a kind of home.", "Leave the door open and the lights on.",
].join("  ");
const YIN_NOTES = [
  "The moon keeps what it is told.", "Water wins by waiting.", "Listen.", "Midnight has all the room.",
  "Rain, wool, winter, ink.", "The low place fills first.", "A well is a very deep evening.", "Stay long enough to hear it.",
  "The tide leaves its keys on the sand.", "Every wave has met the moon.", "Down is a kind of rest.", "Close your eyes and look again.",
].join("  ");

const TAU = Math.PI * 2;
/** Colors, as `sample.part` counts them: three of fire, three of water and the trigrams. */
const FIRE = 1, WATER = 4, RING = 7;

/*
 * The wheel has a radius of 1. The middle of each half follows part of an
 * ellipse, from the tail to the eye, as wide everywhere as it is far from the
 * rim. Round that out and its outline is exactly the yin and yang curve.
 */
const EYE = 0.5, PUPIL = 0.165;
/** How round a half is toward the viewer, and how far its tail sinks behind. */
const THICK = 0.72, SINK = 0.34;
const ALONG = 56, CAP = 13, AROUND = 36;
const COUNT = (ALONG + 1 + CAP) * AROUND;

/** The middle line of a half from tail to head: distance from the center, angle behind the head, height, and how thick it is there. */
const SPINE = Array.from({ length: ALONG + 1 }, (_, i) => {
  const t = (0.02 + 0.98 * (i / ALONG) ** 0.85) * Math.PI;
  const x = Math.SQRT1_2 * Math.sin(t), y = -0.25 - 0.75 * Math.cos(t), far = Math.sqrt(x * x + y * y);
  return [far, Math.atan2(x, y), -SINK * (1 - i / ALONG) ** 1.5, 1 - far] as const;
});

interface Mold { points: Float32Array; normals: Float32Array }
const blank = (): Mold => ({ points: new Float32Array(COUNT * 3), normals: new Float32Array(COUNT * 3) });

/** Round out a half along its middle line, or along a version of it bent by an act of the intro. */
function mold({ points, normals }: Mold, act?: Act): Mold {
  const line = SPINE.map(([far, back, z, size], i): [number, number, number, number] => {
    const reach = act ? far * act.size + act.out(i / ALONG) : far, angle = act ? back * act.stretch : back;
    return [-reach * Math.sin(angle), reach * Math.cos(angle), act ? z * act.size : z, act ? size * act.girth : size];
  });
  const ring = (row: number, [x, y, z, size]: readonly [number, number, number, number], [tx, ty, tz]: Vec, slope: number) => {
    const flat = Math.sqrt(tx * tx + ty * ty) || 1, sx = -ty / flat, sy = tx / flat, out = Math.sqrt(Math.max(0, 1 - slope * slope));
    for (let j = 0; j < AROUND; j++) {
      // The surface that touches every ball on the way leans back where they grow.
      const a = (j / AROUND) * TAU, c = Math.cos(a) * out, s = Math.sin(a) * out, at = (row * AROUND + j) * 3;
      const nx = sx * c - (tz * tx / flat) * s - tx * slope, ny = sy * c - (tz * ty / flat) * s - ty * slope, nz = flat * s - tz * slope;
      points[at] = x + nx * size; points[at + 1] = y + ny * size; points[at + 2] = z + nz * size * THICK;
      const n = 1 / (Math.sqrt(nx * nx + ny * ny + (nz * nz) / (THICK * THICK)) || 1);
      normals[at] = nx * n; normals[at + 1] = ny * n; normals[at + 2] = (nz / THICK) * n;
    }
  };
  let last: Vec = [1, 0, 0];
  for (let i = 0; i <= ALONG; i++) {
    const a = line[Math.max(0, i - 1)]!, b = line[Math.min(ALONG, i + 1)]!;
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], long = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    last = [dx / long, dy / long, dz / long];
    ring(i, line[i]!, last, clamp((b[3] - a[3]) / long, -0.98, 0.98));
  }
  // Close the head with half a ball.
  for (let i = 1; i <= CAP; i++) ring(ALONG + i, line[ALONG]!, last, -Math.sin((i / CAP) * Math.PI / 2 * 0.995));
  return { points, normals };
}

/** Both halves in one mesh. */
const CORNERS = (() => {
  const corners: number[] = [];
  for (let side = 0; side < 2; side++) for (let i = 0; i < ALONG + CAP; i++) for (let j = 0; j < AROUND; j++) {
    const row = side * COUNT + i * AROUND, a = row + j, b = row + (j + 1) % AROUND, c = a + AROUND, d = b + AROUND;
    corners.push(a, b, c, b, d, c);
  }
  return Uint16Array.from(corners);
})();

/** Smooth noise from a small tile, 0 to 1. Its size has to be a power of two. */
const TILE = 64;
function createNoise(seed: number) {
  const random = seededRandom(seed * 911), tile = Float32Array.from({ length: TILE * TILE }, random);
  return (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), p = x - i, q = y - j, u = p * p * (3 - 2 * p), v = q * q * (3 - 2 * q);
    const a = i & (TILE - 1), b = (i + 1) & (TILE - 1), c = (j & (TILE - 1)) * TILE, d = ((j + 1) & (TILE - 1)) * TILE;
    const top = tile[c + a]!, low = tile[d + a]!;
    return (top + (tile[c + b]! - top) * u) * (1 - v) + (low + (tile[d + b]! - low) * u) * v;
  };
}

/** The lines of the trigrams, clockwise from heaven at the top, the inner line first. Opposite places are each other's opposite. */
const LINES = [[1, 0, 0, 0, 0, 1, 1, 1], [1, 1, 1, 0, 0, 0, 0, 1], [1, 1, 0, 1, 0, 0, 1, 0]] as const;
/** Distance from the center to the inner line, and from line to line. */
const INNER = 1.34, PITCH = 0.112;

/** Radians per second it turns on its own, and where it starts. */
const REST = 0.35, START = 0.3;

/*
 * The intro. The void bursts into two, the two become the wheel, and the wheel
 * makes the eight trigrams. Everything follows from the time alone.
 */
const FALL = 1.05, BANG = 1.5, SLAM = 4.35, END = 6.3;
interface Act {
  /** Size of the wheel, how far each part of a half is thrown out (0 tail, 1 head), how thick it is and how far around it stretches. */
  size: number;
  out: (along: number) => number;
  girth: number;
  stretch: number;
  /** Extra tilt, and how strongly what's near looks larger. */
  tilt: number;
  near: number;
  /** How far the flames and waves reach, compared to later. */
  wild: number;
}
/** How far out the comets fly, at most 1. */
const orbit = (t: number) => (t <= BANG ? 0 : (1 - (1 - clamp((t - BANG) / 0.8, 0, 1)) ** 3) * (1 - smooth(2.35, SLAM, t)));
/** How far it has turned. The closer together, the faster they go. */
function whirl(t: number) {
  const fall = START + REST * t + 7 * Math.min(1, t / FALL) ** 3;
  if (t <= BANG) return fall;
  const from = START + REST * BANG + 7, laps = 16, x = Math.min(1, (t - BANG) / (SLAM - BANG));
  const at = from + laps * (0.55 * x + 0.45 * x ** 2.2);
  if (t <= SLAM) return at;
  const pace = (laps * (0.55 + 0.45 * 2.2)) / (SLAM - BANG), after = t - SLAM;
  return at + REST * after + ((pace - REST) / 2.4) * (1 - Math.exp(-2.4 * after));
}
function stage(t: number, room: number): Act {
  const far = clamp(room - 1.05, 0.45, 1.65);
  if (t < BANG) {
    // Down the drain.
    const left = Math.max(0, 1 - (t / FALL) ** 2.6);
    return { size: left, out: () => 0, girth: left * (0.45 + 0.55 * left), stretch: 1 + 1.3 * (1 - left), tilt: 0.5 * (1 - left), near: 0, wild: left ** 3 };
  }
  const after = t - SLAM, close = smooth(2.6, SLAM, t);
  const bounce = after > 0 ? 0.13 * Math.exp(-5 * after) * Math.cos(15 * after) : 0;
  return {
    size: smooth(BANG, BANG + 0.7, t) + bounce,
    // The tail is where the head was a moment ago.
    out: (along) => far * orbit(t - 0.42 * (1 - along)),
    girth: (0.62 * smooth(BANG, BANG + 0.35, t) + 0.38 * close) + bounce,
    stretch: 1 - 0.08 * (1 - close),
    tilt: 1.02 * (1 - smooth(2.7, SLAM - 0.15, t)),
    near: 0.17 * (1 - smooth(3, SLAM - 0.15, t)),
    wild: after > 0 ? smooth(0, 0.12, after) * (1 + 1.1 * Math.exp(-2.2 * after)) : 0,
  };
}

/** What moves from one picture to the next. */
interface Wheel {
  time: number;
  /** When the intro began, or -1 when there is none or it is over. */
  began: number;
  /** How far it has turned, and how fast. */
  spin: number;
  pace: number;
  /** Fire and water have traded places. */
  traded: boolean;
  /** How far each eye has flooded its half, from 0 to 1. */
  flood: number;
  /** When they next trade on their own. */
  due: number;
  pressed: boolean;
}
const still = (): Wheel => ({ time: 0, began: -1, spin: START, pace: REST, traded: false, flood: 0, due: 12, pressed: false });

function turn(wheel: Wheel, time: number, trade: boolean) {
  const step = clamp(time - wheel.time, 0, 0.4);
  wheel.time = time;
  if (wheel.began >= 0) {
    const t = time - wheel.began;
    wheel.spin = whirl(t);
    wheel.pressed = false;
    if (t < END) return;
    wheel.began = -1;
    wheel.due = time + 9;
  }
  if (trade && !wheel.flood && (wheel.pressed || time > wheel.due)) wheel.flood = 0.001;
  wheel.pressed = false;
  if (wheel.flood) {
    wheel.flood += step * (0.35 + 0.35 * wheel.flood);
    if (wheel.flood >= 1) { wheel.flood = 0; wheel.traded = !wheel.traded; wheel.due = time + 14; }
  }
  const rush = wheel.flood ? Math.sin(wheel.flood * Math.PI) : 0;
  wheel.pace += (REST + 1.5 * rush - wheel.pace) * (1 - Math.exp(-step * 3));
  wheel.spin = (wheel.spin + wheel.pace * step) % TAU;
}

/** A row of breaking waves that run to lower x. Returns the color at a point, or -1 for the sky. A wave is 2 wide and 1 high. */
function crest(x: number, y: number): number {
  if (y > 1) return -1;
  const at = x - Math.floor(x / 2) * 2, dx = at - 0.6, dy = y - 0.54, curl = dx * dx + dy * dy;
  // A long back that rises to the top, then a lip that curls over a hollow.
  const back = dx > 0 ? 1 - 0.86 * (dx / 1.4) ** 0.8 : 0.14;
  if ((at - 0.36) ** 2 + (y - 0.4) ** 2 < 0.105) return y < 0.12 ? 2 : -1;
  if (y > back && curl > 0.212) return -1;
  if (at < 1.05 && curl > 0.085 && y > 0.22 && curl < 0.24 && dx < 0.3) return 0;
  const under = (dx > 0 ? back - y : 0.46 - Math.sqrt(curl)) * 4.6;
  return under < 0.35 ? 0 : (under - Math.floor(under)) < 0.5 ? 2 : 1;
}

interface Recipe { painted: boolean; trigrams: boolean; wild: number; trade: boolean; intro: boolean }

function createWheel(state: { wheel?: Wheel }, seed: number, { painted, trigrams, wild, trade, intro }: Recipe): Figure {
  const rest = mold(blank()), bent = blank(), noise = createNoise(seed), random = seededRandom(seed * 77);
  const seen = new Float32Array(COUNT * 6);
  const sparks = Array.from({ length: 360 }, () => [random(), random(), random(), random()] as const);
  let sheet: Plate | undefined, lit = new Uint8Array(), glow = new Float32Array();
  return {
    unit: 182, fit: 0.31, reach: 1.68, originY: 300, bounds: [99, 99, -99], front: 0, pitch: 0.3, level: 0, light: [-0.6, 0.66], idle: [0, 0],
    fps: (following) => (state.wheel && state.wheel.began >= 0 ? 30 : state.wheel?.flood ? 24 : following ? 20 : 12),
    trace({ grid, right, up, toward, pitch, light, time, room }) {
      let wheel = still();
      if (time) {
        if (!state.wheel) { state.wheel = wheel; wheel.time = time; if (intro) wheel.began = time; }
        turn((wheel = state.wheel), time, trade);
      }
      const { spin, traded, flood } = wheel, t = wheel.began >= 0 ? time - wheel.began : -1, playing = t >= 0;
      const act = playing ? stage(t, room[0]) : undefined, { points, normals } = act ? mold(bent, act) : rest;

      // It leans about half as far as the pointer asks, and wobbles a little like a coin.
      const sway = time * 0.45, calm = playing ? smooth(SLAM - 0.4, END, t) : 1;
      const yaw = Math.atan2(-toward[0], toward[2]) * 0.62 * calm + 0.13 * Math.sin(sway + 0.6), tilt = pitch * 0.8 * (playing ? 0.4 + 0.6 * calm : 1) + 0.1 * Math.cos(sway + 0.6) + (act?.tilt ?? 0);
      const lean = (yaw: number, tilt: number): [Vec, Vec, Vec] => {
        const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(tilt), sp = Math.sin(tilt);
        return [[cy, 0, sy], [sy * sp, cp, -cy * sp], [-sy * cp, sp, cy * cp]];
      };
      const [r, u, d] = lean(yaw, tilt), [or, ou, od] = lean(yaw * 1.35, tilt * 1.35);
      const cs = Math.cos(spin), ss = Math.sin(spin);
      const spun = (v: Vec): Vec => [v[0] * cs - v[1] * ss, v[0] * ss + v[1] * cs, v[2]];
      const sr = spun(r), su = spun(u), sd = spun(d);
      const rush = flood ? Math.sin(flood * Math.PI) : 0, near = act?.near ?? 0;
      const gap = playing && t < SLAM ? 0 : 0.012 + 0.012 * Math.sin(time * 0.9) + 0.07 * rush;
      for (let side = 0; side < 2; side++) {
        const flip = side ? -1 : 1;
        for (let i = 0; i < COUNT; i++) {
          const x = points[i * 3]! * flip, y = (points[i * 3 + 1]! + gap) * flip, z = points[i * 3 + 2]!, at = (i + side * COUNT) * 3;
          const depth = x * sd[0] + y * sd[1] + z * sd[2], large = near ? 1 / (1 - near * depth) : 1;
          seen[at] = (x * sr[0] + y * sr[1] + z * sr[2]) * large;
          seen[at + 1] = (x * su[0] + y * su[1] + z * su[2]) * large;
          seen[at + 2] = depth;
        }
      }
      const { depth, face, u: us, v: vs } = (sheet = plate(grid, seen, CORNERS, CORNERS.length, CORNERS.length, sheet));
      const { cols, rows, left, top, width, height } = grid, cells = cols * rows;

      const front = flood * 1.25;
      /** Whether part of a half is fire, by its distance from the eye: 0 at the eye, 1 at the tail. */
      const burns = (side: number, away: number) => (side === 0) !== traded !== (away < front);

      // Sparks and drops, one character each.
      if (lit.length !== cells) { lit = new Uint8Array(cells); glow = new Float32Array(cells); }
      lit.fill(0);
      const put = (X: number, Y: number, fire: boolean, tone: number, light: number, wide = 1) => {
        const col = Math.round((X - left) / width), row = Math.round((top - Y) / height);
        if (row < 0 || row >= rows) return;
        for (let c = Math.max(0, col); c < Math.min(cols, col + wide); c++) { lit[row * cols + c] = (fire ? FIRE : WATER) + tone; glow[row * cols + c] = light; }
      };
      if (!playing || t > SLAM) {
        // They fly up from the fire and fall from the water.
        const many = Math.round(70 * wild * (playing ? smooth(SLAM, END, t) : 1));
        for (let i = 0; i < many; i++) {
          const [a, b, c, e] = sparks[i]!, life = 2.2 + 2 * b, age = time / life + a, turns = Math.floor(age), t = age - turns, side = i & 1;
          // Where it left the rim. The wheel has turned on since.
          const back = (0.12 + 0.86 * ((c + turns * 0.618) % 1)) * Math.PI, start = side * Math.PI - back + spin - t * life * REST * 0.8;
          const fire = burns(side, Math.sqrt(Math.sin(back) ** 2 + (Math.cos(back) - EYE) ** 2) / 1.5), out = 1.02 + (0.35 + 0.5 * e) * t;
          const x = Math.sin(start) * out, y = Math.cos(start) * out, z = 0.3 * (e - 0.5) * t;
          put(x * r[0] + y * r[1] + z * r[2] + (fire ? 0.05 * Math.sin(t * 9 + a * 40) : 0), x * u[0] + y * u[1] + z * u[2] + (fire ? 0.5 * t * t : 0.24 * t - 0.75 * t * t),
            fire, t < 0.35 ? 0 : t < 0.7 ? 1 : 2, 1 - t * 0.7);
        }
      }
      if (playing) {
        const wide = Math.max(1.4, room[0]);
        for (let i = 0; i < sparks.length; i++) {
          const [a, b, c, e] = sparks[i]!, fire = (i & 1) === 0;
          if (t < BANG) {
            // Everything falls into the void.
            const from = 0.1 + a * 0.75, go = (t - from) / (BANG - from - 0.06);
            if (go <= 0 || go >= 1) continue;
            const far = (0.9 + (wide + 0.4) * b) * (1 - go ** 2.2), at = c * TAU + 3.2 * go ** 3 + spin * 0.12;
            for (let k = 0; k < 3; k++) { const back = far * (1 + 0.05 * k * go), lag = at - 0.06 * k * go; put(Math.sin(lag) * back, Math.cos(lag) * back * 0.86, fire, Math.min(2, k + (go < 0.4 ? 1 : 0)), 0.9 - 0.2 * k, go > 0.55 ? 2 : 1); }
            continue;
          }
          if (i % 6 < 2) {
            // Out of the bang, in every direction.
            const go = (t - BANG) / (0.7 + 0.9 * b);
            if (go < 1) { const far = (wide + 0.9) * (0.3 + 0.8 * e) * (1 - (1 - go) ** 2.4), at = c * TAU + 0.5 * go; put(Math.sin(at) * far, Math.cos(at) * far * 0.8, fire, go < 0.3 ? 0 : go < 0.65 ? 1 : 2, 1 - go * 0.6, go < 0.5 ? 2 : 1); }
          } else if (i % 6 < 5) {
            // Shed by the comets on their way.
            const born = BANG + 0.15 + a * (SLAM - BANG - 0.2), life = 0.5 + 0.7 * b, go = (t - born) / life;
            if (go <= 0 || go >= 1) continue;
            const along = 0.75 * c, then = stage(born, room[0]), [far, back] = SPINE[Math.floor(along * ALONG)]!;
            const at = whirl(born) + ((i & 1) ? Math.PI : 0) - back * then.stretch + 0.25 * go, out = far * then.size + then.out(along) + (e - 0.3) * 0.7 * go;
            const x = Math.sin(at) * out, y = Math.cos(at) * out, z = (b - 0.5) * 0.7 * go, large = 1 / (1 - near * (x * d[0] + y * d[1] + z * d[2]));
            put((x * r[0] + y * r[1] + z * r[2]) * large, (x * u[0] + y * u[1] + z * u[2] + (fire ? 0.25 : -0.3) * go * go) * large, fire, go < 0.3 ? 0 : go < 0.65 ? 1 : 2, 1 - go * 0.6, go < 0.4 ? 2 : 1);
          } else {
            // Splashed out as the two meet.
            const go = (t - SLAM) / (0.6 + 0.8 * b);
            if (go > 0 && go < 1) { const at = c * TAU + 0.7 * go, far = 1 + (wide - 0.4) * (0.25 + 0.85 * e) * (1 - (1 - go) ** 2.2); put(Math.sin(at) * far, Math.cos(at) * far * 0.9, Math.sin(at - spin) < 0, go < 0.35 ? 0 : go < 0.7 ? 1 : 2, 1 - go * 0.6, go < 0.5 ? 2 : 1); }
          }
        }
      }
      // Two waves of light cross the page: one from the bang, and one as the halves meet.
      const shocks = playing ? [t - BANG, t - SLAM].flatMap((after, i) => (after > 0 && after < 1.25 ? [{ far: (i ? 0.9 : 0) + (room[0] + 1.6) * (1 - (1 - after / 1.25) ** 2), thick: (i ? 0.2 : 0.3) * (1 - after / 1.25) ** 0.8, split: i > 0 }] : [])) : [];
      const dot = playing && t > FALL - 0.25 && t < BANG + 0.3 ? 0.05 + 0.03 * Math.sin(t * 40) * smooth(FALL, BANG, t) + 0.5 * smooth(BANG - 0.03, BANG + 0.1, t) * (1 - smooth(BANG + 0.1, BANG + 0.3, t)) : 0;

      // With large characters the lines grow and the trigrams stand upright, so they can still be read.
      const coarse = clamp((height * 2.6) / PITCH, 1, 1.6), inner = INNER - (coarse - 1) * 0.26, step = PITCH * coarse, thin = 0.034 * coarse;
      // Read the wheel once for every place around it.
      const places = trigrams ? Array.from({ length: 8 }, (_, k) => {
        const past = ((k - (spin / TAU) * 8) % 8 + 8) % 8, from = Math.floor(past), share = smooth(0.38, 0.62, past - from);
        const angle = (past / 8) * TAU, sx = Math.sin(angle), sy = Math.cos(angle), side = sx < 0 ? 0 : 1;
        const away = Math.sqrt(sx * sx + (sy - (side ? -EYE : EYE)) ** 2) / 1.5;
        const turned = flood ? smooth(-0.06, 0.06, front - away) : 0, other = traded ? 1 - turned : turned;
        const bars = LINES.map((line, i) => {
          const solid = line[from]! * (1 - share) + line[(from + 1) % 8]! * share;
          // In the intro they land one line at a time, clockwise from heaven. At the start they are swept away.
          const land = playing ? (t < BANG ? 1 - smooth(0.05 + k * 0.03, 0.4 + k * 0.03, t) : smooth(0, 0.26, t - SLAM - 0.45 - k * 0.12 - i * 0.05)) : 1;
          return { gap: 0.045 * coarse * (1 - (solid * (1 - other) + (1 - solid) * other)), land };
        });
        const px = Math.sin((k / 8) * TAU), py = Math.cos((k / 8) * TAU), upright = coarse > 1.15;
        return { x: px * (inner + step), y: py * (inner + step), ux: upright ? 0 : px, uy: upright ? 1 : py, bars, fire: burns(side, away) };
      }) : [];

      const at = (cell: number, col: number) => (col < 0 || col >= cols || cell < 0 || cell >= cells ? -99 : depth[cell]!);
      // The light on the page, and where to look for a shadow: columns over, cells up and how high the light is there.
      const [E, F, G] = [right, up, toward].map((v) => v[0] * light[0] + v[1] * light[1] + v[2] * light[2]) as [number, number, number];
      const shadow = [1, 2, 3, 4, 5].flatMap((i) => {
        const far = 0.05 * i ** 1.4;
        return [Math.round((E * far) / width), -Math.round((F * far) / height) * cols, G * far];
      });
      const glint = unit([E, F, G + 1]);
      const reach = wild * (act?.wild ?? 1);
      const eyes = [0, 1].map((side) => (playing ? (t < BANG ? 1 : smooth(0, 0.3, t - SLAM - 0.2 - side * 0.28) * (1 + 0.5 * Math.sin(clamp((t - SLAM - 0.3 - side * 0.28) / 0.35, 0, 1) * Math.PI))) : flood ? smooth(0.62, 0.98, flood) || (flood < 0.2 ? 1 : 0) : 1) * PUPIL * (0.7 + 0.3 * coarse));

      const paint = (sample: Sample, fire: boolean, tone: number, light: number) => {
        // In ink alone, fire is the bare paper and water the ink.
        sample.part = (fire ? FIRE : WATER) + tone;
        sample.light = painted ? light : fire ? 0.64 + 0.3 * light - 0.13 * tone : 0.55 * light - 0.14 * tone + 0.08;
        sample.aside = !fire;
        return true;
      };

      return (X, Y, sample, cell) => {
        const z = depth[cell]!, col = cell % cols;

        // The trigrams float on a sheet that leans further than the wheel, so it passes over one side and under the other.
        if (trigrams) {
          const k = -(X * or[2] + Y * ou[2]) / od[2];
          if (k > z) {
            const px = X * or[0] + Y * ou[0] + k * od[0], py = X * or[1] + Y * ou[1] + k * od[1], far = px * px + py * py;
            if (far > 1.2 && far < 4.4) {
              const place = places[Math.round((Math.atan2(px, py) / TAU) * 8 + 8) % 8]!;
              const dx = px - place.x, dy = py - place.y, out = dx * place.ux + dy * place.uy + step, side = Math.abs(dx * place.uy - dy * place.ux);
              for (let line = 0; line < 3; line++) {
                const { gap, land } = place.bars[line]!;
                if (land <= 0 || side < gap || side > 0.2 * land + 0.12 * land * (1 - land) * 4 || Math.abs(out - line * step - 0.35 * (1 - land)) > thin + 0.03 * (1 - land)) continue;
                sample.part = land < 0.9 ? FIRE : RING;
                sample.light = painted ? 0.78 : 0.2;
                sample.aside = !place.fire;
                return true;
              }
            }
          }
        }

        if (dot) {
          const far = Math.sqrt(X * X + Y * Y);
          if (far < dot) return paint(sample, true, far < dot * 0.75 ? 0 : 1, 1);
        }

        if (z > -90) {
          const t = face[cell]!, a = CORNERS[t]!, b = CORNERS[t + 1]!, c = CORNERS[t + 2]!, p = us[cell]!, q = vs[cell]!, o = 1 - p - q;
          const side = a >= COUNT ? 1 : 0, flip = side ? -1 : 1, i = (a - side * COUNT) * 3, j = (b - side * COUNT) * 3, k = (c - side * COUNT) * 3;
          // Where it is on the half at rest, however it is bent now.
          const at0 = rest.points, x = at0[i]! * p + at0[j]! * q + at0[k]! * o, y = at0[i + 1]! * p + at0[j + 1]! * q + at0[k + 1]! * o, h = at0[i + 2]! * p + at0[j + 2]! * q + at0[k + 2]! * o;
          let mx = normals[i]! * p + normals[j]! * q + normals[k]! * o, my = normals[i + 1]! * p + normals[j + 1]! * q + normals[k + 1]! * o, mz = normals[i + 2]! * p + normals[j + 2]! * q + normals[k + 2]! * o;
          const ey = y - EYE, close = Math.sqrt(x * x + ey * ey), away = close / 1.5;
          let fire = burns(side, flood ? away + (noise(x * 5 + 9, y * 5 - time * 0.6) - 0.5) * 0.12 : away);

          // The eye: a bead of the other half. After a flood a new one opens.
          const size = eyes[side]!, eye = h > 0 && close < size, rim = close / size;
          if (eye) {
            fire = burns(side, 0) === (flood > 0 && flood < 0.2);
            mx = x / size; my = ey / size; mz = Math.sqrt(1 - rim * rim);
          }
          const n = 1 / (Math.sqrt(mx * mx + my * my + mz * mz) || 1);
          mx *= n * flip; my *= n * flip; mz *= n;
          const nx = mx * sr[0] + my * sr[1] + mz * sr[2], ny = mx * su[0] + my * su[1] + mz * su[2], nz = Math.max(0, mx * sd[0] + my * sd[1] + mz * sd[2]);
          let diffuse = Math.max(0, nx * E + ny * F + nz * G);
          for (let s = 0; s < 15 && diffuse > 0.05; s += 3) {
            const gap = at(cell + shadow[s + 1]! + shadow[s]!, col + shadow[s]!) - z - shadow[s + 2]!;
            if (gap > 0.03 && gap < 0.9) { diffuse *= 0.4; break; }
          }
          const edge = z + 0.09;
          const behind = at(cell + 1, col + 1) > edge || at(cell - 1, col - 1) > edge || at(cell + cols, col) > edge || at(cell - cols, col) > edge ? 1 : 0;
          const shine = Math.max(0, nx * glint[0] + ny * glint[1] + nz * glint[2]) ** 26;
          if (eye) return fire ? paint(sample, true, rim < 0.6 ? 0 : 1, 1 - 0.35 * rim) : paint(sample, false, shine > 0.35 ? 0 : 2, 0.35 + 0.4 * diffuse + shine);

          // It streams from the head to the tail.
          const across = Math.sqrt(x * x + y * y), surf = flood ? smooth(0.1, 0, Math.abs(away - front)) : 0;
          if (fire) {
            const lick = noise(across * 9 + 3, away * 7 - time * 1.7) * 0.62 + noise(across * 19, away * 15 - time * 3) * 0.38;
            const heat = 0.82 - away * 0.85 + (lick - 0.5) * 1.3 + 0.5 * (diffuse - 0.35) + surf * 0.6 - behind * 0.4;
            // On bare paper it needs an outline.
            return paint(sample, true, heat > 0.72 ? 0 : heat > 0.26 ? 1 : 2, painted ? clamp(0.44 + 0.42 * diffuse + 0.16 * heat - 0.4 * behind, 0, 1) : (nz < 0.42 ? -0.9 : 0.3) + 0.6 * diffuse + 0.3 * heat);
          }
          // Bands of current, the way a woodblock draws a wave.
          const bend = noise(away * 5 - time * 0.5, across * 3 + 20) * 1.35 + 0.18 * Math.sin(away * 16 - time * 2.4);
          const band = across * 6.5 + bend, line = band - Math.floor(band);
          const foam = noise(across * 12 + 5, away * 11 - time * 0.9) + 0.35 * noise(across * 30, away * 30 - time * 1.4);
          const tone = surf > 0.3 || shine > 0.6 || (line < 0.2 && foam > 0.72) ? 0 : line < 0.22 + 0.5 * diffuse ? 1 : 2;
          return paint(sample, false, tone, clamp(0.4 + 0.5 * diffuse + 0.5 * shine - 0.3 * behind, 0, 1));
        }

        if (lit[cell]) {
          const part = lit[cell]!;
          return paint(sample, part < WATER, part < WATER ? part - FIRE : part - WATER, glow[cell]!);
        }

        // Flames and waves come off the rim, on the sheet the wheel turns in.
        if (reach) {
          const k = (-0.12 - X * r[2] - Y * u[2]) / d[2];
          const px = X * r[0] + Y * u[0] + k * d[0], py = X * r[1] + Y * u[1] + k * d[1], off = Math.sqrt(px * px + py * py) / (act?.size || 1) - 0.985;
          if (off < 0.62 * reach && off > -0.4) {
            // The angle behind the head, for the half this part of the rim belongs to.
            const angle = (((spin - Math.atan2(px, py)) % TAU) + TAU) % TAU, side = angle < Math.PI ? 0 : 1, back = side ? angle - Math.PI : angle;
            const away = Math.sqrt(Math.sin(back) ** 2 + (Math.cos(back) - EYE) ** 2) / 1.5, high = Math.max(0, off);
            const full = smooth(0, 0.9, back) * (1 - 0.6 * smooth(2.5, Math.PI, back));
            if (burns(side, away)) {
              const tall = 0.62 * reach * (0.2 + 0.8 * full), rise = high / tall, slant = back - high * 1.7;
              const lick = noise(slant * 6.5 + side * 17, high * 5 - time * 2.2) * 0.72 + noise(slant * 15, high * 11 - time * 4.2) * 0.28;
              const heat = 1.75 * lick - 0.12 - rise * (1.05 + 0.4 * rise);
              if (heat > 0.12) return paint(sample, true, heat > 0.78 ? 0 : heat > 0.42 ? 1 : 2, painted || heat > 0.42 ? clamp(0.55 + 0.35 * heat, 0, 1) : heat - 0.4);
            } else {
              const found = crest(back * 3.2 + time * 0.3, high / (0.4 * reach * (0.3 + 0.7 * full)));
              if (found >= 0) return paint(sample, false, found, [0.95, 0.62, 0.45][found]!);
            }
          }
        }

        for (const { far, thick, split } of shocks) {
          const from = Math.sqrt(X * X + Y * Y), off = far - from;
          if (off < 0 || off > thick * 4) continue;
          const angle = Math.atan2(X, Y), torn = noise(angle * 14 + 40, off * 9 + 3);
          if (off / (thick * 4) > torn * 0.95 + 0.06) continue;
          const fire = split ? Math.sin(angle - spin) < 0 : torn > 0.5;
          return paint(sample, fire, off < thick * 0.7 ? 0 : off < thick * 1.8 ? 1 : 2, 0.95 - off / (thick * 6));
        }
        return false;
      };
    },
  };
}

/*
 * Yin and yang written in your own words: water and fire, each chasing the
 * other's tail inside a ring of trigrams. With `interactive` it leans toward
 * the pointer, and a press makes each eye flood its half until the two have
 * traded places.
 *   <AsciiYinYang interactive color="#0a0914" background="#0b0a15" yang={["#ffe9a0", "#ff8432", "#cf2f27"]} yin={["#f2f9ff", "#4a9ce0", "#1c4a96"]} ring="#d6b06a" className="h-dvh" />
 */
export function AsciiYinYang({
  yangText, yinText, yang, yin, ring, trigrams = true, wild = 0.7, trade = true, intro = true, rows = 104, text, onPointerDown, ...props
}: AsciiYinYangProps) {
  const seed = props.seed ?? 1, reach = clamp(wild, 0, 1);
  // It keeps turning from where it is when a setting changes.
  const [state] = React.useState<{ wheel?: Wheel }>(() => ({}));
  const painted = Boolean(yang?.length || yin?.length || props.body !== undefined);
  const figure = React.useMemo(() => createWheel(state, seed, { painted, trigrams, wild: reach, trade, intro }), [state, seed, painted, trigrams, reach, trade, intro]);
  const three = (colors: readonly ShaderColor[] = []) => [0, 1, 2].map((i) => colors[Math.min(i, colors.length - 1)]);
  return (
    <AsciiFigure {...props} rows={rows} name="ascii-yin-yang" notes={YANG_NOTES} angle={0} figure={figure} parts={[...three(yang), ...three(yin), ring]}
      text={yangText ?? text} asides={yinText ?? text ?? YIN_NOTES}
      onPointerDown={(event) => { onPointerDown?.(event); if (props.interactive && state.wheel) state.wheel.pressed = true; }} />
  );
}
