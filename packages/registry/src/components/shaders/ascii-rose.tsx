"use client";

import * as React from "react";
import { AsciiFigure, type AsciiFigureProps, clamp, type Figure, smooth, type Vec } from "@/registry/lib/ascii-figure";
import { cross, type Hit, look, unit } from "@/registry/lib/ascii-mesh";
import { seededRandom, type ShaderColor } from "@/registry/lib/shader";

export interface AsciiRoseProps extends AsciiFigureProps {
  /** How far the flower is open, from 0 (a bud) to 1. */
  bloom?: number;
  /** Color where the petals curl over. Leave it out to keep them in one color. */
  rim?: ShaderColor;
  /** Color of the stem and leaves. Leave it out to give them the color of the petals. */
  leaves?: ShaderColor;
  /** Where the turn starts, in degrees. At 0 the flower leans toward you and at 180 away. */
  angle?: number;
  /** How far the flower closes and opens again on its own, 0 to 1. */
  activity?: number;
}

const NOTES = [
  "Cut the stems at a slant.", "Loves me, loves me not.", "Thorns are just boundaries.",
  "Press one between pages 40 and 41.", "Water the roots, not the leaves.", "She kept the ribbon, not the vase.",
  "Prune in February, forgive by June.", "Every bud is a small promise.", "Plant garlic beside it.",
  "The bees were here before us.", "Leave the gate open for the evening.", "It smells like the old house.",
  "A dozen says too much. Send one.", "Wait for the second bloom.", "Change the water on Thursday.",
  "Dig a hole twice as wide.", "The garden remembers who came.", "Let it open on its own time.",
].join("  ");

/*
 * A rose, modelled petal by petal: y points up the stem and z to the side the
 * flower leans toward. Each petal is a strip of triangles that follows a line
 * out from the center, first cupped, then curling over at the rim. Opening the
 * flower only changes the angles of those lines, so the mesh is bent again
 * every frame and looked up once per character.
 */
const PETALS = 22;
/** Steps across a petal and from its base to its rim. */
const WIDE = 10, LONG = 12;
const PETAL = 0, RIM = 1, LEAF = 2;
/** Where the flower sits on the stem, and how far it leans over, in radians. */
const NECK = -0.5, LEAN = 0.3;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

const mix = (from: number, to: number, t: number) => from + (to - from) * t;

interface Petal {
  /** 0 in the middle of the flower, 1 outside. */
  t: number;
  /** Direction around the stem. */
  around: number;
  size: number;
  tilt: number;
  wave: number;
}

interface Rose {
  petals: Petal[];
  points: Float32Array;
  normals: Float32Array;
  corners: Uint16Array;
  /** How much of the sky each point sees, 0 to 1. */
  open: Float32Array;
  /** 0 on a petal, rising to 1 on its rim. 2 on the leaves and stem. */
  kind: Float32Array;
  /** Points before this one belong to petals. */
  leafStart: number;
}

/** The middle line of the stem, `down` from the flower. */
const stem = (down: number): Vec => [0.1 * Math.sin(down * 1.5) * Math.min(1, down * 2), NECK - down, 0.06 * Math.sin(down * 1.1 + 0.4) - 0.06 * Math.sin(0.4)];

