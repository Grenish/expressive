import { clamp, smooth, type Vec } from "@/registry/lib/ascii-figure";
import { cross, unit, unpack, type Unpacked } from "@/registry/lib/ascii-mesh";
import { HEAD, HEAD_DATA, LEG, LEG_DATA } from "@/registry/lib/loong-model";

/*
 * How the loong flies and what it's made of. The head steers, and every part of
 * the body follows the exact way the head took. One unit is a sixth of the
 * page's height, x runs right, y up and z toward the viewer.
 */

/** Neck to tail, and the gap between the places the trail remembers. */
export const LENGTH = 16;
const GAP = 0.06, KEPT = Math.ceil((LENGTH + 1) / GAP);
/** Closest it can turn, and how far from the pointer it circles. */
const TURN = 0.95, ORBIT = 1.6;

const TAU = Math.PI * 2;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The way it flies when nobody asks for anything: a wide figure of eight, passing in front of itself and then behind. */
export function circuit([wide, high]: readonly [number, number]) {
  const across = wide >= high;
  const long = clamp((across ? wide : high) - 1.45, 1.2, 4.6), short = clamp((across ? high : wide) - 1.25, 0.9, 1.85);
  const COUNT = 360, points: Vec[] = [], marks = [0];
  for (let i = 0; i <= COUNT; i++) {
    const t = (i / COUNT) * TAU, a = long * Math.sin(t), b = short * Math.sin(t * 2), z = 0.8 * Math.cos(t);
    points.push(across ? [a, b, z] : [b, a, z]);
    if (i) marks.push(marks[i - 1]! + Math.hypot(...([0, 1, 2] as const).map((k) => points[i]![k] - points[i - 1]![k])));
  }
  const lap = marks[COUNT]!;
  return {
    lap,
    /** How far from the middle it can circle with its head still on the page. */
    room: [Math.max(0, wide - ORBIT - 0.95), Math.max(0, high - ORBIT - 0.95)] as const,
    /** Past this it is about to put its nose over the edge. */
    edge: [Math.max(0.5, wide - 1.45), Math.max(0.5, high - 1.45)] as const,
    /** The widest circle that fits. */
    ring: Math.max(TURN + 0.1, Math.min(wide, high) - 0.4),
    at(along: number): Vec {
      const s = ((along % lap) + lap) % lap;
      let lo = 0, hi = COUNT;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (marks[m]! <= s) lo = m; else hi = m; }
      const t = (s - marks[lo]!) / (marks[hi]! - marks[lo]! || 1), p = points[lo]!, q = points[hi]!;
      return [mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t)];
    },
  };
}
type Circuit = ReturnType<typeof circuit>;

export interface Flight {
  time: number;
  /** Where the head has been, newest first and evenly spaced, and how far it has come since the newest. */
  trail: Float32Array;
  since: number;
  head: Vec;
  heading: Vec;
  speed: number;
  /** Distance flown in all, and along its own circuit. */
  flown: number;
  along: number;
  pearl: Vec;
  /** How hot its breath is, 0 to 1. */
  heat: number;
}

/** Already on its way, with the whole body strung out along the circuit. */
export function launch(way: Circuit, along: number): Flight {
  const trail = new Float32Array(KEPT * 3);
  for (let i = 0; i < KEPT; i++) trail.set(way.at(along - i * GAP), i * 3);
  const head = way.at(along), next = way.at(along + 0.1);
  return {
    time: 0, trail, since: 0, head, heading: unit([next[0] - head[0], next[1] - head[1], next[2] - head[2]]),
    speed: 1, flown: 40, along, pearl: way.at(along + LEAD), heat: 0,
  };
}
/** How far ahead of the neck the pearl floats. */
const LEAD = 3.1;

