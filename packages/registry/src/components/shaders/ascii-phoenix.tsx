"use client";

import * as React from "react";
import { AsciiFigure, type AsciiFigureProps, clamp, type Figure, type Sample, smooth } from "@/registry/lib/ascii-figure";
import { type Plate, plate } from "@/registry/lib/ascii-mesh";
import { PHOENIX } from "@/registry/lib/phoenix-model";
import { ASHES, type Bird, BLAZE, BREAK, COOL, createShape, fly, glance, hatch, pose, STIR } from "@/registry/lib/phoenix";
import { seededRandom, type ShaderColor } from "@/registry/lib/shader";

export interface AsciiPhoenixProps extends AsciiFigureProps {
  /** Colors of its feathers over the one of its body, from dark to bright: up to four. Leave them out to show the feathers in shade alone. */
  feathers?: readonly ShaderColor[];
  /** Colors of the fire, from its heart out: flame and fire. */
  fire?: readonly ShaderColor[];
  /** Color of the ashes and the logs. */
  ash?: ShaderColor;
  /** The logs it burns on, at the bottom of the page. */
  pyre?: boolean;
  /** Let it fly, or sit on its pyre. When this changes, it lands or takes off. */
  state?: "flying" | "idle";
  /** How lively it is, 0 to 1: its speed, its wingbeats, and how much it does while it sits. */
  spirit?: number;
  /** Let it burn to ashes and rise again when pressed, and now and then on its own. */
  rebirth?: boolean;
  /** Open with a rebirth. */
  intro?: boolean;
}

const NOTES = [
  "What burns is only the old song.", "Begin again, brighter.", "The nest was made of cinnamon.", "Ash is a kind of seed.",
  "It has died before and did not mind.", "Every feather is a match.", "Five hundred years is a short night.", "Rise first, explain later.",
  "The fire knows your name.", "Nothing is wasted in a flame.", "Look for it in the east.", "It sings when the kindling sings.",
  "Leave the ashes room to breathe.", "Even the smoke has wings.", "Once more, from the embers.",
].join("  ");

/** Colors, as `sample.part` counts them. The body is 0, and its feathers go up to 4. */
const FLAME = 5, FIRE = 6, ASH = 7;
/** How bright a feather has to be for each of the four colors, 0 to 15. */
const STEPS = [2.4, 5.4, 9, 12.3] as const;

const GRAIN = PHOENIX.grain;
/** Size of the logs next to the phoenix. */
const HEARTH = 1.35;

/** Smooth noise from a small tile, 0 to 1. Its size has to be a power of two. */
const TILE = 64;
function createNoise() {
  const random = seededRandom(4021), tile = Float32Array.from({ length: TILE * TILE }, random);
  return (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), p = x - i, q = y - j, u = p * p * (3 - 2 * p), v = q * q * (3 - 2 * q);
    const a = i & (TILE - 1), b = (i + 1) & (TILE - 1), c = (j & (TILE - 1)) * TILE, d = ((j + 1) & (TILE - 1)) * TILE;
    const top = tile[c + a]!, low = tile[d + a]!;
    return (top + (tile[c + b]! - top) * u) * (1 - v) + (low + (tile[d + b]! - low) * u) * v;
  };
}

/** An ember, a flake of ash, or a tongue of fire. */
interface Mote { x: number; y: number; vx: number; vy: number; age: number; life: number; ash: boolean; wide?: boolean }
interface Flight { bird?: Bird; motes: Mote[]; random: () => number }

/** How fast the fire spreads from the heart, and how far behind it the feathers fall apart. */
const SPREAD = 3.3, CHAR = 1.5;

interface Recipe { painted: boolean; colored: boolean; pyre: boolean; idle: boolean; spirit: number; rebirth: boolean; intro: boolean }

