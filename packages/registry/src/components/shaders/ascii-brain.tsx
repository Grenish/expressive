"use client";

import * as React from "react";
import { AsciiFigure, type AsciiFigureProps, clamp, type Figure, smooth, type Vec } from "@/registry/lib/ascii-figure";
import { seededRandom } from "@/registry/lib/shader";

export interface AsciiBrainProps extends AsciiFigureProps {
  /** Where the turn starts, in degrees. 0 is a side view, 90 looks at the front. */
  angle?: number;
  /** Strength of the thoughts that ripple across the folds, 0 to 1. */
  activity?: number;
}

const NOTES = [
  "Buy lemons, not limes.", "The best seat on the train faces backwards.", "Ask Noor about the blue ladder.",
  "Idea: a museum of unsent letters.", "Water the fern on Sundays.", "Rain sounds louder in a tent.",
  "The spare key is under the third pot.", "Learn one song all the way through.", "Page 214, second paragraph.",
  "What if the map is older than the road?", "Grandpa hummed while he fixed things.", "Bread: 72% water, long rest.",
  "Swim before breakfast.", "A good question outlives its answer.", "Room for one more at the table.",
  "Name the cat after a river.", "The moon was out at noon.", "Start with the part you keep avoiding.",
].join("  ");

/* The model: x points to the back of the head, y up and z to the viewer's side. */

interface Lobe {
  center: Vec;
  radius: Vec;
  /** Lobes in one group melt together. Groups meet in a crease. */
  group: number;
  kind: "cortex" | "cerebellum" | "stem";
}

const half = (side: 1 | -1): Lobe[] => {
  const group = side > 0 ? 0 : 1;
  return [
    { center: [-0.46, 0.13, side * 0.27], radius: [0.55, 0.5, 0.31], group, kind: "cortex" },
    { center: [0.08, 0.24, side * 0.28], radius: [0.72, 0.56, 0.35], group, kind: "cortex" },
    { center: [0.56, 0.06, side * 0.25], radius: [0.46, 0.47, 0.29], group, kind: "cortex" },
    { center: [-0.22, -0.29, side * 0.4], radius: [0.47, 0.22, 0.24], group: group + 2, kind: "cortex" },
    { center: [0.14, -0.22, side * 0.38], radius: [0.5, 0.24, 0.24], group: group + 2, kind: "cortex" },
    { center: [0.53, -0.47, side * 0.17], radius: [0.41, 0.27, 0.3], group: 4, kind: "cerebellum" },
  ];
};

const lobes: Lobe[] = [
  ...half(1),
  ...half(-1),
  { center: [0.13, -0.56, 0], radius: [0.2, 0.36, 0.19], group: 5, kind: "stem" },
  { center: [0.18, -0.92, 0], radius: [0.13, 0.48, 0.13], group: 5, kind: "stem" },
];

const GROUPS = 6;
const WAVES = 14;
/** Softness of the seam between lobes in one group. */
const MELT = 0.05;

interface Model {
  /** Wave vectors and phases: x, y, z, phase for each. */
  waves: Float64Array;
  /** Where thoughts begin, cycled in order. */
  sparks: Vec[];
}

/*
 * Waves of one length in random directions add up to a field whose zero lines
 * wander like the grooves of a cortex: evenly spaced, never crossing.
 */
function createModel(seed: number): Model {
  const random = seededRandom(seed * 7919);
  const waves = new Float64Array(WAVES * 4);
  for (let i = 0; i < WAVES; i++) {
    const y = random() * 2 - 1;
    const turn = random() * Math.PI * 2;
    const flat = Math.sqrt(1 - y * y);
    const k = 15.5 + random() * 3;
    waves.set([Math.cos(turn) * flat * k, y * k, Math.sin(turn) * flat * k, random() * Math.PI * 2], i * 4);
  }
  const sparks = Array.from({ length: 9 }, (): Vec => [random() * 1.5 - 0.8, random() * 0.9 - 0.2, 0.5 - random() * 0.2]);
  return { waves, sparks };
}

