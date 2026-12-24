"use client";

import * as React from "react";
import { AsciiFigure, type AsciiFigureProps, clamp, type Figure, smooth, type Vec } from "@/registry/lib/ascii-figure";
import { cross, type Hit, look, unit, unpack } from "@/registry/lib/ascii-mesh";
import { HAND, HAND_DATA } from "@/registry/lib/hand-model";

export interface AsciiHandProps extends AsciiFigureProps {
  /** Where the turn starts, in degrees. 0 shows the palm and 180 the back. */
  angle?: number;
  /** Rotates the hand clockwise, in degrees. 0 hangs down, 90 points the fingers left and 180 points them up. */
  rotate?: number;
  /** How far the fingers close, from 0 (open) to 1. */
  curl?: number;
  /** How much the fingers move on their own, 0 to 1. */
  activity?: number;
  /** Shadow on the floor below. */
  shadow?: boolean;
}

const NOTES = [
  "Hold the door for a stranger.", "Shuffle the cards twice.", "Knead until the dough pushes back.",
  "Wave from the platform.", "Button the coat from the bottom.", "Sew the pocket before winter.",
  "Trace the coast on the old globe.", "Count the stitches again.", "Leave a coin in the violin case.",
  "Fold the letter in thirds.", "Feel for the light switch.", "Warm both palms on the mug.",
  "Peel the orange in one piece.", "Tap the glass and listen.", "Carry the sleeping dog inside.",
  "Plant garlic a thumb deep.", "Turn the page slowly.", "Write it down before it goes.",
].join("  ");

/*
 * A sculpted hand, hanging from its wrist: x points to the thumb, y up and z
 * out of the palm. Every triangle is split in four with a slight bulge, bent at
 * the finger joints, then looked up once per character. A second look from the
 * light finds what the fingers shade.
 */

interface Mesh {
  /** Points and normals at rest, x y z each. */
  points: Float32Array;
  normals: Float32Array;
  /** How much of the sky each point sees, 0 to 1. */
  open: Float32Array;
  /** Index finger to little finger, thumb, or 5 for none, and how much each joint moves the point, tip first. */
  finger: Uint8Array;
  pull: Float32Array;
  corners: Uint16Array;
}

interface Finger {
  /** Last joint, middle joint and knuckle, and how far each is from the tip along the finger. */
  joints: readonly [Vec, Vec, Vec];
  reach: Vec;
  /** What the joints turn around. */
  axis: Vec;
  /** Bend at each joint, in radians, added to the sculpted pose. */
  open: Vec;
  relaxed: Vec;
  closed: Vec;
}

const finger = (joints: readonly [Vec, Vec, Vec], reach: Vec, open: Vec, relaxed: Vec, closed: Vec, inward: Vec = [0, 0, 1]): Finger => {
  const [, middle, knuckle] = joints;
  return { joints, reach, open, relaxed, closed, axis: unit(cross([middle[0] - knuckle[0], middle[1] - knuckle[1], middle[2] - knuckle[2]], inward)) };
};

/** Index to little finger, then the thumb. */
const fingers: Finger[] = [
  finger([[0.239, -0.843, 0.076], [0.237, -0.603, -0.03], [0.158, -0.216, -0.106]], [6.2, 13.6, 25], [-0.2, -0.2, -0.25], [0, 0, 0.3], [0.7, 1.0, 0.95]),
  finger([[-0.001, -0.908, 0.106], [0, -0.636, -0.035], [0.024, -0.223, -0.122]], [7, 15.6, 27.5], [-0.2, -0.25, -0.25], [0, 0, 0.3], [0.7, 1.05, 1.05]),
  finger([[-0.268, -0.761, 0.146], [-0.261, -0.536, -0.026], [-0.164, -0.122, -0.11]], [6.8, 14.8, 27], [-0.2, -0.3, -0.25], [0, 0, 0.36], [0.65, 1.0, 1.1]),
  finger([[-0.469, -0.576, 0.166], [-0.468, -0.406, 0.038], [-0.346, -0.056, -0.041]], [5.6, 11.6, 22.5], [-0.2, -0.3, -0.25], [0, 0.05, 0.5], [0.65, 0.95, 1.15]),
  finger([[0.519, -0.151, 0.234], [0.383, 0.099, 0.131], [0.166, 0.407, 0.028]], [8, 16.5, 27.5], [-0.1, -0.1, -0.1], [0, 0, 0.35], [0.55, 0.45, 0.7], [-0.9, 0, 0.4]),
];