function plant(seed: number): Rose {
  const random = seededRandom(seed * 4099);
  const points: number[] = [], corners: number[] = [], open: number[] = [], kind: number[] = [];
  /** A grid of points joined into triangles. */
  const sheet = (across: number, along: number, at: (i: number, j: number) => readonly [Vec, number, number]) => {
    const start = points.length / 3;
    for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) {
      const [point, light, what] = at(i / across, j / along);
      points.push(...point);
      open.push(light);
      kind.push(what);
      if (i < across && j < along) {
        const a = start + j * (across + 1) + i, b = a + across + 1;
        corners.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  };

  const petals = Array.from({ length: PETALS }, (_, i): Petal => ({
    t: i / (PETALS - 1), around: i * GOLDEN + (random() - 0.5) * 0.3, size: 0.94 + random() * 0.12, tilt: (random() - 0.5) * 0.16, wave: random() * Math.PI * 2,
  }));
  for (const { t } of petals) {
    // Light reaches the rims first. The middle of the flower stays dark.
    sheet(WIDE, LONG, (_, v) => [[0, 0, 0], mix(0.25, 0.42, t) + mix(0.75, 0.58, t) * smooth(0.2, 0.92, v), 1 - (1 - v) * mix(0.54, 0.86, t)]);
  }
  const leafStart = points.length / 3;

  // The stem runs off the page.
  sheet(8, 40, (u, v) => {
    const down = v * 3.6, [x, y, z] = stem(down), a = u * Math.PI * 2;
    const thick = 0.043 + 0.075 * Math.exp(-(((down - 0.02) / 0.09) ** 2));
    return [[x + Math.cos(a) * thick, y, z + Math.sin(a) * thick], 0.55 + 0.45 * smooth(0, 0.6, down), LEAF];
  });
  /** A pointed leaf, folded along its middle: from `base` toward `out`, bending down. */
  const leaf = (base: Vec, out: Vec, length: number, width: number, droop: number) => {
    const side = unit(cross(out, [0, 1, 0])), above = cross(side, out);
    sheet(8, 12, (u, v) => {
      const s = u * 2 - 1;
      // Teeth along the edge.
      const edge = width * Math.sin(Math.PI * v ** 0.8) ** 0.9 * (1 + 0.1 * (Math.abs(s) > 0.9 ? Math.sin(v * 44) : 0));
      const along = v * length, lift = Math.abs(s) * edge * 0.45 - droop * v * v * length;
      return [[0, 1, 2].map((k) => base[k]! + out[k]! * along + side[k]! * s * edge + above[k]! * lift) as unknown as Vec, 0.62 + 0.38 * Math.min(1, Math.abs(s) * 3), LEAF];
    });
  };
  // Five sepals hang below the flower.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    leaf([Math.cos(a) * 0.05, NECK + 0.03, Math.sin(a) * 0.05], unit([Math.cos(a), -0.15, Math.sin(a)]), 0.36, 0.05, 0.5);
  }
  for (const [down, around, scale] of [[0.62, 0.5, 1], [1.02, 3.5, 1.12], [1.55, 1.9, 1.15]] as const) {
    const from = stem(down);
    const out = unit([Math.cos(around), 0.42, Math.sin(around)]);
    const reach = 0.2 * scale;
    const tip: Vec = [from[0] + out[0] * reach, from[1] + out[1] * reach, from[2] + out[2] * reach];
    // One leaf at the end and a pair beside it, on a thin stalk.
    leaf(from, out, reach * 1.1, 0.018, 0);
    leaf(tip, unit([out[0], 0.2, out[2]]), 0.56 * scale, 0.17 * scale, 0.35);
    for (const turn of [-1.25, 1.25]) {
      const c = Math.cos(turn), s = Math.sin(turn);
      leaf(tip, unit([out[0] * c - out[2] * s, 0.12, out[0] * s + out[2] * c]), 0.36 * scale, 0.115 * scale, 0.35);
    }
  }
  return {
    petals, leafStart, points: new Float32Array(points), normals: new Float32Array(points.length),
    corners: new Uint16Array(corners), open: new Float32Array(open), kind: new Float32Array(kind),
  };
}