/** Fly on until `time`. */
export function fly(flight: Flight, way: Circuit, time: number, pointer: readonly [number, number] | null, pressing: boolean, pace: number, breath: boolean) {
  let left = clamp(time - flight.time, 0, 0.4);
  flight.time = time;
  while (left > 0) {
    const dt = Math.min(left, 0.03);
    left -= dt;
    const { head, heading } = flight;
    let goal: Vec, speed = pace;
    if (pointer) {
      // Race to the pointer, then coil around it.
      const x = head[0] - clamp(pointer[0], -way.room[0], way.room[0]), y = head[1] - clamp(pointer[1], -way.room[1], way.room[1]), away = Math.hypot(x, y) || 1;
      const ring = Math.min(way.ring, ORBIT + 0.35 * Math.sin(flight.flown * 0.37)), side = x * heading[1] - y * heading[0] >= 0 ? 1 : -1;
      const inward = Math.atan(1.5 * (away - ring)), c = Math.cos(inward) * side, s = Math.sin(inward);
      goal = [(-y * c - x * s) / away, (x * c - y * s) / away, clamp(0.85 * Math.sin(flight.flown * 0.55) - head[2], -0.6, 0.6)];
      // Heading out over an edge, it takes the shorter turn back, whichever way it was going to go.
      const back = [0, 1].map((k) => -Math.sign(head[k]!) * Math.max(0, Math.abs(head[k]!) - way.edge[k]!));
      if (back[0]! * heading[0] + back[1]! * heading[1] < 0) {
        const turn = back[1]! * heading[0] - back[0]! * heading[1] >= 0 ? 1 : -1;
        goal = [-heading[1] * turn, heading[0] * turn, goal[2]];
      }
      speed *= 1 + clamp(away - ring, 0, 3) * 0.75;
      // When it's sent off later, it picks up its circuit from the nearest place.
      let best = Infinity;
      for (let i = 0; i < 40; i++) {
        const p = way.at((i / 40) * way.lap), gap = Math.hypot(p[0] - head[0], p[1] - head[1], p[2] - head[2]);
        if (gap < best) { best = gap; flight.along = (i / 40) * way.lap; }
      }
    } else {
      const p = way.at(flight.along + 0.7);
      goal = unit([p[0] - head[0], p[1] - head[1], p[2] - head[2]]);
      const near = way.at(flight.along);
      // Wait for the loong if it's still on its way back.
      flight.along += flight.speed * dt * clamp(1.6 - Math.hypot(near[0] - head[0], near[1] - head[1]), 0, 1);
    }
    flight.speed += (speed - flight.speed) * (1 - Math.exp(-dt * 1.8));
    // Turn toward the goal, but never in a tighter circle than the body can follow.
    const want = unit(goal), most = (flight.speed / TURN) * dt, angle = Math.acos(clamp(dot(heading, want), -1, 1));
    const share = angle < 1e-4 ? 1 : Math.min(1, most / angle, 1 - Math.exp(-dt * 7) + most / 4);
    // Straight behind, any side will do.
    const nudge = angle > 3 ? 0.4 : 0;
    flight.heading = unit([mix(heading[0], want[0], share) - heading[1] * nudge, mix(heading[1], want[1], share) + heading[0] * nudge, mix(heading[2], want[2], share)]);
    const step = flight.speed * dt;
    flight.head = [head[0] + flight.heading[0] * step, head[1] + flight.heading[1] * step, clamp(head[2] + flight.heading[2] * step, -1.1, 1.1)];
    flight.flown += step;
    flight.since += step;
    while (flight.since >= GAP) {
      flight.since -= GAP;
      flight.trail.copyWithin(3, 0, KEPT * 3 - 3);
      const back = flight.since;
      flight.trail.set([flight.head[0] - flight.heading[0] * back, flight.head[1] - flight.heading[1] * back, flight.head[2] - flight.heading[2] * back]);
    }
    const lure: Vec = pointer ? [pointer[0], pointer[1], 0] : way.at(flight.along + LEAD);
    const ease = 1 - Math.exp(-dt * (pointer ? 9 : 2.2));
    flight.pearl = [mix(flight.pearl[0], lure[0], ease), mix(flight.pearl[1], lure[1], ease), mix(flight.pearl[2], lure[2], ease)];
    // It roars when held, and now and then by itself.
    const roar = breath && (pressing || (!pointer && (time + 6) % 17 < 1.7));
    flight.heat += ((roar ? 1 : 0) - flight.heat) * (1 - Math.exp(-dt * (roar ? 5 : 3)));
  }
}

/** What a point belongs to. */
export const BODY = 0, SKIN = 1, HAIR = 2, HORN = 3, EYE = 4, MOUTH = 5;