function createPhoenix(state: Flight, { painted, colored, pyre, idle, spirit, rebirth, intro }: Recipe): Figure {
  const shape = createShape(), noise = createNoise(), logs = shape.pictures[3]!;
  // Its seat is where the logs are under its feet.
  let seat = 0;
  if (pyre) for (let up = 0; up < logs.rows; up++) if (glance(logs, 0.4 / HEARTH, logs.top - (logs.rows - up - 0.5) * GRAIN) && glance(logs, -0.4 / HEARTH, logs.top - (logs.rows - up - 0.5) * GRAIN)) seat = (up + 1) * GRAIN * HEARTH;
  let sheet: Plate | undefined, lit = new Uint8Array(), glow = new Float32Array();
  return {
    unit: 66, fit: 0.125, reach: 5, originY: 300, bounds: [99, 99, -99], front: 0, pitch: 0, light: [-0.5, 0.75], idle: [0, 0], roams: true,
    fps(following) {
      const { bird } = state;
      return bird && (bird.lit >= 0 || !["fly", "sit"].includes(bird.mode) || (bird.mode === "sit" && bird.act !== "" && bird.time < bird.next - 0.6)) ? 30 : following ? 24 : 18;
    },
    trace({ grid, room, light, time, pointer }) {
      const { cols, rows, left, top, width, height } = grid, cells = cols * rows;
      let bird: Bird, step = 0;
      if (!time) bird = hatch({ room, idle, seat });
      else {
        if (!state.bird) { state.bird = hatch({ room, idle, seat }); state.bird.time = time; if (intro) state.bird.lit = time + 0.3; }
        bird = state.bird;
        step = clamp(time - bird.time, 0, 0.4);
        fly(bird, time, { room, pointer, spirit, rebirth, idle, seat });
      }
      const t = bird.lit < 0 ? -1 : time - bird.lit, burning = t >= 0 && t < ASHES, gone = t >= ASHES && t < BLAZE + 0.25, reborn = t >= BLAZE + 0.25;
      pose(shape, bird);
      const { rest, points, normals, corners, view, pictures, heart } = shape;
      const { depth, face, u: us, v: vs } = (sheet = plate(grid, points, corners, gone ? 0 : corners.length, shape.thin, sheet));
      const floor = -room[1];

      // Embers rise from the feathers, and ashes fall from them.
      const { motes, random } = state;
      if (step) {
        const spawn = (ash: boolean, where: (x: number, y: number) => boolean) => {
          const v = corners[Math.floor(random() * corners.length)]! * 3, x = points[v]!, y = points[v + 1]!;
          if (!where(x, y)) return;
          motes.push(ash
            ? { x, y, vx: (random() - 0.5) * 0.5, vy: 0.1 - random() * 0.4, age: 0, life: 9, ash }
            : { x, y, vx: (random() - 0.5) * 0.4 + bird.going[0] * 0.2, vy: 0.3 + random() * 0.5, age: 0, life: 0.6 + random() * 1.1, ash });
        };
        if (t < 0) {
          for (let i = random() + step * (12 + 16 * spirit); i > 1; i--) spawn(false, (x, y) => Math.abs(x - heart[0]) > 1.4 || y < heart[1] - 1.6);
          if (pyre) for (let i = random() + step * 5; i > 1; i--) motes.push({ x: (random() - 0.5) * 1.8, y: floor + 0.5 + random() * 0.4, vx: 0, vy: 0.5 + random() * 0.6, age: 0, life: 0.8 + random() * 1.4, ash: false });
        }
        // Wings and feet stir up the ashes, and its cry is made of fire.
        if (bird.gust) for (let i = 0; i < 130; i++) {
          const a = random() * Math.PI, fast = 1 + random() * 3.4, ash = random() < 0.62;
          motes.push({ x: (random() - 0.5) * 2, y: floor + seat * (0.4 + random() * 0.6), vx: Math.cos(a) * fast * 1.7, vy: Math.sin(a) * fast * (ash ? 0.9 : 1), age: 0, life: 0.5 + random() * 1.1, ash });
        }
        if (bird.cry > 0.4) for (let i = 0; i < step * 520; i++) {
          const at = shape.beak * 3, away = Math.sin(bird.head[0] + bird.face * 0.42), a = random() - 0.5;
          motes.push({ x: points[at]! + a * 0.15, y: points[at + 1]!, vx: away * (2.6 + random() * 3.4) + a, vy: 1.8 + random() * 2.8 + a, age: 0, life: 0.35 + random() * 0.75, ash: false, wide: true });
        }
        if (burning) {
          const edge = t * SPREAD, far = (x: number, y: number) => Math.sqrt((x - heart[0]) ** 2 + (y - heart[1]) ** 2) - edge;
          for (let i = 0; i < step * 420; i++) spawn(false, (x, y) => Math.abs(far(x, y) + 0.4) < 0.5);
          for (let i = 0; i < step * 900; i++) spawn(true, (x, y) => Math.abs(far(x, y) + CHAR + 0.3) < 0.6);
        }
        if (t > BLAZE - 0.3 && t < BREAK + 0.8) for (let i = random() + step * 130; i > 1; i--) motes.push({ x: (random() - 0.5) * 1.6, y: floor + random() * 1.5, vx: (random() - 0.5) * 1.4, vy: 2 + random() * 3.4, age: 0, life: 0.7 + random() * 0.9, ash: false });
        if (t >= BREAK && t - step < BREAK) for (let i = 0; i < 190; i++) {
          const a = random() * Math.PI * 2, fast = 2 + random() * 6;
          motes.push({ x: bird.at[0], y: bird.at[1], vx: Math.cos(a) * fast, vy: Math.sin(a) * fast, age: 0, life: 0.5 + random() * 1.1, ash: false });
        }
        for (let i = motes.length - 1; i >= 0; i--) {
          const mote = motes[i]!, swirl = noise(mote.x * 1.3 + 9, mote.y * 1.3 - time * 0.4) - 0.5;
          mote.age += step;
          if (mote.ash) {
            mote.vx += (swirl * 5 - mote.x * 1.1 - mote.vx * 1.6) * step;
            mote.vy += (-2.9 - mote.vy * 1.15) * step;
          } else {
            mote.vx += (swirl * 5 - mote.vx * 1.3) * step;
            mote.vy += (0.9 - mote.vy * 1.1) * step;
          }
          mote.x += mote.vx * step; mote.y += mote.vy * step;
          if (mote.age > mote.life || mote.y < floor + 0.05 || (mote.ash && t > STIR)) { motes[i] = motes[motes.length - 1]!; motes.pop(); }
        }
        if (motes.length > 900) motes.length = 900;
      }
      if (lit.length !== cells) { lit = new Uint8Array(cells); glow = new Float32Array(cells); }
      lit.fill(0);
      for (const { x, y, age, life, ash, wide } of motes) {
        const col = Math.round((x - left) / width), row = Math.round((top - y) / height), cell = row * cols + col;
        if (col < 0 || col >= cols || row < 0 || row >= rows) continue;
        for (const near of wide && age < life * 0.6 && row && col ? [cell, cell - 1, cell - cols] : [cell]) {
          lit[near] = ash ? ASH : FLAME;
          glow[near] = ash ? 0.6 : 1 - 0.6 * (age / life);
        }
      }

      // The heap of ash, with embers that beat like a heart, and the fire that rises out of it.
      const heap = t < 0 ? 0 : 0.92 * smooth(0.75, 2.1, t) * (1 - smooth(BREAK + 0.2, COOL - 0.6, t));
      const beat = t < 0 ? 0 : 0.35 + 0.65 * Math.max(0, Math.sin((t - ASHES) * 5.4)) ** 3 + smooth(STIR, BLAZE, t);
      const blaze = t < 0 ? 0 : smooth(BLAZE - 0.35, BLAZE + 0.35, t) * (1 - smooth(BREAK + 0.1, BREAK + 1.05, t)), tall = t < 0 ? 0 : 0.5 + (room[1] * 2 + 1) * smooth(BLAZE - 0.35, BREAK - 0.1, t);
      const shock = t - BREAK, ring = shock > 0 && shock < 1.1 ? 0.6 + (room[0] + 3) * (1 - (1 - shock / 1.1) ** 2) : 0;
      const cooled = reborn ? Math.max(0, t - BREAK - 0.15) * 3.1 : 99;
      // The logs smoulder, and catch fire with the phoenix.
      const coals = t < 0 ? 0.32 + 0.12 * Math.sin(time * 1.7) : 0.35 + 0.65 * smooth(0.6, 1.6, t) * (1 - smooth(BREAK + 0.6, COOL, t));

      const at = (cell: number, col: number) => (col < 0 || col >= cols || cell < 0 || cell >= cells ? -99 : depth[cell]!);
      const paint = (sample: Sample, part: number, shade: number) => {
        sample.part = part;
        sample.light = clamp(shade, 0, 1);
        return true;
      };
      const burn = (sample: Sample, heat: number) => paint(sample, heat > 0.62 ? FLAME : FIRE, painted ? 0.6 + 0.4 * heat : heat > 0.62 ? 0.74 : 0.3);

      return (X, Y, sample, cell) => {
        const z = depth[cell]!, col = cell % cols;
        if (z < -90) return beyond(sample, cell, X, Y);
        const f = face[cell]!, a = corners[f]! * 3, b = corners[f + 1]! * 3, c = corners[f + 2]! * 3, p = us[cell]!, q = vs[cell]!, r = 1 - p - q;

        // How the fire has treated this part.
        let hot = 0;
        if (burning || cooled < 9) {
          const far = Math.sqrt((X - heart[0]) ** 2 + (Y - heart[1]) ** 2), rough = noise(X * 3.1 + 20, Y * 3.1 - time * 1.4);
          if (burning) {
            const since = t * SPREAD - far + (rough - 0.5) * 0.9;
            if (since > CHAR && noise(X * 7 + 3, Y * 7) < (since - CHAR) * 0.95) return beyond(sample, cell, X, Y);
            if (since > CHAR * 0.72) return paint(sample, rough > 0.66 ? FIRE : ASH, 0.45 + 0.3 * rough);
            hot = smooth(0, 0.25, since) * (1.15 - 0.4 * (since / CHAR));
          } else hot = smooth(-0.2, 0.8, far + (rough - 0.5) * 1.2 - cooled);
        }

        const x = rest[a]! * p + rest[b]! * q + rest[c]! * r, y = rest[a + 1]! * p + rest[b + 1]! * q + rest[c + 1]! * r;
        const nx = normals[a]! * p + normals[b]! * q + normals[c]! * r, ny = normals[a + 1]! * p + normals[b + 1]! * q + normals[c + 1]! * r, nz = normals[a + 2]! * p + normals[b + 2]! * q + normals[c + 2]! * r;
        const n = (nz < 0 ? -1 : 1) / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1), diffuse = Math.max(0, (nx * light[0] + ny * light[1] + nz * light[2]) * n);
        // Its feathers, from the pictures. A letter covers two places.
        const side = view[f / 3]!, picture = pictures[side]!, u = side === 1 ? -(rest[a + 2]! * p + rest[b + 2]! * q + rest[c + 2]! * r) : side ? x : Math.abs(x);
        const over = glance(picture, u, y + height * 0.25) || glance(picture, u, y);
        if (!over && side > 1) return beyond(sample, cell, X, Y);
        const under = glance(picture, u, y - height * 0.25) || over;
        const bright = ((over >> 4) + (under >> 4)) / 2, ink = ((over & 15) + (under & 15)) / 26;
        // White-hot, but still made of feathers.
        if (hot > 0.35) return burn(sample, hot * (0.02 + 0.36 * noise(X * 5 + 7, Y * 5 - time * 3) + 0.82 * ink) + 0.05);
        const edge = z + 0.22, behind = at(cell + 1, col + 1) > edge || at(cell - 1, col - 1) > edge || at(cell - cols, col) > edge || at(cell + cols, col) > edge ? 1 : 0;
        let part = 0;
        while (part < 4 && bright > STEPS[part]!) part++;
        let shade = ink * (0.72 + 0.5 * diffuse) * (1 - 0.45 * behind) * 1.16;
        if (!colored) shade *= 0.5 + 0.5 * (bright / 12);
        return paint(sample, part, painted ? shade : Math.min(0.92, shade));
      };

      /** What is behind the phoenix. */
      function beyond(sample: Sample, cell: number, X: number, Y: number) {
        if (lit[cell]) return lit[cell] === ASH ? paint(sample, ASH, 0.5) : burn(sample, glow[cell]!);
        const up = Y - floor;
        if (heap > 0) {
          const high = heap * Math.exp(-((X / 1.35) ** 2)) * (0.86 + 0.28 * noise(X * 4 + 5, 3)) - 0.14;
          if (up < high && Math.abs(X) < 3.2) {
            const ember = noise(X * 5 + 3, Y * 6 + 1) * 0.75 + noise(X * 11, Y * 13 - time * 0.5) * 0.25, deep = 1 - up / high;
            if (ember > 0.98 - 0.5 * beat * (0.45 + 0.55 * deep) * Math.exp(-((X / 1.25) ** 2))) return burn(sample, 0.25 + 0.6 * beat * ember);
            return paint(sample, ASH, 0.35 + 0.4 * noise(X * 9, Y * 9) + 0.2 * (1 - deep));
          }
        }
        if (blaze > 0 && up < tall) {
          const rise = up / tall, wide = (0.68 + 0.8 * Math.exp(-up * 1.2) + 0.6 * rise) * (0.5 + 0.5 * blaze);
          const curl = noise(X * 2.6 + 11, Y * 1.5 - time * 6.5) * 0.62 + noise(X * 6 + 3, Y * 3.4 - time * 10) * 0.38;
          const heat = (1 - (Math.abs(X + 0.16 * Math.sin(Y * 2.2 - time * 7)) / wide) ** 1.6) * 0.95 + (curl - 0.5) * 1.5 - rise ** 3 * 0.7 - (1 - blaze) * 1.1;
          if (heat > 0.2) return burn(sample, heat);
        }
        const log = pyre && glance(logs, X / HEARTH, up / HEARTH + logs.top - logs.rows * GRAIN);
        if (log) {
          const shade = (log & 15) / 13, ember = noise(X * 6 + 3, Y * 7 + 1) * 0.7 + noise(X * 12, Y * 14 - time * 0.6) * 0.3;
          // Embers glow in the gaps between the logs.
          if (ember > 0.86 - 0.5 * coals + 0.5 * shade) return burn(sample, 0.2 + 0.7 * coals * ember);
          return paint(sample, ASH, 0.1 + 0.8 * shade);
        }
        if (ring) {
          const far = Math.sqrt((X - bird.at[0]) ** 2 + (Y - bird.at[1]) ** 2), off = ring - far, thick = 0.9 * (1 - shock / 1.1) ** 0.8;
          if (off > 0 && off < thick && off / thick < noise(Math.atan2(X - bird.at[0], Y - bird.at[1]) * 12 + 40, off * 6 + 3) * 0.95 + 0.1) return burn(sample, 1 - off / thick);
        }
        return false;
      }
    },
  };
}

