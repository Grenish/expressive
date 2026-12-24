"use client";

import * as React from "react";
import { AsciiFigure, type AsciiFigureProps, clamp, type Figure, smooth } from "@/registry/lib/ascii-figure";
import { cross, type Hit, look, unit, unpack } from "@/registry/lib/ascii-mesh";
import { KOI, KOI_DATA } from "@/registry/lib/koi-model";
import type { ShaderColor } from "@/registry/lib/shader";

export interface AsciiKoiProps extends AsciiFigureProps {
  /** Color of the markings. Leave it out to show them in shade alone. */
  patches?: ShaderColor;
  /** Color of the fins and tail. Leave it out to give them the color of the body. */
  fins?: ShaderColor;
  /** Which way the koi starts out, in degrees. 0 swims to the right and 90 up the page. */
  angle?: number;
  /** How hard it swims, 0 to 1. */
  activity?: number;
  /** Shadow on the bottom of the pond. */
  shadow?: boolean;
}

const NOTES = [
  "Feed them at the same hour.", "The oldest one remembers you.", "Still water is never still.",
  "Clear the leaves before the frost.", "He counts them twice each spring.", "Swim up the falls, become a dragon.",
  "Throw the coin, keep the wish.", "Moonlight on the shallow end.", "Patience has whiskers.",
  "Leave your shoes on the bridge.", "Nobody owns the reflection.", "It rained on Tuesday and they danced.",
  "The heron comes at six.", "Turn slowly, there is time.", "Grandfather built the pond by hand.",
  "Rice crumbs, never bread.", "They sleep with their eyes open.", "Follow the red one home.",
].join("  ");

/*
 * A sculpted koi, seen from above: x points to its nose, y up and z to its
 * right. The model is straight. Every frame a line is laid through the water
 * for its spine, curving into turns with a wave running down to the tail, and
 * the body is bent along it. The front fins paddle on their own joints.
 */

/** Parts in the model. */
const BODY = 0, EYE = 5;
/** Colors, as `sample.part` counts them. */
const SKIN = 0, PATCH = 1, FIN = 2;
const NOSE = 1.05, LENGTH = 2.5;
/** The point it turns around, a little ahead of its middle, and where the tail fin starts. */
const PIVOT = 0.25, TAIL = -0.76;
const STEPS = 50;

/** Where each side fin meets the body, for parts 1 to 4. */
const roots = [[0.59, -0.115, -0.1], [0.59, -0.115, 0.1], [0.25, -0.15, -0.075], [0.25, -0.15, 0.075]] as const;

interface Koi {
  points: Float32Array;
  normals: Float32Array;
  corners: Uint16Array;
  part: Uint8Array;
  /** How much of the sky each point sees, and how strongly it is marked, 0 to 1. */
  open: Float32Array;
  red: Float32Array;
}

let unpacked: Koi | undefined;

function unpackKoi(): Koi {
  if (unpacked) return unpacked;
  const { points, normals, corners, ends, own, every } = unpack(KOI_DATA, KOI, 1, 1);
  const part = Uint8Array.from(every, (_, i) => own[i < own.length ? i : ends[(i - own.length) * 2]!]!);
  // Life-size eyes would be smaller than a letter, and hidden from above.
  for (const side of [-1, 1]) {
    const eye = [...part.keys()].filter((i) => part[i] === EYE && Math.sign(points[i * 3 + 2]!) === side);
    for (let j = 0; j < 3; j++) {
      const middle = eye.reduce((sum, i) => sum + points[i * 3 + j]!, 0) / eye.length;
      for (const i of eye) points[i * 3 + j] = middle + (points[i * 3 + j]! - middle) * 1.7 + [0, 0.014, side * -0.008][j]!;
    }
  }
  return (unpacked = {
    points, normals, corners, part,
    open: Float32Array.from(every, (byte) => (byte >> 4) / 15),
    red: Float32Array.from(every, (byte) => (byte & 15) / 15),
  });
}

/**
 * Bend the koi for this moment. `lean` curls it towards its left side, in
 * radians from nose to tail, and `tilt` lays the tail fan over, -1 to 1.
 */
