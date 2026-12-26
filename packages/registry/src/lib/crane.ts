/*
 * What Paper Crane does with its paper: folding up, beating its wings, flying
 * around the place it came from, landing there again and lying flat.
 *
 * It only works out poses, there is no drawing in here. Sizes are in sheets (1 is
 * the side of the folded square) and times in seconds. In the scene it flies
 * through, x is to the right, y down and z out of the page.
 */

import { CRANE, CRANE_DATA } from "@/registry/lib/crane-model";
import {
  type Paper, type PaperView, type Turn, type Vec, FLAT, PITCH, between, clamp, foldTo, heading, look, lookBack, mix, readPaper, smooth, unit,
} from "@/registry/lib/paper";

export type CraneState = "card" | "crane" | "flying" | "away";

const add = (a: Vec, b: Vec, by = 1): Vec => [a[0] + b[0] * by, a[1] + b[1] * by, a[2] + b[2] * by];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const size = (a: Vec) => Math.hypot(a[0], a[1], a[2]);
/** How much of a gap closes in `dt` at this rate, whatever the frame rate. */
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

// ---------------------------------------------------------------------------
// The body

interface Wing {
  hinge: Vec;
  along: Vec;
  out: Vec;
  up: Vec;
  /** Every corner: its number, then how far it is along the hinge, away from it and above the wing. */
  corners: [corner: number, along: number, out: number, up: number][];
}

interface Body {
  paper: Paper;
  folded: Float32Array;
  wings: Wing[];
  neck: { corners: number[]; at: Vec };
  tail: { corners: number[]; at: Vec };
}

let shared: Body | undefined;

function crane(): Body {
  if (shared) return shared;
  const paper = readPaper(CRANE, CRANE_DATA), folded = paper.steps[paper.steps.length - 1]!, half = CRANE.packed - CRANE.middle;
  const corner = (i: number): Vec => [folded[i * 3]!, folded[i * 3 + 1]!, folded[i * 3 + 2]!];
  const both = (list: readonly number[]) => list.flatMap((i) => (i < CRANE.middle ? [i] : [i, i + half]));
  const middle = (list: readonly number[]) => both(list).reduce((sum, i, _, all) => add(sum, corner(i), 1 / all.length), [0, 0, 0] as Vec);
  const wings = [0, half].map((other): Wing => {
    const hinge = corner(CRANE.hinge[0] + other), along = unit(add(corner(CRANE.hinge[1] + other), hinge, -1));
    const reach = add(corner(CRANE.tip + other), hinge, -1), out = unit(add(reach, along, -dot(reach, along)));
    let up: Vec = [along[1] * out[2] - along[2] * out[1], along[2] * out[0] - along[0] * out[2], along[0] * out[1] - along[1] * out[0]];
    if (up[1] < 0) up = [-up[0], -up[1], -up[2]];
    return {
      hinge, along, out, up,
      corners: CRANE.wing.map((i) => {
        const from = add(corner(i + other), hinge, -1);
        return [i + other, dot(from, along), dot(from, out), dot(from, up)];
      }),
    };
  });
  shared = {
    paper, folded, wings,
    neck: { corners: both(CRANE.neck), at: middle(CRANE.nape) },
    tail: { corners: both(CRANE.tail), at: middle(CRANE.rump) },
  };
  return shared;
}

export const cranePaper = () => crane().paper;

/**
 * The folded crane with its wings raised by `lift` and curled by `curl`, its head
 * up by `nod` and its tail by `wag`, all in radians.
 */
function hold({ folded, wings, neck, tail }: Body, pose: Float64Array, lift: number, curl: number, nod: number, wag: number) {
  pose.set(folded);
  for (const { hinge, along, out, up, corners } of wings) {
    // A chain of plates: each bends a little further than the one before.
    const joints: [x: number, y: number, angle: number][] = [[0, 0, lift]];
    CRANE.bends.forEach((bend, k) => {
      const [x, y, angle] = joints[k]!, length = bend - (CRANE.bends[k - 1] ?? 0);
      joints.push([x + length * Math.cos(angle), y + length * Math.sin(angle), angle + curl * (0.75 + 0.35 * k)]);
    });
    for (const [i, a, o, h] of corners) {
      let k = 0;
      while (k < CRANE.bends.length && o > CRANE.bends[k]! + 0.006) k++;
      const [x, y, angle] = joints[k]!, far = o - (CRANE.bends[k - 1] ?? 0), c = Math.cos(angle), s = Math.sin(angle);
      const across = x + far * c - h * s, above = y + far * s + h * c;
      for (let n = 0; n < 3; n++) pose[i * 3 + n] = hinge[n]! + along[n]! * a + out[n]! * across + up[n]! * above;
    }
  }
  for (const [part, angle] of [[neck, nod], [tail, -wag]] as const) {
    const c = Math.cos(angle), s = Math.sin(angle);
    for (const i of part.corners) {
      const f = pose[i * 3]! - part.at[0], u = pose[i * 3 + 1]! - part.at[1];
      pose[i * 3] = part.at[0] + f * c - u * s;
      pose[i * 3 + 1] = part.at[1] + f * s + u * c;
    }
  }
}