/*
 * A phoenix written in your own words. It soars over the logs of its pyre, and
 * with `interactive` it comes to hover at the pointer. A press burns it down to
 * a heap of ash that it rises from again. Change `state` to "idle" and it flies
 * around, lands and sits on the logs. Change it back and it leaps off.
 *   <AsciiPhoenix interactive state={resting ? "idle" : "flying"} color="#1c0709" background="#150a14" body="#8f1626" feathers={["#d8322c", "#f47a2a", "#ffbe46", "#ffedb8"]} fire={["#fff0b0", "#ff8a2b"]} ash="#6f5f68" className="h-dvh" />
 */
export function AsciiPhoenix({
  feathers, fire, ash, pyre = true, state: mood = "flying", spirit = 0.5, rebirth = true, intro = true, rows = 104, onPointerDown, ...props
}: AsciiPhoenixProps) {
  const life = clamp(spirit, 0, 1);
  // It keeps flying from where it is when a setting changes.
  const [state] = React.useState<Flight>(() => ({ motes: [], random: seededRandom(77) }));
  const painted = props.body !== undefined, colored = !!feathers?.length, idle = mood === "idle";
  const figure = React.useMemo(() => createPhoenix(state, { painted, colored, pyre, idle, spirit: life, rebirth, intro }), [state, painted, colored, pyre, idle, life, rebirth, intro]);
  return (
    <AsciiFigure {...props} rows={rows} name="ascii-phoenix" notes={NOTES} angle={0} figure={figure}
      parts={[...[0, 1, 2, 3].map((i) => feathers?.[Math.min(i, feathers.length - 1)]), fire?.[0], fire?.[1] ?? fire?.[0], ash]}
      onPointerDown={(event) => { onPointerDown?.(event); if (props.interactive && state.bird) state.bird.pressed = true; }} />
  );
}