function swim(koi: Koi, points: Float32Array, normals: Float32Array, activity: number, lean: number, tilt: number, time: number) {
  // Heading, then position, at even steps from the nose to the tip of the tail.
  const cos = new Float32Array(STEPS + 1), sin = new Float32Array(STEPS + 1), sx = new Float32Array(STEPS + 1), sz = new Float32Array(STEPS + 1);
  const step = LENGTH / STEPS;
  for (let i = 0; i <= STEPS; i++) {
    const back = i / STEPS, x = NOSE - back * LENGTH;
    // The wave barely moves the head and whips the tail.
    const wave = (0.05 + 0.62 * back * back) * (0.25 + 0.75 * activity) * Math.sin(time * (1.5 + activity * 1.4) - back * 5.2);
    const heading = wave - (lean * (x - PIVOT)) / LENGTH;
    cos[i] = Math.cos(heading);
    sin[i] = Math.sin(heading);
    if (i) {
      sx[i] = sx[i - 1]! - ((cos[i]! + cos[i - 1]!) / 2) * step;
      sz[i] = sz[i - 1]! - ((sin[i]! + sin[i - 1]!) / 2) * step;
    }
  }
  // Keep it centered, so it swims without sliding around the page.
  let mx = sx[STEPS]! / 4, mz = sz[STEPS]! / 4;
  for (let i = 0; i <= STEPS; i++) { mx += sx[i]! / (STEPS + 1) / 2; mz += sz[i]! / (STEPS + 1) / 2; }

  // Side fins sweep and dip, one side a little behind the other.
  const paddles = roots.map((_, i) => {
    const side = i % 2 ? 1 : -1, small = i > 1 ? 0.6 : 1;
    const beat = time * 1.3 + (i % 2) * 0.9 + (i > 1 ? 1.4 : 0);
    const sweep = side * small * (0.1 + 0.34 * activity * Math.sin(beat)), dip = side * small * 0.4 * activity * Math.sin(beat + 1.2);
    return [Math.cos(sweep), Math.sin(sweep), Math.cos(dip), Math.sin(dip)] as const;
  });

  // Seen from above an upright tail would be a thin line.
  const fan = 0.5 * tilt + 0.22 * activity * Math.sin(time * (1.5 + activity * 1.4) - 6.4);

  for (let i = 0, o = 0; i < koi.part.length; i++, o += 3) {
    let x = koi.points[o]!, y = koi.points[o + 1]!, z = koi.points[o + 2]!;
    let nx = koi.normals[o]!, ny = koi.normals[o + 1]!, nz = koi.normals[o + 2]!;
    const part = koi.part[i]!;
    let station = x;
    if (part > BODY && part < EYE) {
      const [rx, ry, rz] = roots[part - 1]!, [cs, ss, cd, sd] = paddles[part - 1]!;
      x -= rx; y -= ry; z -= rz;
      [y, z] = [y * cd - z * sd, y * sd + z * cd];
      [ny, nz] = [ny * cd - nz * sd, ny * sd + nz * cd];
      [x, z] = [x * cs - z * ss, x * ss + z * cs];
      [nx, nz] = [nx * cs - nz * ss, nx * ss + nz * cs];
      x += rx; y += ry; z += rz;
      station = rx; // Stiff: the whole fin follows its root.
    } else if (part === BODY && x < -0.5) {
      const roll = fan * smooth(-0.5, -1.3, x), cr = Math.cos(roll), sr = Math.sin(roll);
      [y, z] = [y * cr - z * sr, y * sr + z * cr];
      [ny, nz] = [ny * cr - nz * sr, ny * sr + nz * cr];
    }
    const at = clamp(((NOSE - station) / LENGTH) * STEPS, 0, STEPS - 0.001), k = Math.floor(at), t = at - k;
    const c = cos[k]! + (cos[k + 1]! - cos[k]!) * t, s = sin[k]! + (sin[k + 1]! - sin[k]!) * t;
    const ahead = x - station;
    points[o] = sx[k]! + (sx[k + 1]! - sx[k]!) * t - mx + ahead * c - z * s;
    points[o + 1] = y;
    points[o + 2] = sz[k]! + (sz[k + 1]! - sz[k]!) * t - mz + ahead * s + z * c;
    normals[o] = nx * c - nz * s;
    normals[o + 1] = ny;
    normals[o + 2] = nx * s + nz * c;
  }
}

/** Where to look for something in front, about a character away. */
const EDGES = [[0.018, 0], [-0.018, 0], [0, 0.026], [0, -0.026]] as const;
/** The bottom of the pond. */
const FLOOR = -0.5;
const SPAN = 3.3;