// ---------------------------------------------------------------------------
// The flight

/** How far it floats in front of the page once it is folded, and where in the scene that is. */
const FLOAT = 0.25, REST = lookBack(0, 0, FLOAT * Math.cos(PITCH));
/** Which way it looks when it sits: to the left and a little toward you. */
const AHEAD: Vec = unit([-0.86, 0, 0.51]);
const COURSE = Math.atan2(AHEAD[2], AHEAD[0]);
/** Where it goes to leave. */
const GONE: Vec = [2.1, -0.25, -5.8];

const FOLD = 1.45, SHAKE = 0.7;
/** The corners get square before anything folds. */
const ROUND = 0.14;
const turned = ([x, y, z]: Vec, angle: number): Vec => [x * Math.cos(angle) + z * Math.sin(angle), y, z * Math.cos(angle) - x * Math.sin(angle)];

/** The tightest turn on its way home, in sheets. */
const BEND = 0.38;

/** A way home that ends the way the crane sits, and how far along it every point is. */
interface Way {
  points: Vec[];
  lengths: number[];
  left: number;
}

/**
 * The shortest way to land from a place and a direction without ever turning
 * tighter than BEND: a turn, then a straight line or a turn the other way, then a turn.
 */
function wayHome(from: Vec, direction: Vec): Way {
  const whole = 2 * Math.PI, around = (angle: number) => ((angle % whole) + whole) % whole;
  const begin = Math.atan2(direction[2], direction[0]), finish = COURSE;
  let best: [side: number, length: number][] = [], least = Infinity;
  const offer = (...parts: [side: number, length: number][]) => {
    const total = parts.reduce((sum, part) => sum + part[1], 0);
    if (total < least) [best, least] = [parts, total];
  };
  for (const a of [1, -1]) {
    for (const b of [1, -1]) {
      // From one turning circle to another.
      const x = REST[0] - b * BEND * Math.sin(finish) - from[0] + a * BEND * Math.sin(begin);
      const z = REST[2] + b * BEND * Math.cos(finish) - from[2] - a * BEND * Math.cos(begin);
      const apart = Math.hypot(x, z), course = Math.atan2(z, x);
      if (a === b || apart > 2 * BEND) {
        const line = a === b ? course : course + a * Math.asin((2 * BEND) / apart);
        const length = a === b ? apart : Math.sqrt(apart * apart - 4 * BEND * BEND);
        offer([a, BEND * around(a * (line - begin))], [0, length], [b, BEND * around(b * (finish - line))]);
      }
      if (a !== b || apart > 4 * BEND) continue;
      for (const c of [1, -1]) {
        // Too close for a straight line: a third circle that touches both.
        const open = c * Math.acos(apart / (4 * BEND)), first = course + open + (a * Math.PI) / 2, last = course + Math.PI - open + (a * Math.PI) / 2;
        offer([a, BEND * around(a * (first - begin))], [-a, BEND * around(-a * (last - first))], [a, BEND * around(a * (finish - last))]);
      }
    }
  }
  const points: Vec[] = [from], lengths = [0], slope = direction[1] / (Math.hypot(direction[0], direction[2]) || 1);
  let [x, , z] = from, angle = begin, gone = 0;
  for (const [side, length] of best) {
    const pieces = Math.ceil(length / 0.05), piece = length / pieces, by = (side * piece) / BEND;
    const chord = side ? 2 * BEND * Math.sin(piece / BEND / 2) : piece;
    for (let k = 0; k < pieces; k++) {
      x += chord * Math.cos(angle + by / 2);
      z += chord * Math.sin(angle + by / 2);
      angle += by;
      gone += piece;
      // It keeps climbing or sinking at first, and comes in level.
      const t = gone / least, y = from[1] + (REST[1] - from[1]) * t * t * (3 - 2 * t) + slope * least * t * (1 - t) ** 2;
      lengths.push(lengths[lengths.length - 1]! + size(add([x, y, z], points[points.length - 1]!, -1)));
      points.push([x, y, z]);
    }
  }
  return { points, lengths, left: lengths[lengths.length - 1]! };
}