/** The whole loong for one moment. */
export interface Shape {
  points: Float32Array;
  normals: Float32Array;
  /** What it belongs to, then two numbers: how far down and around the body, the open sky on the sculpted parts, or the place along and across a lock of hair. */
  kind: Uint8Array;
  first: Float32Array;
  second: Float32Array;
  corners: Uint16Array;
  /** How many corners are in use, and where the ones without a back start. */
  count: number;
  thin: number;
  /** For the fire: where the mouth is, the way it blows, and the size of the head there. */
  mouth: Vec;
  blow: Vec;
  size: number;
  /** Where each eye looks: the right one, then the left. */
  gaze: readonly [Vec, Vec];
}

const SEGMENTS = 14, STATIONS = 118;
const HINGE = [0.3, -0.17] as const;
/** How far the head reaches into the neck. */
const NECK = 0.42;

interface Sculpt extends Unpacked { kind: Uint8Array; jaw: Float32Array; mirrored: Uint16Array }
let sculpts: { head: Sculpt; leg: Sculpt } | undefined;

function read(data: string, size: typeof HEAD): Sculpt {
  const mesh = unpack(data, size, 2, 1), total = mesh.points.length / 3;
  const kind = new Uint8Array(total), jaw = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const m = (i - size.points) * 2, a = i < size.points ? i : mesh.ends[m]!, b = i < size.points ? i : mesh.ends[m + 1]!;
    kind[i] = mesh.own[a * 2]! || SKIN;
    jaw[i] = (mesh.own[a * 2 + 1]! + mesh.own[b * 2 + 1]!) / 510;
  }
  const mirrored = mesh.corners.slice();
  for (let t = 0; t < mirrored.length; t += 3) { mirrored[t] = mesh.corners[t + 1]!; mirrored[t + 1] = mesh.corners[t]!; }
  return { ...mesh, kind, jaw, mirrored };
}

/** Where a lock grows from: how far down the neck and around it, then its length, width and lift. */
const mane = Array.from({ length: 26 }, (_, i) => {
  const ring = i % 2, t = (Math.floor(i / 2) + 0.5) / 13, hash = (Math.sin(i * 91.7) * 4375.5) % 1;
  return { from: -0.28 + ring * 0.3, around: (t - 0.5) * 4.5, long: 1.15 + 0.35 * hash - Math.abs(t - 0.5) * 0.5 - ring * 0.1, wide: 0.115, lift: 0.32 + 0.12 * hash, beat: hash * 5 + i };
});

/** Radius of the body, `s` from the neck. */
const girth = (s: number) => {
  const t = s / LENGTH;
  return 0.31 + 0.1 * smooth(0, 0.22, t) - 0.35 * smooth(0.45, 1, t) ** 1.15;
};
/** Closer is larger, just enough to feel it. */
const swell = (z: number) => 1 + 0.16 * z;

/** Leg places down the body, with the side and the start of each stride. */
const LEGS = [[2.5, 1, 0], [2.7, -1, 2.4], [7.7, 1, 3.6], [7.9, -1, 0.9]] as const;

export function createShape(): Shape {
  sculpts ??= { head: read(HEAD_DATA, HEAD), leg: read(LEG_DATA, LEG) };
  const room = (STATIONS + 1) * (SEGMENTS + 1) + (sculpts.head.kind.length + sculpts.leg.kind.length * 4) + 2200;
  return {
    points: new Float32Array(room * 3), normals: new Float32Array(room * 3), kind: new Uint8Array(room), first: new Float32Array(room), second: new Float32Array(room),
    corners: new Uint16Array(STATIONS * SEGMENTS * 6 + sculpts.head.corners.length + sculpts.leg.corners.length * 4 + 9000),
    count: 0, thin: 0, mouth: [0, 0, 0], blow: [1, 0, 0], size: 1, gaze: [[0, 0, 1], [0, 0, -1]],
  };
}

/** Which way its back faces: up the page, leaning toward the viewer. That rolls it through every turn. */
const SKY = unit([0, 1, 0.4]);