function createBrain(seed: number, activity: number): Figure {
  const model = createModel(seed);
  return {
    unit: 328, fit: 0.46, reach: 0.94, originY: 298, bounds: [1.2, 0.95, -1.6], front: Math.PI / 2, pitch: 0.12, light: [-0.5, 0.62],
    trace({ right, up, toward, light: [lightX, lightY, lightZ], time }) {
      const [rx, , rz] = right, [ux, uy, uz] = up, [dx, dy, dz] = toward;

      // Two thoughts overlap: a new one starts while the last is fading.
      const pulses = activity > 0 ? [0, 1].map((i) => {
        const beat = time / 4.4 + i * 0.5 + 0.2;
        const age = beat - Math.floor(beat);
        return {
          from: model.sparks[(Math.floor(beat) * 2 + i) % model.sparks.length]!,
          radius: age * 1.7,
          strength: activity * 0.62 * smooth(0, 0.08, age) * (1 - smooth(0.55, 1, age)),
        };
      }) : [];

      const count = lobes.length;
      const depth = new Float64Array(count);
      const groupDepth = new Float64Array(GROUPS);
      return (X, Y, sample) => {
        const ox = rx * X + ux * Y, oy = uy * Y, oz = rz * X + uz * Y;
        groupDepth.fill(-9);
        for (let i = 0; i < count; i++) {
          const { center, radius, group } = lobes[i]!;
          const ax = (ox - center[0]) / radius[0], ay = (oy - center[1]) / radius[1], az = (oz - center[2]) / radius[2];
          const bx = dx / radius[0], by = dy / radius[1], bz = dz / radius[2];
          const a = bx * bx + by * by + bz * bz;
          const b = ax * bx + ay * by + az * bz;
          const hit = b * b - a * (ax * ax + ay * ay + az * az - 1);
          const z = hit > 0 ? (Math.sqrt(hit) - b) / a : -9;
          depth[i] = z;
          if (z > groupDepth[group]!) groupDepth[group] = z;
        }
        let front = -1, near = -9, next = -9;
        for (let g = 0; g < GROUPS; g++) {
          const z = groupDepth[g]!;
          if (z > near) { next = near; near = z; front = g; } else if (z > next) next = z;
        }
        if (near <= -9) return false;
        let nx = 0, ny = 0, nz = 0, total = 0, kind: Lobe["kind"] = "cortex";
        for (let i = 0; i < count; i++) {
          const lobe = lobes[i]!;
          if (lobe.group !== front || depth[i]! <= -9) continue;
          const share = Math.exp((depth[i]! - near) / MELT);
          const z = depth[i]!;
          const { center: c, radius: r } = lobe;
          const gx = (ox + dx * z - c[0]) / (r[0] * r[0]), gy = (oy + dy * z - c[1]) / (r[1] * r[1]), gz = (oz + dz * z - c[2]) / (r[2] * r[2]);
          const s = share / Math.hypot(gx, gy, gz);
          nx += gx * s; ny += gy * s; nz += gz * s;
          total += share;
          kind = lobe.kind;
        }
        const z = near + MELT * Math.log(total);
        const x = ox + dx * z, y = oy + dy * z, w = oz + dz * z;

        // The groove pattern: `ridge` is 0 in a groove and 1 on top of a fold.
        let ridge = 1, base = 0.2, bumpX = 0, bumpY = 0, bumpZ = 0;
        if (kind === "cortex") {
          const waves = model.waves;
          let f = 0, fx = 0, fy = 0, fz = 0;
          for (let i = 0; i < waves.length; i += 4) {
            const kx = waves[i]!, ky = waves[i + 1]!, kz = waves[i + 2]!;
            const phase = kx * x + ky * y + kz * w + waves[i + 3]!;
            const slope = -Math.sin(phase);
            f += Math.cos(phase);
            fx += slope * kx; fy += slope * ky; fz += slope * kz;
          }
          const height = Math.abs(f) / 2.65;
          ridge = smooth(0.02, 0.42, height);
          const lean = (f < 0 ? -1 : 1) * 0.021 * (1 - smooth(0.3, 0.95, height));
          bumpX = fx * lean; bumpY = fy * lean; bumpZ = fz * lean;
        } else if (kind === "cerebellum") {
          const phase = 52 * (y + 0.24 * (x - 0.5) * (x - 0.5) + 0.12 * x);
          ridge = smooth(0.1, 0.75, Math.abs(Math.sin(phase / 2)));
          base = 0.42;
          bumpY = -Math.cos(phase / 2) * Math.sign(Math.sin(phase / 2)) * 0.5;
        }
        nx = nx / total - bumpX; ny = ny / total - bumpY; nz = nz / total - bumpZ;
        const length = 1 / Math.hypot(nx, ny, nz);
        const diffuse = Math.max(0, (nx * lightX + ny * lightY + nz * lightZ) * length);
        const facing = clamp((nx * dx + ny * dy + nz * dz) * length, 0, 1);
        const crease = next > -9 ? 1 - 0.7 * Math.exp((next - near) / 0.05) : 1;
        sample.light = (base + 0.92 * diffuse) * (0.22 + 0.78 * ridge) * (0.6 + 0.4 * smooth(0, 0.45, facing)) * crease;
        for (const { from, radius, strength } of pulses) {
          const gap = (Math.hypot(x - from[0], y - from[1], w - from[2]) - radius) / 0.075;
          if (gap * gap < 9) sample.ripples.push(strength * Math.exp(-gap * gap));
        }
        return true;
      };
    },
  };
}

/*
 * A slowly turning brain written in your own words. With `interactive` it
 * turns to look at the pointer, in its own time.
 *   <AsciiBrain interactive align="right" text={notes} className="h-dvh">
 *     <h1>Your second brain</h1>
 *   </AsciiBrain>
 */
export function AsciiBrain({ angle = 18, activity = 0.6, ...props }: AsciiBrainProps) {
  const seed = props.seed ?? 1;
  const strength = clamp(activity, 0, 1);
  const figure = React.useMemo(() => createBrain(seed, strength), [seed, strength]);
  return <AsciiFigure {...props} name="ascii-brain" notes={NOTES} angle={angle} figure={figure} />;
}