function along({ points, lengths }: Way, distance: number): { at: Vec; direction: Vec } {
  let k = 1;
  while (k < lengths.length - 1 && lengths[k]! < distance) k++;
  const a = points[k - 1]!, b = points[k]!, step = add(b, a, -1), t = clamp((distance - lengths[k - 1]!) / (lengths[k]! - lengths[k - 1]! || 1));
  // The direction halfway between this piece and the next, so it turns evenly.
  const next = points[k + 1], after = next ? add(next, b, -1) : step, before = k > 1 ? add(a, points[k - 2]!, -1) : step;
  const into = unit(add(before, step)), out = unit(add(step, after));
  return { at: add(a, step, t), direction: unit([mix(into[0], out[0], t), mix(into[1], out[1], t), mix(into[2], out[2], t)]) };
}

export interface CraneView extends PaperView {
  /** How round the corners of the sheet are: 1 like the card, 0 square. */
  round: number;
  /** How far the sides of a card that isn't square are folded back, 0 to 1. */
  tuck: number;
  /** Below 1 while it flies out of sight. */
  opacity: number;
}

export interface Crane {
  readonly view: CraneView;
  /** What it has finished becoming, or null while it is still on its way. */
  readonly settled: CraneState | null;
  /** Starts acting out a state, or is in it at once. */
  go(state: CraneState, atOnce?: boolean): void;
  /** Moves on by `dt` seconds. False when there is nothing left to move. */
  step(dt: number): boolean;
  /** Shakes its wings once, if it sits. */
  ruffle(): void;
  /** Set by the component. */
  options: {
    /** The card isn't square, so its sides have to go first. */
    wide: boolean;
    /** How far it flies, in sheets. */
    reach: number;
    /** Where to fly on screen, in sheets from the middle of the card. */
    lead: { x: number; y: number } | null;
    /** How far it is turned around while it sits, in radians. */
    spin: number;
    /** Pressed into the page, 0 to 1, before it folds. */
    press: number;
    /** The light on it once it is off the page, from -1 to 1, so paper in the color of the page stands out from it. */
    ambient: number;
  };
}