let unpacked: Mesh | undefined;

/** Read the packed model and work out what each joint moves. Done once, the first time a hand is drawn. */
function unpackHand(): Mesh {
  if (unpacked) return unpacked;
  const base = HAND.points;
  const { points, normals, corners, ends, own, every } = unpack(HAND_DATA, HAND, 2, 1);
  const total = points.length / 3;
  const owner = new Uint8Array(total), along = new Float32Array(total), pull = new Float32Array(total * 3);
  for (let i = 0; i < total; i++) {
    const m = (i - base) * 2;
    owner[i] = i < base ? own[i * 2]! : owner[ends[m]!]!;
    along[i] = i < base ? own[i * 2 + 1]! / 6 : (along[ends[m]!]! + along[ends[m + 1]!]!) / 2;
    const reach = fingers[owner[i]!]?.reach;
    if (reach) for (let j = 0; j < 3; j++) {
      const soft = j === 2 ? 6.5 : 2.2;
      pull[i * 3 + j] = 1 - smooth(reach[j]! - soft, reach[j]! + soft * (j === 2 ? 0.6 : 1), along[i]!);
    }
  }
  return (unpacked = { points, normals, open: Float32Array.from(every, (sky) => sky / 255), finger: owner, pull, corners });
}

/** The curl at which the hand is relaxed. */
const RELAXED = 0.4;

/** Bend every finger at its three joints. */
function bend(mesh: Mesh, points: Float32Array, normals: Float32Array, curl: number, activity: number, time: number) {
  points.set(mesh.points);
  normals.set(mesh.normals);
  const bends = fingers.map(({ open, relaxed, closed }, i) => {
    // The fingers move one after the other, like someone idly drumming on the air.
    const drift = activity * (0.11 * Math.sin(time * 0.9 - i * 0.7) + 0.04 * Math.sin(time * 1.7 - i * 1.3));
    const at = clamp(curl + drift * (i === 4 ? 0.5 : 1), 0, 1);
    const [from, to, t] = at < RELAXED ? [open, relaxed, at / RELAXED] : [relaxed, closed, (at - RELAXED) / (1 - RELAXED)];
    return from.map((angle, joint) => angle + (to[joint]! - angle) * t);
  });
  for (let i = 0; i < mesh.finger.length; i++) {
    const which = mesh.finger[i]!;
    if (which > 4 || !mesh.pull[i * 3 + 2]) continue;
    const { joints, axis: [ax, ay, az] } = fingers[which]!;
    const o = i * 3;
    let x = points[o]!, y = points[o + 1]!, z = points[o + 2]!, nx = normals[o]!, ny = normals[o + 1]!, nz = normals[o + 2]!;
    // From the tip inward, so each joint carries the ones before it.
    for (let j = 0; j < 3; j++) {
      const angle = bends[which]![j]! * mesh.pull[o + j]!;
      if (!angle) continue;
      const c = Math.cos(angle), s = Math.sin(angle), [jx, jy, jz] = joints[j]!;
      x -= jx; y -= jy; z -= jz;
      const d = (x * ax + y * ay + z * az) * (1 - c), n = (nx * ax + ny * ay + nz * az) * (1 - c);
      [x, y, z] = [x * c + (ay * z - az * y) * s + ax * d + jx, y * c + (az * x - ax * z) * s + ay * d + jy, z * c + (ax * y - ay * x) * s + az * d + jz];
      [nx, ny, nz] = [nx * c + (ay * nz - az * ny) * s + ax * n, ny * c + (az * nx - ax * nz) * s + ay * n, nz * c + (ax * ny - ay * nx) * s + az * n];
    }
    points[o] = x; points[o + 1] = y; points[o + 2] = z;
    normals[o] = nx; normals[o + 1] = ny; normals[o + 2] = nz;
  }
}

const FLOOR = -1.62;
/** Where to look for something in front, about a character away. */
const EDGES = [[0.022, 0], [-0.022, 0], [0, 0.03], [0, -0.03]] as const;