function createKoi(filled: boolean, marked: boolean, activity: number, shadow: boolean): Figure {
  const koi = unpackKoi();
  const points = new Float32Array(koi.points.length), normals = new Float32Array(koi.normals.length);
  const hit: Hit = { depth: 0, a: 0, b: 0, c: 0, u: 0, v: 0, w: 0 }, blocker: Hit = { ...hit };
  const before = { time: 0, yaw: 0, lean: 0, side: 0, tilt: 0 };
  return {
    unit: 238, fit: 0.36, reach: 1.5, originY: 292, bounds: [1.75, 1.35, -1.35], front: 0, pitch: 1.02, light: [-0.7, 0.62], heads: true,
    trace({ right, up, toward, light, time }) {
      // It curls into a turn, and drifts from side to side in between.
      const yaw = Math.atan2(right[2], right[0]), passed = time - before.time;
      if (passed > 0 && before.time) {
        const rate = Math.atan2(Math.sin(yaw - before.yaw), Math.cos(yaw - before.yaw)) / passed;
        before.lean += (clamp(rate * 1.5, -1.9, 1.9) - before.lean) * (1 - Math.exp(-passed * 1.6));
      } else before.lean = 0;
      const lean = before.lean + 0.55 + 0.35 * Math.sin(time * 0.37);
      // The tail shows its broad side, and flips over once it is clearly seen from the other one.
      const heading = (lean * (PIVOT + 1.1)) / LENGTH, side = toward[2] * Math.cos(heading) - toward[0] * Math.sin(heading);
      if (Math.abs(side) > 0.12 || !before.side) before.side = side > 0 ? -1 : 1;
      before.tilt = passed > 0 && before.time ? before.tilt + (before.side - before.tilt) * (1 - Math.exp(-passed * 2.2)) : before.side;
      before.time = time;
      before.yaw = yaw;
      swim(koi, points, normals, activity, lean, before.tilt, time);

      const eye = look(points, koi.corners, right, up, toward, { span: SPAN });
      const across = unit(cross(Math.abs(light[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], light)), above = cross(light, across);
      const lamp = look(points, koi.corners, across, above, light, { span: SPAN });
      const at = (values: Float32Array, k: number) => values[hit.a + k]! * hit.u + values[hit.b + k]! * hit.v + values[hit.c + k]! * hit.w;
      const once = (values: Float32Array) => values[hit.a / 3]! * hit.u + values[hit.b / 3]! * hit.v + values[hit.c / 3]! * hit.w;

      return (X, Y, sample) => {
        if (eye(X, Y, hit)) {
          const n = unit([at(normals, 0), at(normals, 1), at(normals, 2)]);
          const x = at(points, 0) + n[0] * 0.015, y = at(points, 1) + n[1] * 0.015, z = at(points, 2) + n[2] * 0.015;
          const part = koi.part[hit.a / 3]!, along = at(koi.points, 0), red = once(koi.red) > 0.5;
          const facing = clamp(n[0] * toward[0] + n[1] * toward[1] + n[2] * toward[2], 0, 1);
          let diffuse = Math.max(0, n[0] * light[0] + n[1] * light[1] + n[2] * light[2]);
          const near = x * light[0] + y * light[1] + z * light[2];
          if (diffuse > 0 && lamp(x * across[0] + y * across[1] + z * across[2], x * above[0] + y * above[1] + z * above[2], blocker, near + 0.02)) {
            diffuse *= 1 - 0.55 * smooth(0.02, 0.12, blocker.depth - near);
          }
          let behind = 0;
          const depth = hit.depth;
          for (const [side, rise] of EDGES) {
            if (eye(X + side, Y + rise, blocker, depth + 0.03)) behind = Math.max(behind, smooth(0.03, 0.1, blocker.depth - depth));
          }
          const sky = once(koi.open);
          let shade = (0.36 + 0.78 * diffuse) * (0.45 + 0.55 * sky) * (0.7 + 0.3 * smooth(0, 0.45, facing)) * (1 - 0.5 * behind);
          if (part === EYE) shade = once(koi.red) > 0.12 ? 0 : 1;
          else {
            if (red && !marked) shade *= 0.55;
            // Made of ink alone, it leaves the faintest letters to its shadow.
            if (!filled && shadow) shade = Math.min(0.62, shade * 0.85);
          }
          sample.light = shade;
          sample.part = part !== EYE && red ? PATCH : part !== EYE && (part !== BODY || along < TAIL) ? FIN : SKIN;
          return true;
        }
        if (!shadow) return false;
        // Follow the view down to the bottom of the pond and look back at the light from there.
        const down = (FLOOR - Y * up[1]) / toward[1];
        const x = X * right[0] + Y * up[0] + down * toward[0], y = FLOOR, z = X * right[2] + Y * up[2] + down * toward[2];
        if (!lamp(x * across[0] + y * across[1] + z * across[2], x * above[0] + y * above[1] + z * above[2], blocker)) return false;
        sample.light = filled ? 0.5 : 0.28;
        sample.ground = true;
        return true;
      };
    },
  };
}

/*
 * A koi written in your own words, seen from above. It swims in slow circles,
 * and with `interactive` it turns to follow the pointer in its own time.
 * The koi is based on a CC BY 4.0 model: see lib/koi-model for the credit.
 *   <AsciiKoi interactive align="right" color="#06262e" background="#2c8c86" body="#fff6ea" patches="#f2502b" className="h-dvh">
 *     <h1>Take the slow way</h1>
 *   </AsciiKoi>
 */
export function AsciiKoi({ patches, fins, angle = 28, activity = 0.6, shadow = true, rows = 100, ...props }: AsciiKoiProps) {
  const effort = clamp(activity, 0, 1);
  const filled = props.body !== undefined, marked = patches !== undefined;
  const figure = React.useMemo(() => createKoi(filled, marked, effort, shadow), [filled, marked, effort, shadow]);
  return <AsciiFigure {...props} rows={rows} name="ascii-koi" notes={NOTES} angle={angle} figure={figure} parts={[patches, fins]} />;
}