/** Bend every petal for a flower that is this far open. */
function unfold({ petals, points, normals, corners }: Rose, bloom: number, time: number) {
  const cl = Math.cos(LEAN), sl = Math.sin(LEAN);
  let o = 0;
  for (const { t, around, size, tilt, wave } of petals) {
    // The outer petals open first.
    const opened = smooth(0, 1, clamp(bloom * 1.7 - (1 - t) * 0.7, 0, 1));
    // The last few lie in one ring, like the first petals of a real rose.
    const outer = smooth(0.1, 1.05, t);
    const lean = mix(0.05 * t, mix(0, 1.08, 0.3 * t + 0.7 * outer), opened) + tilt * opened + 0.012 * Math.sin(time * 0.9 + wave);
    const cup = mix(0.78, mix(0.5, 0.6, t), opened);
    const curl = mix(0.1, mix(0.4, 2.2, outer), opened);
    const length = size * mix(0.54, 0.86, t);
    const half = size * mix(0.32, 0.52, t);
    const root = 0.015 + 0.11 * t;
    // Walk out along the middle of the petal.
    const spine: Array<readonly [number, number]> = [];
    let r = root, y = NECK + 0.05;
    const steps = LONG * 2;
    for (let k = 0; k <= steps; k++) {
      spine.push([r, y]);
      const v = (k + 0.5) / steps;
      const angle = lean + cup * (1 - 2 * v) + curl * smooth(0.55, 1.05, v) ** 1.6;
      r = Math.max(0.012, r + (Math.sin(angle) * length) / steps);
      y += (Math.cos(angle) * length) / steps;
    }
    for (let j = 0; j <= LONG; j++) for (let i = 0; i <= WIDE; i++) {
      const u = (i / WIDE) * 2 - 1;
      // The rim is rounded, with a soft point in the middle.
      const v = (j / LONG) * (1 - 0.26 * Math.abs(u) ** 2.6 + 0.02 * (1 - Math.abs(u)));
      const at = Math.min(steps - 0.001, v * steps), k = Math.floor(at);
      const pr = mix(spine[k]![0], spine[k + 1]![0], at - k), py = mix(spine[k]![1], spine[k + 1]![1], at - k);
      const wide = half * (0.3 + 0.7 * Math.sin(Math.PI * Math.min(0.5, v * 0.78)));
      // Tight petals wrap around the ones inside, one edge tucked under the next.
      const reach = Math.min(mix(1.9, 1.25, t), wide / Math.max(pr, 0.05));
      const turn = around + u * reach;
      const out = pr * (1 + 0.1 * u * (1 - 0.6 * opened)) + 0.02 * opened * v * v * Math.sin(u * 5 + wave);
      const x = Math.cos(turn) * out, z = Math.sin(turn) * out;
      const h = py + 0.03 * opened * v * v * Math.sin(u * 4 + wave * 2) - NECK;
      points[o++] = x;
      points[o++] = NECK + h * cl - z * sl;
      points[o++] = z * cl + h * sl;
    }
  }
  normals.fill(0);
  for (let c = 0; c < corners.length; c += 3) {
    const a = corners[c]! * 3, b = corners[c + 1]! * 3, d = corners[c + 2]! * 3;
    const px = points[b]! - points[a]!, py = points[b + 1]! - points[a + 1]!, pz = points[b + 2]! - points[a + 2]!;
    const qx = points[d]! - points[a]!, qy = points[d + 1]! - points[a + 1]!, qz = points[d + 2]! - points[a + 2]!;
    const nx = py * qz - pz * qy, ny = pz * qx - px * qz, nz = px * qy - py * qx;
    for (const i of [a, b, d]) { normals[i]! += nx; normals[i + 1]! += ny; normals[i + 2]! += nz; }
  }
}

/** Where to look for something in front, about a character away. */
const EDGES = [[0.02, 0], [-0.02, 0], [0, 0.028], [0, -0.028]] as const;