/** Build the loong around its trail. */
export function pose(shape: Shape, flight: Flight, activity: number) {
  const { points, normals, kind, first, second, corners } = shape, { head, leg } = sculpts!;
  const { trail, since, flown, time } = flight;
  let n = 0, c = 0;
  const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, k: number, a: number, b: number) => {
    const o = n * 3;
    points[o] = x; points[o + 1] = y; points[o + 2] = z;
    normals[o] = nx; normals[o + 1] = ny; normals[o + 2] = nz;
    kind[n] = k; first[n] = a; second[n] = b;
    return n++;
  };

  // The spine: the trail, with waves that stay put in the air while the body slides through them.
  const place = (s: number): Vec => {
    if (s <= since) {
      const t = s;
      return [flight.head[0] - flight.heading[0] * t, flight.head[1] - flight.heading[1] * t, flight.head[2] - flight.heading[2] * t];
    }
    const at = Math.min((s - since) / GAP, KEPT - 1.001), i = Math.floor(at), t = at - i, o = i * 3;
    return [mix(trail[o]!, trail[o + 3]!, t), mix(trail[o + 1]!, trail[o + 4]!, t), mix(trail[o + 2]!, trail[o + 5]!, t)];
  };
  const spine: Vec[] = [], ahead: Vec[] = [], back: Vec[] = [], side: Vec[] = [];
  const step = LENGTH / STATIONS;
  for (let i = 0; i <= STATIONS; i++) {
    const s = i * step, p = place(s), q = place(Math.max(0, s - 0.15)), r = place(s + 0.15);
    const t = unit([q[0] - r[0], q[1] - r[1], q[2] - r[2]]);
    const wave = (0.08 + 0.24 * activity) * smooth(0, 2.2, s) * Math.sin((flown - s) * 2.35 - time * 0.9);
    const lean = Math.hypot(t[0], t[1]) || 1;
    spine.push([p[0] - (t[1] / lean) * wave, p[1] + (t[0] / lean) * wave, p[2]]);
  }
  for (let i = 0; i <= STATIONS; i++) {
    const p = spine[Math.max(0, i - 1)]!, q = spine[Math.min(STATIONS, i + 1)]!;
    const t = unit([p[0] - q[0], p[1] - q[1], p[2] - q[2]]), along = dot(SKY, t);
    const last = back[i - 1] ?? SKY, keep = dot(last, t);
    const up = unit([0, 1, 2].map((k) => SKY[k]! - t[k]! * along + 0.12 * (last[k]! - t[k]! * keep)) as unknown as Vec);
    ahead.push(t); back.push(up); side.push(cross(t, up));
  }
  /** A place on the body: `s` down from the neck, `turn` around from the back, `out` from its middle. */
  const on = (s: number, turn: number, out: number): Vec => {
    const at = clamp(s / step, 0, STATIONS - 0.001), i = Math.floor(at), t = at - i, p = spine[i]!, q = spine[i + 1]!, d = back[i]!, e = side[i]!, f = ahead[i]!;
    const over = s < 0 ? -s : s > LENGTH ? LENGTH - s : 0, co = Math.cos(turn) * out, si = Math.sin(turn) * out;
    return [0, 1, 2].map((k) => mix(p[k]!, q[k]!, t) + f[k]! * over + d[k]! * co + e[k]! * si) as unknown as Vec;
  };

  for (let i = 0; i <= STATIONS; i++) {
    const s = i * step, p = spine[i]!, d = back[i]!, e = side[i]!, r = girth(s) * swell(p[2]);
    for (let j = 0; j <= SEGMENTS; j++) {
      const a = (j / SEGMENTS) * TAU, co = Math.cos(a), si = Math.sin(a);
      const nx = d[0] * co + e[0] * si, ny = d[1] * co + e[1] * si, nz = d[2] * co + e[2] * si;
      const v = put(p[0] + nx * r, p[1] + ny * r, p[2] + nz * r, nx, ny, nz, BODY, s, a);
      if (i && j) {
        const w = v - SEGMENTS - 1;
        corners[c++] = w - 1; corners[c++] = v - 1; corners[c++] = w;
        corners[c++] = v - 1; corners[c++] = v; corners[c++] = w;
      }
    }
  }

  const add = (sculpt: Sculpt, o: Vec, x: Vec, y: Vec, z: Vec, scale: number, flip: boolean, bend: (px: number, py: number, jaw: number) => readonly [number, number, number]) => {
    const base = n;
    for (let i = 0; i < sculpt.kind.length; i++) {
      const k = i * 3, [px, py, turn] = bend(sculpt.points[k]!, sculpt.points[k + 1]!, sculpt.jaw[i]!), pz = sculpt.points[k + 2]!;
      const co = Math.cos(turn), si = Math.sin(turn), mx = sculpt.normals[k]!, my = sculpt.normals[k + 1]!, mz = sculpt.normals[k + 2]!;
      const nx = mx * co - my * si, ny = mx * si + my * co;
      put(o[0] + (x[0] * px + y[0] * py + z[0] * pz) * scale, o[1] + (x[1] * px + y[1] * py + z[1] * pz) * scale, o[2] + (x[2] * px + y[2] * py + z[2] * pz) * scale,
        x[0] * nx + y[0] * ny + z[0] * mz, x[1] * nx + y[1] * ny + z[1] * mz, x[2] * nx + y[2] * ny + z[2] * mz, sculpt.kind[i]!, sculpt.every[i]! / 255, pz);
    }
    const list = flip ? sculpt.mirrored : sculpt.corners;
    for (let i = 0; i < list.length; i++) corners[c++] = base + list[i]!;
  };

  // The head glances at the pearl, as far as its neck lets it.
  const neck = spine[0]!, size = swell(neck[2]) * 1.02;
  const wish = unit([flight.pearl[0] - neck[0], flight.pearl[1] - neck[1], flight.pearl[2] - neck[2]]), agree = dot(wish, ahead[0]!);
  const glance = 0.55 * smooth(-0.4, 0.6, agree);
  const hx = unit([0, 1, 2].map((k) => ahead[0]![k]! + wish[k]! * glance) as unknown as Vec);
  const tip = dot(SKY, hx), hy = unit([0, 1, 2].map((k) => SKY[k]! - hx[k]! * tip + 0.06 * back[0]![k]!) as unknown as Vec), upright = unit([0, 1, 2].map((k) => hy[k]! - hx[k]! * dot(hy, hx)) as unknown as Vec);
  const hz = cross(hx, upright);
  const origin = [0, 1, 2].map((k) => neck[k]! + hx[k]! * NECK * size) as unknown as Vec;
  // Sculpted wide open. At rest it breathes with its mouth half closed.
  const gape = 0.08 - 0.07 * Math.sin(time * 1.1) - flight.heat * 0.26;
  add(head, origin, hx, upright, hz, size, false, (px, py, jaw) => {
    if (!jaw) return [px, py, 0];
    const turn = gape * jaw, co = Math.cos(turn), si = Math.sin(turn), x = px - HINGE[0], y = py - HINGE[1];
    return [HINGE[0] + x * co - y * si, HINGE[1] + x * si + y * co, turn];
  });
  const onHead = (x: number, y: number, z: number): Vec => [0, 1, 2].map((k) => origin[k]! + (hx[k]! * x + upright[k]! * y + hz[k]! * z) * size) as unknown as Vec;
  shape.mouth = onHead(1.05, -0.2, 0);
  shape.blow = unit([0, 1, 2].map((k) => hx[k]! - upright[k]! * 0.24) as unknown as Vec);
  shape.size = size;
  const stare = (hand: number) => unit([0, 1, 2].map((k) => hz[k]! * hand + hx[k]! * 0.35 + wish[k]! * 0.45) as unknown as Vec);
  shape.gaze = [stare(1), stare(-1)];

  for (const [s, hand, start] of LEGS) {
    const i = Math.round(s / step), scale = swell(spine[i]![2]) * (s < 5 ? 1.08 : 0.98), r = girth(s);
    const stride = Math.sin(time * 1.5 + start) * (0.12 + 0.3 * activity) + (s < 5 ? 0.12 : -0.18), out = 0.22 + 0.16 * Math.sin(time * 1.1 + start * 2);
    const co = Math.cos(stride), si = Math.sin(stride), d = back[i]!, e = side[i]!, f = ahead[i]!;
    const z = [0, 1, 2].map((k) => e[k]! * hand * Math.cos(out) + d[k]! * Math.sin(out)) as unknown as Vec, y = [0, 1, 2].map((k) => d[k]! * Math.cos(out) - e[k]! * hand * Math.sin(out)) as unknown as Vec;
    const at = on(s, hand * 1.95, r * 0.62 * scale);
    add(leg, at, f, y, z, scale, hand < 0, (px, py) => [px * co - py * si, px * si + py * co, stride]);
  }
  shape.thin = c;

  // Hair is flat ribbons that always face the viewer, with normals that make them look round.
  const lock = (from: number, to: number, count: number, at: (t: number) => Vec, wide: (t: number) => number) => {
    let before: Vec | undefined;
    for (let i = 0; i <= count; i++) {
      const t = i / count, p = at(mix(from, to, t)), q = before ?? at(mix(from, to, 0.04)), way = before ? 1 : -1;
      const dx = (p[0] - q[0]) * way, dy = (p[1] - q[1]) * way, l = Math.hypot(dx, dy) || 1, x = -dy / l, y = dx / l, w = wide(t);
      put(p[0] + x * w, p[1] + y * w, p[2], x * 0.8, y * 0.8, 0.6, HAIR, t, 1);
      put(p[0], p[1], p[2] + w * 0.6, 0, 0, 1, HAIR, t, 0);
      const v = put(p[0] - x * w, p[1] - y * w, p[2], -x * 0.8, -y * 0.8, 0.6, HAIR, t, 1);
      if (i) for (const e of [v - 1, v]) { corners[c++] = e - 4; corners[c++] = e - 3; corners[c++] = e - 1; corners[c++] = e - 1; corners[c++] = e - 3; corners[c++] = e; }
      before = p;
    }
  };
  for (const { from, around, long, wide, lift, beat } of mane) {
    lock(0, 1, 5, (t) => {
      const s = from + t * long, sway = Math.sin(time * 2.6 + beat - t * 3.2) * t * (0.1 + 0.12 * activity);
      return on(s, around + sway * 0.7, (girth(Math.max(0, s)) * 0.86 + lift * t * (1.5 - 0.6 * t) + sway * 0.5) * size);
    }, (t) => wide * size * (0.75 + 1.3 * t) * (1 - t) ** 0.8 + 0.008);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.3, long = 0.95 + 0.35 * Math.cos(i * 2.4), big = swell(spine[STATIONS]![2]);
    lock(0, 1, 5, (t) => {
      const sway = Math.sin(time * 2.2 + i - t * 2.6) * 0.14 * t;
      return on(LENGTH - 0.35 + t * long, a, (0.05 + 0.34 * Math.sin(t * 2.3) + sway) * big);
    }, (t) => 0.1 * big * (0.5 + 1.9 * t) * (1 - t) ** 0.8 + 0.008);
  }
  // Two whiskers sweep out from the nose and trail along.
  for (const hand of [1, -1]) {
    const root = onHead(1.36, 0.1, 0.17 * hand);
    lock(0, 1, 12, (t) => {
      // One curls out below the chin and the other above the snout, each trailing off in a loose S.
      const low = hand * Math.sign(hz[2]) > 0, wave = Math.sin(time * 2 - t * 4.6 + hand) * 0.17 * t * t;
      const bend = (low ? 2.3 : 2.75) * t, r = low ? 0.5 : 0.36, z = hand * 0.24 * Math.sin(t * 1.6);
      const x = r * Math.sin(bend) - (low ? 0.55 : 0.75) * t ** 3 + wave * 0.4, y = (low ? -r : r) * (1 - Math.cos(bend)) * 1.15 + wave;
      return [0, 1, 2].map((k) => root[k]! + (hx[k]! * x + upright[k]! * y + hz[k]! * z) * size) as unknown as Vec;
    }, (t) => (0.04 - 0.012 * t) * size);
  }
  // The crest down its back.
  for (let s = 0.55; s < LENGTH - 0.5; s += 0.235) {
    const r = girth(s), high = (0.13 + r * 0.42) * swell(spine[Math.round(s / step)]![2]), flap = 0.12 * Math.sin(time * 2 - s * 2.4);
    const a = on(s, 0, r * 0.9), b = on(s + 0.26, 0, r * 0.9), t = on(s + 0.36, flap, r + high), m = side[Math.round(s / step)]!, face = m[2] < 0 ? -1 : 1;
    for (const [p, w] of [[a, 0], [b, 0], [t, 1]] as const) put(...p, m[0] * face, m[1] * face, Math.abs(m[2]) + 0.2, HAIR, w, 0.5);
    corners[c++] = n - 3; corners[c++] = n - 2; corners[c++] = n - 1;
  }
  shape.count = c;
}