function createHand(curl: number, activity: number, shadow: boolean, roll: number): Figure {
  const lean = Math.abs(Math.sin(roll));
  const mesh = unpackHand();
  const points = new Float32Array(mesh.points.length), normals = new Float32Array(mesh.normals.length);
  const hit: Hit = { depth: 0, a: 0, b: 0, c: 0, u: 0, v: 0, w: 0 }, blocker: Hit = { ...hit };
  return {
    // A hand on its side needs more width.
    unit: 194, fit: 0.5 - 0.1 * lean, roll, reach: 1.25, originY: 250, bounds: [1.35, 1.3, -1.8], front: 0, pitch: 0.38, light: [-0.62, 0.5],
    trace({ right, up, toward, light, pitch, time }) {
      bend(mesh, points, normals, curl, activity, time);
      const lift = Math.sin(time * 0.8) * 0.045;
      const eye = look(points, mesh.corners, right, up, toward);
      const across = unit(cross(Math.abs(light[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], light)), above = cross(light, across);
      const lamp = look(points, mesh.corners, across, above, light);
      const at = (values: Float32Array, k: number) => values[hit.a + k]! * hit.u + values[hit.b + k]! * hit.v + values[hit.c + k]! * hit.w;

      // Looking along the floor would stretch the shadow to nothing.
      const slope = Math.max(Math.sin(pitch), 0.09);
      const spread = 1 + lift * 3;

      return (X, screenY, sample) => {
        if (eye(X, screenY - lift, hit)) {
          const n = unit([at(normals, 0), at(normals, 1), at(normals, 2)]);
          const x = at(points, 0) + n[0] * 0.02, y = at(points, 1) + n[1] * 0.02, z = at(points, 2) + n[2] * 0.02;
          const sky = mesh.open[hit.a / 3]! * hit.u + mesh.open[hit.b / 3]! * hit.v + mesh.open[hit.c / 3]! * hit.w;
          const facing = clamp(n[0] * toward[0] + n[1] * toward[1] + n[2] * toward[2], 0, 1);
          let diffuse = Math.max(0, n[0] * light[0] + n[1] * light[1] + n[2] * light[2]);
          const near = x * light[0] + y * light[1] + z * light[2];
          if (diffuse > 0 && lamp(x * across[0] + y * across[1] + z * across[2], x * above[0] + y * above[1] + z * above[2], blocker, near + 0.02)) {
            const gap = blocker.depth - near;
            diffuse *= 1 - 0.8 * smooth(0.02, 0.16, gap);
          }
          // Light from the floor fills the shaded side. Its creases stay dark.
          const fill = 0.23 + 0.15 * Math.max(0, 1 - n[1]) * facing;
          // Where something passes in front, the skin right behind it darkens. That keeps the fingers apart.
          let behind = 0;
          const depth = hit.depth;
          for (const [side, rise] of EDGES) {
            if (eye(X + side, screenY - lift + rise, blocker, depth + 0.04)) behind = Math.max(behind, smooth(0.04, 0.12, blocker.depth - depth));
          }
          sample.light = (fill + 0.84 * diffuse ** 1.5) * (0.3 + 0.7 * sky * sky) * (0.72 + 0.28 * smooth(0, 0.4, facing)) * (1 - 0.6 * behind);
          return true;
        }

        if (!shadow) return false;
        const depth = (FLOOR * Math.cos(pitch) - screenY) / slope;
        const beside = X / (0.5 + 0.35 * lean), away = depth / 0.5;
        const ink = 0.86 * Math.exp(-(beside * beside + away * away) * 1.5 * spread) - lift;
        if (ink < 0.16) return false;
        sample.light = ink;
        sample.ground = true;
        return true;
      };
    },
  };
}

/*
 * A floating hand written in your own words. It turns slowly while its fingers
 * drift, and with `interactive` the palm turns toward the pointer in its own time.
 * The hand is based on a CC BY 4.0 model: see lib/hand-model for the credit.
 *   <AsciiHand interactive align="right" body="#fff" className="h-dvh">
 *     <h1>Made by hand</h1>
 *   </AsciiHand>
 */
export function AsciiHand({ angle = 56, rotate = 0, curl = 0.4, activity = 0.6, shadow = true, rows = 100, ...props }: AsciiHandProps) {
  const close = clamp(curl, 0, 1);
  const drift = clamp(activity, 0, 1);
  const figure = React.useMemo(() => createHand(close, drift, shadow, (rotate * Math.PI) / 180), [close, drift, shadow, rotate]);
  return <AsciiFigure {...props} rows={rows} name="ascii-hand" notes={NOTES} angle={angle} figure={figure} />;
}