function createRose(rose: Rose, painted: boolean, bloom: number, activity: number): Figure {
  const { points, normals, corners, open, kind } = rose;
  const hit: Hit = { depth: 0, a: 0, b: 0, c: 0, u: 0, v: 0, w: 0 }, blocker: Hit = { ...hit };
  // Without colors of their own, the rims and leaves are told apart by shade.
  const tints = painted ? [1, 1, 0.95] : [0.8, 1.25, 0.5];
  return {
    unit: 290, fit: 0.44, reach: 1.1, originY: 236, bounds: [1.35, 1.1, -4.2], front: 0, pitch: 0.5, light: [-0.6, 0.6],
    trace({ right, up, toward, light, time }) {
      unfold(rose, bloom * (1 - activity * 0.3 * (1 - Math.cos(time * 0.42))), time);
      const eye = look(points, corners, right, up, toward, { thin: true });
      const across = unit(cross(Math.abs(light[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], light)), above = cross(light, across);
      const lamp = look(points, corners, across, above, light, { thin: true });
      const at = (values: Float32Array, k: number) => values[hit.a + k]! * hit.u + values[hit.b + k]! * hit.v + values[hit.c + k]! * hit.w;
      const once = (values: Float32Array) => values[hit.a / 3]! * hit.u + values[hit.b / 3]! * hit.v + values[hit.c / 3]! * hit.w;

      return (X, Y, sample) => {
        if (!eye(X, Y, hit)) return false;
        let n = unit([at(normals, 0), at(normals, 1), at(normals, 2)]);
        let facing = n[0] * toward[0] + n[1] * toward[1] + n[2] * toward[2];
        // Petals have two sides. Shade the one that shows.
        if (facing < 0) { n = [-n[0], -n[1], -n[2]]; facing = -facing; }
        const x = at(points, 0) + n[0] * 0.02, y = at(points, 1) + n[1] * 0.02, z = at(points, 2) + n[2] * 0.02;
        const what = once(kind), part = what > 1.5 ? LEAF : what > 0.93 ? RIM : PETAL;
        const slope = n[0] * light[0] + n[1] * light[1] + n[2] * light[2];
        // Thin petals let some light through from behind.
        let diffuse = slope > 0 ? slope : -0.3 * slope;
        const near = x * light[0] + y * light[1] + z * light[2];
        if (lamp(x * across[0] + y * across[1] + z * across[2], x * above[0] + y * above[1] + z * above[2], blocker, near + 0.02)) {
          const gap = blocker.depth - near;
          diffuse *= 1 - 0.6 * smooth(0.02, 0.14, gap);
        }
        // Where something passes in front, what is right behind it darkens. That keeps the petals apart.
        let behind = 0;
        const depth = hit.depth, sky = once(open);
        for (const [side, rise] of EDGES) {
          if (eye(X + side, Y + rise, blocker, depth + 0.03)) behind = Math.max(behind, smooth(0.03, 0.12, blocker.depth - depth));
        }
        sample.light = (0.3 + 0.12 * Math.max(0, -slope) + 0.88 * diffuse) * (0.2 + 0.8 * sky) * (0.75 + 0.25 * smooth(0, 0.4, facing)) * (1 - 0.5 * behind) * tints[part]!;
        sample.part = part;
        return true;
      };
    },
  };
}

/*
 * A rose written in your own words. It turns slowly while its petals open and
 * close, and with `interactive` it leans toward the pointer in its own time.
 *   <AsciiRose interactive align="right" color="#1a0710" background="#1a0710" body="#e2374f" rim="#ff9a9a" leaves="#5c9a62" className="h-dvh">
 *     <h1 className="text-white">Say it with words</h1>
 *   </AsciiRose>
 */
export function AsciiRose({ bloom = 0.85, rim, leaves, angle = -20, activity = 0.5, rows = 92, ...props }: AsciiRoseProps) {
  const seed = props.seed ?? 1;
  const opened = clamp(bloom, 0, 1);
  const drift = clamp(activity, 0, 1);
  const rose = React.useMemo(() => plant(seed), [seed]);
  const painted = rim !== undefined;
  const figure = React.useMemo(() => createRose(rose, painted, opened, drift), [rose, painted, opened, drift]);
  return <AsciiFigure {...props} rows={rows} name="ascii-rose" notes={NOTES} angle={angle} figure={figure} parts={[rim, leaves]} />;
}