export function createCrane(): Crane {
  const body = crane(), pose = new Float64Array(body.paper.corners * 3);
  const view: CraneView = { pose, turn: FLAT, at: [0, 0, 0], pressed: 0, shadow: 0, ambient: 0, round: 1, tuck: 0, opacity: 1 };
  const options: Crane["options"] = { wide: false, reach: 1, lead: null, spin: 0, press: 0, ambient: 0 };
  let goal: CraneState = "card", settled: CraneState | null = "card";
  /** How much paper has been folded, in seconds, and how fast that goes. */
  let folded = 0, pace = 0;
  let air = false, aloft = 0, clock = 0, way: Way | null = null;
  // Where it is and where it is headed: a course around the compass, a slope, and how fast it turns.
  let at: Vec = REST, direction: Vec = AHEAD, course = COURSE, slope = 0, rate = 0, speed = 0;
  let turn: Turn = FLAT, bank = 0, spin = 0, beat = 0, effort = 0, glide = 0, shaking = 0;
  /** The middle of the loop it flies, and its size to the side and into the page. */
  let loop: [x: number, y: number, z: number, wide: number, deep: number] | null = null;

  const start = () => (options.wide ? 0.44 : ROUND);
  const end = () => start() + FOLD;

  /** Turns toward a spot and flies on. */
  function steer(aim: Vec, pace: number, dt: number) {
    const to = add(aim, at, -1), off = Math.atan2(to[2], to[0]) - course;
    rate += (clamp(Math.atan2(Math.sin(off), Math.cos(off)) * 3.4, -3, 3) * smooth(0, 0.4, speed) - rate) * ease(8, dt);
    course += rate * dt;
    slope += (clamp(to[1] / (Math.hypot(to[0], to[2]) || 1), -0.8, 0.8) - slope) * ease(3, dt);
    speed += (pace - speed) * ease(2.3, dt);
    direction = unit([Math.cos(course), slope, Math.sin(course)]);
    at = add(at, direction, speed * dt);
  }

  /** Cruises around the card, or around the pointer. */
  function roam(dt: number) {
    const { lead, reach } = options, near = 0.97 * Math.min(1, reach), far = 1.43 * reach ** 0.6;
    const spot = lead ? lookBack(lead.x, lead.y, 0) : null;
    const next = spot ? [spot[0], spot[1], 0, 0.42, 0.5] : [0, REST[1] - 0.08, (near - far) / 2, 0.93 * reach, (near + far) / 2];
    loop = (loop ? loop.map((v, k) => v + (next[k]! - v) * ease(3, dt)) : next) as NonNullable<typeof loop>;
    const [x, y, z, wide, deep] = loop, stretch = 1 + 0.1 * Math.sin(clock * 0.43);
    // Aims at a spot a bit further around the loop.
    const angle = Math.atan2(-(at[0] - x) / wide, (at[2] - z) / deep) + 0.75;
    const height = y - 0.1 - 0.1 * Math.sin(angle + 0.8) - 0.05 * Math.sin(clock * 0.7);
    const pace = 1.12 * clamp(Math.sqrt(reach), 0.6, 2) * smooth(0.25, 1.3, aloft);
    steer([x - Math.sin(angle) * wide * stretch, height, z + Math.cos(angle) * deep], pace, dt);
  }

  function land(dt: number) {
    const off = add(REST, at, -1);
    if (!way && size(off) < 0.12) {
      // It has hardly left.
      at = add(at, off, ease(8, dt));
      speed = rate = 0;
      air = size(off) > 0.001;
      return;
    }
    way ??= wayHome(at, direction);
    // As fast as it needs to be back soon, and slower the closer it gets.
    const all = way.lengths[way.lengths.length - 1]!, wanted = Math.min(clamp(all / 1.9, 1.15, 5), way.left * 2.3 + 0.03);
    speed += (wanted - speed) * ease(wanted < speed ? 9 : 3, dt);
    way.left = Math.max(0, way.left - speed * dt);
    const spot = along(way, all - way.left), before = course;
    ({ at, direction } = spot);
    course = Math.atan2(direction[2], direction[0]);
    slope = direction[1] / Math.hypot(direction[0], direction[2]);
    rate = Math.atan2(Math.sin(course - before), Math.cos(course - before)) / dt;
    if (way.left > 0.001) return;
    way = null;
    air = false;
    speed = rate = 0;
  }

  /** Beats its wings while it flies, and poses it. */
  function posture(dt: number) {
    const home = goal === "card" || goal === "crane", landing = way ? 1 - smooth(0.05, 0.5, way.left) : 0;
    const push = clamp(speed < 0.8 ? 1 : 0.65 - direction[1] * 1.4);
    const coast = air && goal === "flying" && !options.lead && aloft > 2.5 ? smooth(0.95, 1.35, Math.sin(clock * 1.05) + Math.sin(clock * 0.41 + 1)) : 0;
    glide += (coast - glide) * ease(4, dt);
    // Its wings are still again by the time it sits.
    effort += ((air ? mix(0.42, 0.7, push) * (home ? smooth(0, 0.14, way?.left ?? 0) : 1) : 0) - effort) * ease(air ? 5 : 9, dt);
    shaking = Math.max(0, shaking - dt);
    const shake = 0.2 * Math.sin((shaking / SHAKE) * Math.PI);
    beat += dt * 2 * Math.PI * (shake ? 5.2 : mix(2.25, 2.7, landing) * mix(1, 0.55, glide));
    const swing = effort * mix(1, 0.12, glide) + shake, flight = clamp(effort / 0.42);
    const lift = flight * mix(-0.12, 0.06, glide) + swing * Math.sin(beat), curl = -swing * 0.42 * Math.cos(beat);
    bank += (clamp(rate * 0.27, -0.8, 0.8) - bank) * ease(6, dt);
    hold(body, pose, lift, curl, (0.05 * flight + 0.07 * swing) * Math.sin(beat + 2.6), 0.12 * swing * Math.sin(beat + 0.9));
    const go = air ? smooth(0.04, 0.5, speed) : 0, nose = 0.05 * swing * Math.sin(beat + 0.8) + 0.2 * landing * go;
    const moving = heading([direction[0], direction[1] * 0.7, direction[2]], bank * go, nose);
    turn = between(turn, between(heading(turned(AHEAD, spin)), moving, go), ease(air ? 11 : 14, dt));
    view.at = look(at);
    view.at[1] -= 0.035 * flight * swing * Math.sin(beat + 2.2);
    view.turn = turn;
    view.pressed = 1;
    view.ambient = options.ambient;
    view.shadow = clamp(1 - go * 0.55 - clamp(-at[2] / 1.07) * 0.45);
    view.opacity = 1 - smooth(-2.4, -5.2, at[2]);
    view.round = 0;
    view.tuck = 1;
  }

  /** Somewhere between lying flat and a finished crane. */
  function paper() {
    const t = clamp((folded - start()) / FOLD), bend = smooth(0, 1, t) * 0.65 + t * t * t * (t * (6 * t - 15) + 10) * 0.35;
    // Paper that was folded springs up once more before it lies flat.
    const spring = 0.05 * Math.sin(Math.PI * clamp(t / 0.22)) * clamp(-pace);
    foldTo(body.paper, bend + spring, pose);
    const around = clamp((t - 0.18) / 0.82);
    view.turn = turn = between(FLAT, heading(turned(AHEAD, spin)), around * around * around * (around * (6 * around - 15) + 10));
    view.at = [0, -0.036 * Math.sin(Math.PI * t), mix(-0.1 * options.press * (1 - smooth(0, 0.3, t)), FLOAT, smooth(0, 0.8, t))];
    view.pressed = smooth(0.7, 0.95, bend);
    view.shadow = smooth(0, 0.3, t);
    view.ambient = options.ambient * view.shadow;
    view.round = 1 - smooth(0, ROUND, folded);
    view.tuck = options.wide ? smooth(ROUND, 0.54, folded) : 0;
    view.opacity = 1;
  }

  const bird: Crane = {
    view,
    options,
    get settled() {
      return settled;
    },
    go(state, atOnce = false) {
      if (state === goal && !atOnce) return;
      if (atOnce) {
        folded = state === "card" ? 0 : end();
        pace = effort = glide = bank = speed = rate = aloft = 0;
        air = state === "flying" || state === "away";
        at = state === "away" ? GONE : REST;
        turn = state === "card" ? FLAT : heading(turned(AHEAD, spin));
        way = null;
      } else if (goal === "away" && view.opacity < 0.05) {
        // Out of sight it can turn around at once: it comes back facing you.
        const [x, , z] = add(REST, at, -1);
        course = Math.atan2(z, x);
        direction = [Math.cos(course), 0, Math.sin(course)];
        slope = rate = 0;
        speed = 1.2;
      }
      goal = state;
      settled = null;
      if (atOnce) bird.step(1e-3);
    },
    step(dt) {
      if (dt <= 0) return true;
      const steps = Math.ceil(dt / 0.017), h = dt / steps;
      for (let k = 0; k < steps; k++) {
        spin += (options.spin - spin) * ease(14, h);
        const open = goal === "card" && !air && effort < 0.012;
        if (open || folded < end()) {
          pace += ((open ? -1.1 : 1) - pace) * ease(12, h);
          folded = clamp(folded + pace * h, 0, end());
          if (folded >= end()) pace = 0;
        }
        if (folded < end()) {
          paper();
          effort = 0;
          continue;
        }
        if (goal === "flying" || goal === "away") {
          if (!air) {
            air = true;
            aloft = clock = slope = 0;
            at = REST;
            course = COURSE;
            loop = null;
          }
          way = null;
          aloft += h;
          clock += h;
          if (goal === "flying") roam(h);
          else steer(GONE, 2.3 * smooth(0.2, 1.6, aloft), h);
        } else if (air) land(h);
        posture(h);
      }
      const sits = folded >= end() && !air && effort < 0.012;
      const done = { card: folded <= 0, crane: sits, flying: air && aloft > 0.9, away: air && !view.opacity }[goal];
      settled = done ? goal : null;
      if (settled === "card" || settled === "away") return false;
      return settled !== "crane" || shaking > 0 || Math.abs(options.spin - spin) > 0.001;
    },
    ruffle() {
      if (settled === "crane") shaking = SHAKE;
    },
  };
  return bird;
}
