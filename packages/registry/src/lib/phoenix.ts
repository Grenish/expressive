import { clamp, smooth, type Vec } from "@/registry/lib/ascii-figure";
import { seededRandom } from "@/registry/lib/shader";
import { PHOENIX, PHOENIX_DATA } from "@/registry/lib/phoenix-model";

/*
 * How the phoenix flies, lands, sits, burns and rises. The model faces the viewer with its
 * wings up. One unit is about an eighth of the page's height, x runs right, y
 * up and z toward the viewer. The wings have a shoulder, a wrist and a tip,
 * the head turns on the neck, and the tail is a chain that remembers its curl.
 */

const TAU = Math.PI * 2;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** The same angle, in the lap closest to straight ahead. */
const near = (angle: number) => angle - Math.round(angle / TAU) * TAU;

/** The moments of a rebirth, in seconds: it has burned down, the ashes stir, the fire goes up, it breaks out, it has cooled. */
export const ASHES = 1.8, STIR = 2.4, BLAZE = 3.1, BREAK = 3.95, COOL = 6;

/** The line through its tail, let out to one and a half times the length of the model's. */
const PLUME = 1.5, [ROOT] = PHOENIX.line;
const LINE = PHOENIX.line.map(([x, y, z]): Vec => [ROOT[0] + (x - ROOT[0]) * PLUME, ROOT[1] + (y - ROOT[1]) * PLUME, z]), LINKS = LINE.length - 1;
/** Length and direction of each link of the tail at rest. The directions run on through the curl instead of starting over after a full turn. */
const LINKED = LINE.slice(1).reduce<Array<{ long: number; angle: number }>>((links, [x, y], i) => {
  const dx = x - LINE[i]![0], dy = y - LINE[i]![1], before = links[i - 1]?.angle ?? -Math.PI / 2;
  return [...links, { long: Math.hypot(dx, dy), angle: before + near(Math.atan2(dy, dx) - before) }];
}, []);
/** The tail with its curl to the right at a `trail` of 1, and to the left at -1. In between it hangs down. */
const strand = (trail: number) => LINKED.map(({ long, angle }) => ({ long, angle: (angle + Math.PI / 2) * trail - Math.PI / 2 }));
const root = (bird: Bird) => place(bird, LINE[0]![0] * bird.trail, LINE[0]![1], LINE[0]![2]);

/** What it's doing: flying, flying a lap before it lands, landing, sitting, or about to leap into the air. */
export type Mode = "fly" | "around" | "land" | "sit" | "leap";
/** What it does while it sits, and for how long. */
const ACTS = { preen: 2.9, stretch: 2.6, flap: 2, ruffle: 1.2, flick: 1.8, cry: 1.9 } as const;
type Act = keyof typeof ACTS;

export interface Bird {
  time: number;
  at: Vec;
  going: Vec;
  /** Smaller when it's farther away. */
  size: number;
  /** Lean from upright, clockwise in radians. */
  lean: number;
  /** Which way it's turned, from -1 on the left to 1. */
  face: number;
  /** Which side its tail curls to: the one it comes from. */
  trail: number;
  /** The same for every joint. It turns over like a ribbon, from its root to its end. */
  twist: Float32Array;
  /** Where it is in a wingbeat, and how hard it beats. */
  beat: number;
  effort: number;
  /** How far each wing is folded, 0 to 1: the one on the right of the page, then the one on the left. */
  fold: [number, number];
  /** Where its head turns, nods and tilts to. */
  head: [turn: number, nod: number, tilt: number];
  /** 1 when it stands on its feet, how deep it crouches and how fast that changes, and how far it tips back to land. */
  stand: number;
  dip: number;
  sink: number;
  flare: number;
  /** Puffed up feathers, a shiver, a wagging tail and an open beak, 0 to 1. */
  puff: number;
  shiver: number;
  wag: number;
  cry: number;
  /** The joints of its tail, x y each. */
  tail: Float32Array;
  mode: Mode;
  since: number;
  side: number;
  /** What it does right now, since when, and with which wing. Then when it does the next thing. */
  act: Act | "";
  acted: number;
  hand: number;
  next: number;
  /** What it will do after that. */
  plans: Act[];
  /** Where it looks, and when it looks elsewhere. */
  gaze: [turn: number, nod: number, tilt: number];
  bored: number;
  /** Its feet just left or touched the ground. */
  gust: boolean;
  /** When it caught fire, or -1. */
  lit: number;
  /** When it next burns on its own. */
  due: number;
  pressed: boolean;
  random: () => number;
}

/** What it flies through and toward. */
export interface Sky {
  room: readonly [number, number];
  pointer: readonly [number, number] | null;
  spirit: number;
  rebirth: boolean;
  idle: boolean;
  /** Height of its seat over the bottom of the page. */
  seat: number;
}

/** How far its feet are below its middle. */
const FEET = 2.98;
/** How far its body and its head turn toward the way it flies. */
const TURN = 0.42, LOOK = 0.86;

/** The way it goes by itself: a wide, lazy figure of eight. */
function wander(time: number, [wide, high]: readonly [number, number]): readonly [number, number] {
  const a = time * 0.34 + 0.12;
  return [Math.max(0, wide - 5.1) * Math.sin(a), 0.45 + clamp(high - 4.1, 0, 0.35) * Math.sin(a * 2 + 0.6)];
}

/** Turn a point of the body to where it is on the page. */
function place(bird: Bird, x: number, y: number, z: number): Vec {
  const yaw = bird.face * TURN, cy = Math.cos(yaw), sy = Math.sin(yaw), cl = Math.cos(bird.lean) * bird.size, sl = Math.sin(bird.lean) * bird.size;
  const across = x * cy + z * sy;
  y -= bird.dip;
  return [bird.at[0] + across * cl + y * sl, bird.at[1] - across * sl + y * cl, z * cy - x * sy];
}

/** In full flight with its tail strung out behind, or on its seat with its wings folded. */
export function hatch({ room, idle, seat }: Pick<Sky, "room" | "idle" | "seat">): Bird {
  const [x, y] = idle ? [0, seat + FEET - room[1]] : wander(0, room);
  const bird: Bird = {
    time: 0, at: [x, y, 0], going: [idle ? 0 : 0.7, 0, 0], size: 1, lean: idle ? 0 : 0.12, face: 1, trail: -1, twist: new Float32Array(LINKS + 1).fill(-1), beat: 1.2, effort: idle ? 0.1 : 0.6,
    fold: idle ? [1, 1] : [0, 0], head: [idle ? 0.7 : LOOK, 0, 0], stand: idle ? 1 : 0, dip: 0, sink: 0, flare: 0, puff: 0, shiver: 0, wag: 0, cry: 0,
    tail: new Float32Array((LINKS + 1) * 2), mode: idle ? "sit" : "fly", since: 0, side: 1, act: "", acted: 0, hand: 1, next: 1.6, plans: ["cry", "flick", "stretch", "preen", "flap", "ruffle"], gaze: [0.7, 0, 0], bored: 1.2, gust: false,
    lit: -1, due: 26, pressed: false, random: seededRandom(31),
  };
  string(bird, idle ? 0.5 - room[1] : -99);
  return bird;
}

/** Let the tail hang the way it was sculpted, or lie on the ground. */
function string(bird: Bird, ground = -99) {
  let [x, y] = root(bird);
  bird.tail.set([x, y]);
  strand(bird.trail).forEach(({ long, angle }, i) => {
    x += Math.cos(angle - bird.lean) * long * bird.size; y = Math.max(y + Math.sin(angle - bird.lean) * long * bird.size, ground);
    bird.tail.set([x, y], i * 2 + 2);
  });
}

/** Fly on until `time`, or sit and pass it. */
export function fly(bird: Bird, time: number, { room, pointer, spirit, rebirth, idle, seat }: Sky) {
  let left = clamp(time - bird.time, 0, 0.4);
  const { random } = bird, perch = seat + FEET - room[1], lively = 0.6 + 0.8 * spirit;
  bird.time = time;
  bird.gust = false;
  if (bird.lit < 0 && rebirth && (bird.pressed || time > bird.due)) bird.lit = time;
  bird.pressed = false;
  if (bird.lit >= 0 && time - bird.lit > COOL) { bird.lit = -1; bird.due = time + 34; }
  const free = [Math.max(0, room[0] - 2.9), Math.max(0, room[1] - 3.2)] as const;
  while (left > 0) {
    const dt = Math.min(left, 0.03);
    left -= dt;
    const now = time - left, t = bird.lit < 0 ? -1 : now - bird.lit, gone = t >= ASHES && t < BLAZE + 0.25;
    const ease = (from: number, to: number, rate: number) => from + (to - from) * (1 - Math.exp(-dt * rate));
    const become = (mode: Mode) => { bird.mode = mode; bird.since = now; bird.act = ""; };
    if (gone) {
      // Nothing but ashes. It waits below the page, wrapped in its wings.
      Object.assign(bird, { at: [0, -room[1] - 1.4, 0], going: [0, 0, 0], size: 1, lean: 0, face: 0, fold: [1, 1], head: [0, 0, 0], stand: 0, dip: 0, sink: 0, flare: 0 });
      become("fly");
      string(bird);
      continue;
    }

    // One thing leads to another.
    const rising = t >= BLAZE + 0.25 && t < BREAK + 1.3;
    if (t >= 0 && t < BREAK + 1.3) {
      if (bird.mode !== "sit") become("fly");
    } else if (idle && bird.mode === "fly" && now - bird.since > 0.7) {
      become("around");
      bird.side = Math.sign(bird.going[0]) || 1;
    } else if (!idle && (bird.mode === "around" || bird.mode === "land")) become("fly");
    else if (!idle && bird.mode === "sit") become("leap");
    const since = now - bird.since, { at, going, mode } = bird;

    let goal: readonly [number, number], pull = 1.5, drag = 1.9, size = 1, effort = clamp(0.5 + going[1] * 0.5 + (pointer ? 0.25 : 0) + (t >= 0 ? 0.5 : 0) + 0.25 * Math.sin(time * 0.5), 0.2, 1.3) * (0.55 + 0.9 * spirit), flare = 0;
    if (mode === "around") {
      // Once around the page: out to the side, back through the distance, and in from the other side.
      const u = since / (4.6 / (0.7 + 0.6 * spirit)), wide = Math.max(0.6, Math.min(3, free[0])), start = Math.asin(clamp((at[0] * bird.side) / wide, -0.9, 0.9));
      const lap = mix(since < dt * 1.5 ? start : 0.2, TAU, smooth(-0.35, 1, u) * 1.12 - 0.12), far = (1 - Math.cos(lap)) / 2;
      goal = [bird.side * wide * Math.sin(lap), mix(0.5 + 1.1 * far, perch + 1.5, smooth(0.72, 1, u))];
      size = 1 - 0.46 * far;
      pull = 8; drag = 4;
      effort = 0.55 + 0.5 * smooth(0.45, 0.8, u);
      if (u > 1) become("land");
    } else if (mode === "land") {
      goal = [0, perch + 1.5 * (1 - smooth(0.1, 1.25, since))];
      pull = 26; drag = 9;
      effort = 1.35;
      flare = 1 - smooth(1, 1.35, since);
      if (since > 1.2 && at[1] - perch < 0.05) {
        become("sit");
        bird.sink = 2.6;
        bird.gust = true;
        bird.next = now + 0.9;
        bird.plans = [...bird.plans.filter((act) => act !== "ruffle"), "ruffle"];
        bird.bored = now + 0.5;
      }
    } else if (mode === "sit" || mode === "leap") {
      goal = [0, perch];
      pull = 90; drag = 19;
      effort = 0.06;
      if (mode === "leap") {
        // Down on its heels with its wings up, and off.
        effort = 0.9;
        if (since > 0.55) {
          become("fly");
          bird.side = Math.sign(bird.face) || 1;
          bird.going = [bird.side * 1.6, 5.4, 0];
          bird.beat = Math.PI * 0.55;
          bird.effort = 1.6;
          bird.sink = -4;
          bird.gust = true;
          continue;
        }
      }
    } else if (t >= 0 && t < BREAK + 1.3) {
      // It burns where the pyre is, whatever the pointer does.
      goal = rising ? [0, 0.75] : [0, 0.2];
      if (!rising) pull = 3;
      else if (t < BREAK + 0.5) { pull = 18; drag = 5.4; }
    } else goal = pointer ? [clamp(pointer[0], -free[0], free[0]), clamp(pointer[1], -free[1], free[1]) + 0.1] : wander(time * lively, room);

    const speed = [0, 1].map((k) => going[k]! + (clamp(goal[k]! - at[k]!, -2.6, 2.6) * pull - going[k]! * drag) * dt);
    bird.going = [speed[0]!, speed[1]!, 0];
    bird.at = [at[0] + going[0] * dt, at[1] + going[1] * dt, 0];
    const down = bird.mode === "sit" || bird.mode === "leap", still = down || bird.mode === "land";
    bird.size = ease(bird.size, size, 5);
    bird.lean = ease(bird.lean, down ? 0 : clamp(Math.atan2(going[0] * 0.8, 1.6 + Math.max(0, going[1]) * 0.7), -0.7, 0.7) * (still ? 0.4 : 1), down ? 7 : 2.6);
    bird.flare = ease(bird.flare, flare, 6);
    bird.stand = ease(bird.stand, down ? 1 : flare * 0.7, 8);
    bird.effort = ease(bird.effort, effort, down ? 4 : 1.8 + flare * 4);

    // What it does with itself while it sits.
    if (bird.mode === "sit" && t < 0 && now > bird.next) {
      // Every one of them once, in any order, before it starts over.
      if (!bird.plans.length) for (const act of Object.keys(ACTS) as Act[]) bird.plans.splice(Math.floor(random() * (bird.plans.length + 1)), 0, act);
      bird.act = bird.plans.pop()!;
      bird.acted = now;
      bird.hand = random() < 0.5 ? 1 : -1;
      bird.next = now + ACTS[bird.act] + (0.6 + random() * 2.2) / lively;
    }
    const { act, hand } = bird, p = act ? (now - bird.acted) / ACTS[act] : 1, much = act && p < 1 ? smooth(0, 0.2, p) * (1 - smooth(0.78, 1, p)) : 0;
    const busy = (kind: Act) => (act === kind ? much : 0);
    const fold: [number, number] = down ? [1, 1] : [0, 0];
    if (bird.mode === "leap" || (rising && t >= BREAK - 0.12)) fold.fill(0);
    else if (rising) fold.fill(1);
    else if (t >= 0 && t < ASHES) fold.fill(Math.max(fold[0], 0.45 * smooth(0.8, ASHES, t)));
    else {
      const mine = hand > 0 ? 0 : 1;
      fold[mine] -= busy("stretch") + busy("preen") * 0.24;
      for (const k of [0, 1] as const) fold[k] = clamp(fold[k] - busy("flap") - busy("ruffle") * 0.12 - busy("cry") * 0.3, 0, 1);
    }
    for (const k of [0, 1] as const) bird.fold[k] = ease(bird.fold[k], fold[k], rising ? 11 : fold[k] < bird.fold[k] ? 7 : 3.4);
    if (busy("flap")) bird.effort = ease(bird.effort, 1.2 * much, 9);
    if (busy("stretch")) bird.effort = ease(bird.effort, 0.3, 4);
    bird.beat = bird.mode === "leap" ? ease(bird.beat, Math.ceil(bird.beat / TAU - 0.25) * TAU + Math.PI / 2, 9) : bird.beat + dt * (1.9 + 2.5 * bird.effort) * (1 + flare * 0.7 + busy("flap") * 0.8);
    bird.puff = ease(bird.puff, busy("ruffle") + busy("cry") * 0.7, 9);
    bird.shiver = ease(bird.shiver, busy("ruffle"), 12);
    bird.wag = ease(bird.wag, busy("flick") + busy("stretch") * 0.4, 5);
    bird.cry = ease(bird.cry, act === "cry" && p > 0.3 && p < 0.8 ? 1 : 0, 14);
    // Its knees are springs.
    const crouch = bird.mode === "leap" ? 0.62 * smooth(0, 0.35, since) : down ? busy("flap") * -0.2 + busy("cry") * -0.12 + busy("preen") * 0.1 : 0;
    bird.sink += ((crouch - bird.dip) * 130 - bird.sink * 13) * dt;
    bird.dip = clamp(bird.dip + bird.sink * dt, -0.35, 0.9);

    // It looks where it goes. Reborn, it looks at you first. On its seat it looks around, or at the pointer.
    const look = Math.abs(going[0]) > 0.22 && !down && !(t >= 0 && t < ASHES) ? Math.sign(going[0]) : Math.sign(bird.face);
    if (now > bird.bored) {
      bird.gaze = [[-1.15, -0.6, 0, 0.6, 1.15][Math.floor(random() * 5)]!, (random() - 0.5) * 0.4, random() < 0.4 ? (random() - 0.5) * 0.9 : 0];
      bird.bored = now + (0.5 + random() * 1.9) / lively;
    }
    let turn = bird.face * LOOK, nod = 0, tilt = 0;
    if (bird.mode === "leap") { turn *= 0.7; nod = -0.35; }
    else if (down) {
      [turn, nod, tilt] = bird.gaze;
      if (pointer) { turn = Math.atan2(pointer[0] - at[0], 1.9) - bird.face * TURN; nod = -0.55 * Math.atan2(pointer[1] - at[1] - 1.6, 2.4); tilt *= 0.5; }
      turn = mix(turn, hand * 1.75 - bird.face * TURN, busy("preen")) - busy("stretch") * hand * 0.5;
      nod += busy("preen") * (1.05 + 0.2 * Math.sin(now * 21)) - busy("cry") * 0.85 - nod * busy("cry");
      tilt = mix(tilt, -hand * 0.4, busy("preen")) * (1 - busy("cry"));
      if (busy("cry")) turn = mix(turn, bird.face * 0.75, much);
    } else if (bird.mode === "land") nod = 0.3;
    bird.head = [ease(bird.head[0], turn, down ? 10 : 5), ease(bird.head[1], nod, down ? 10 : 5), ease(bird.head[2], tilt, 11)];
    // Its body follows its head when that has been turned for a while.
    bird.face = down ? ease(bird.face, clamp(bird.gaze[0] * 1.1, -1, 1) || bird.face, 0.7) : ease(bird.face, rising && t < BREAK + 1.1 ? 0 : look || 1, 2.4);
    if (!down) bird.trail = ease(bird.trail, look ? -look : Math.sign(bird.trail), 3);

    bird.twist.forEach((side, i) => (bird.twist[i] = ease(side, i ? bird.twist[i - 1]! : Math.sign(bird.trail) || 1, i ? 15 : 10)));

    // Every link of the tail is pulled along by the one before it, then bends back into its curl.
    const tail = bird.tail, links = strand(bird.trail);
    const ground = down ? 0.5 - room[1] : -99;
    let [x, y] = root(bird), before = links[0]!.angle - bird.lean * 0.6;
    tail[0] = x; tail[1] = y;
    links.forEach(({ long, angle }, i) => {
      const o = i * 2 + 2, wave = (0.05 + 0.16 * bird.wag) * Math.sin(time * (2.1 + 5 * bird.wag) - i * 0.55) * (0.4 + i / LINKS);
      const pulled = Math.atan2(tail[o + 1]! - 0.5 * dt - y, tail[o]! - x), bent = before + angle - (i ? links[i - 1]!.angle : angle) + wave;
      before = pulled + near(bent - pulled) * (1 - Math.exp(-dt * mix(18, 9, i / LINKS)));
      x += Math.cos(before) * long * bird.size;
      // It lies on the ground when it's too long to hang.
      y = Math.max(y + Math.sin(before) * long * bird.size, ground);
      tail[o] = x; tail[o + 1] = y;
    });
  }
}

/** One of the pictures of its feathers. */
interface Picture { cols: number; rows: number; left: number; top: number; places: Uint8Array }

export interface Shape {
  /** Where every point is in the model, and where it is now. */
  rest: Float32Array;
  points: Float32Array;
  normals: Float32Array;
  corners: Uint16Array;
  /** How far each point follows the wing, or for the tail its place along the line. */
  wing: Float32Array;
  /** The picture for each triangle: 0 front, 1 side, 2 tail. */
  view: Uint8Array;
  /** Front, side, tail and pyre. */
  pictures: Picture[];
  heart: Vec;
  /** The tip of its beak. */
  beak: number;
  /** Where the points of the tail start, and its corners. It's seen from both sides. */
  tail: number;
  thin: number;
}

/** A net over the picture of its tail. Every knot belongs to a place along the line. */
function weave(picture: Picture, rest: number[], along: number[], corners: number[]) {
  const { cols, rows, left, top, places } = picture, links = strand(1), knots = new Map<number, number>(), near: number[][] = [], first = along.length, line: number[] = [];
  const knot = (col: number, row: number) => {
    const key = row * 1000 + col;
    let i = knots.get(key);
    if (i === undefined) {
      knots.set(key, (i = near.push([]) - 1));
      rest.push(left + col * MESH * PHOENIX.grain, top - row * MESH * PHOENIX.grain, -0.45);
    }
    return i;
  };
  for (let row = 0; row * MESH < rows; row++) for (let col = 0; col * MESH < cols; col++) {
    let filled = false;
    for (let y = row * MESH; y < Math.min(rows, (row + 1) * MESH); y++) for (let x = col * MESH; x < Math.min(cols, (col + 1) * MESH); x++) filled ||= places[y * cols + x]! > 0;
    if (!filled) continue;
    const [a, b, c, d] = [knot(col, row), knot(col + 1, row), knot(col, row + 1), knot(col + 1, row + 1)];
    corners.push(...[a, c, b, b, c, d].map((i) => first + i));
    for (const [i, j] of [[a, b], [a, c], [b, d], [c, d]] as const) { near[i]!.push(j); near[j]!.push(i); }
  }
  // Walk out from its root knot by knot, so that no place is mistaken for one across the curl.
  const at = (i: number, from: number) => {
    let best = 99, place = from;
    links.forEach(({ long, angle }, k) => {
      const dx = ROOT[0] + (rest[(first + i) * 3]! - ROOT[0]) * PLUME - LINE[k]![0], dy = ROOT[1] + (rest[(first + i) * 3 + 1]! - ROOT[1]) * PLUME - LINE[k]![1];
      const f = clamp((dx * Math.cos(angle) + dy * Math.sin(angle)) / long, 0, 1), off = Math.hypot(dx - Math.cos(angle) * long * f, dy - Math.sin(angle) * long * f);
      if (Math.abs(k + f - from) < 1.5 && off < best) { best = off; place = k + f; }
    });
    return place;
  };
  const walk = [0];
  line[0] = 0;
  for (const i of walk) for (const j of near[i]!) if (line[j] === undefined) { line[j] = at(j, line[i]!); walk.push(j); }
  for (let i = 0; i < near.length; i++) along.push((line[i] ?? 0) / LINKS);
}
/** Places between the knots of that net. */
const MESH = 3;

let model: Pick<Shape, "rest" | "corners" | "wing" | "view" | "pictures" | "beak" | "tail" | "thin"> | undefined;

function unpack(): NonNullable<typeof model> {
  if (model) return model;
  const bytes = Uint8Array.from(atob(PHOENIX_DATA), (char) => char.charCodeAt(0)), data = new DataView(bytes.buffer);
  const rest: number[] = [], wing: number[] = [], corners: number[] = [];
  let at = 0;
  for (let i = 0; i < PHOENIX.points * 3; i++, at += 2) rest.push(data.getInt16(at, true) / 8192);
  for (let i = 0; i < PHOENIX.points; i++) wing.push(bytes[at++]! / 255);
  for (let i = 0, newest = 0; i < PHOENIX.triangles * 3; i++) {
    let back = 0, shift = 0, byte: number;
    do { byte = bytes[at++]!; back |= (byte & 127) << shift; shift += 7; } while (byte > 127);
    corners.push(newest - back);
    if (!back) newest++;
  }
  // The other half is its mirror image. Points in the middle belong to both.
  const half = wing.length, twin = Array.from({ length: half }, (_, i) => {
    if (!rest[i * 3]) return i;
    rest.push(-rest[i * 3]!, rest[i * 3 + 1]!, rest[i * 3 + 2]!);
    return wing.push(wing[i]!) - 1;
  });
  for (let i = 0, end = corners.length; i < end; i += 3) corners.push(twin[corners[i]!]!, twin[corners[i + 2]!]!, twin[corners[i + 1]!]!);
  const pictures = PHOENIX.pictures.map(({ cols, rows, left, top }) => {
    const places = new Uint8Array(cols * rows);
    for (let row = 0; row < rows; row++) for (let runs = bytes[at++]!; runs > 0; runs--) {
      const start = bytes[at++]!, long = bytes[at++]!;
      places.set(bytes.subarray(at, at += long), row * cols + start);
    }
    return { cols, rows, left, top, places };
  });
  const tail = wing.length, thin = corners.length;
  weave(pictures[2]!, rest, wing, corners);
  const view = Uint8Array.from({ length: corners.length / 3 }, (_, t) => {
    if (t * 3 >= thin) return 2;
    const [a, b, c] = [0, 1, 2].map((k) => corners[t * 3 + k]! * 3) as [number, number, number];
    const ux = rest[b]! - rest[a]!, uy = rest[b + 1]! - rest[a + 1]!, uz = rest[b + 2]! - rest[a + 2]!, vx = rest[c]! - rest[a]!, vy = rest[c + 1]! - rest[a + 1]!, vz = rest[c + 2]! - rest[a + 2]!;
    return wing[a / 3]! < 0.5 && Math.abs(uy * vz - uz * vy) > (ux * vy - uy * vx) * 0.9 ? 1 : 0;
  });
  let beak = 0;
  for (let i = 0; i < tail; i++) if (rest[i * 3 + 1]! > 0.7 && rest[i * 3 + 2]! > rest[beak * 3 + 2]!) beak = i;
  return (model = { beak, rest: Float32Array.from(rest), corners: Uint16Array.from(corners), wing: Float32Array.from(wing), view, pictures, tail, thin });
}

export function createShape(): Shape {
  const read = unpack();
  return { ...read, points: new Float32Array(read.rest.length), normals: new Float32Array(read.rest.length), heart: [0, 0, 0] };
}

/** Shoulder, wrist and the place where the tip starts to bend, on its left wing, and which way the arm runs. */
const SHOULDER = [0.62, 0.3] as const, WRIST = [1.57, 1.56] as const, TIP = [2.3, 2.45] as const, ARM = 0.9;
/** A folding wing closes like a fan around this place. */
const HINGE = [0.5, 0.5] as const;

/** Move the model to where the phoenix is. */
export function pose(shape: Shape, bird: Bird) {
  const { rest, points, normals, corners, wing, tail } = shape, { at, lean, face, beat, effort, time, size, fold, head, stand, dip, flare, puff, shiver } = bird;
  const yaw = face * TURN + 0.2 * shiver * Math.sin(time * 34), cy = Math.cos(yaw), sy = Math.sin(yaw), cl = Math.cos(lean) * size, sl = Math.sin(lean) * size;
  const power = 0.35 + 0.65 * Math.min(1, effort), afloat = 1 - stand, heave = -0.16 * power * Math.cos(beat - 0.3) * afloat;
  // Each joint moves a little after the one before it, and the wings reach forward on their way down.
  const lift = -0.64 + 0.3 * flare + 0.56 * power * Math.sin(beat), hand = -0.42 * power * Math.cos(beat - 0.25), bend = -0.4 * power * Math.cos(beat - 0.75);
  const reach = 0.18 + 0.25 * flare - 0.42 * power * Math.sin(beat - 0.35), cr = Math.cos(reach), sr = Math.sin(reach);
  const breath = 0.028 * stand * Math.sin(time * 2.1) + 0.12 * puff, sway = 0.035 * stand * Math.sin(time * 0.9);
  const [look, low, tilt] = head, nod = low + 0.06 * Math.sin(beat - 1.2) * power * afloat, tip = 0.42 * flare, ct = Math.cos(tip), st = Math.sin(tip);
  const kick = (0.1 * Math.sin(beat - 1.4) * power - lean * 0.35) * afloat;
  shape.heart = place(bird, 0, 0.1, 0.6);

  for (let i = 0, o = 0; i < tail; i++, o += 3) {
    let x = rest[o]!, y = rest[o + 1]!, z = rest[o + 2]!;
    const w = wing[i]!;
    if (w > 0.01) {
      const side = x < 0 ? -1 : 1, f = fold[side > 0 ? 0 : 1] * w, open = 1 - f;
      x *= side;
      const t = (x - SHOULDER[0]) * Math.cos(ARM) + (y - SHOULDER[1]) * Math.sin(ARM);
      // Feathers that hang under the arm stay behind when it moves.
      const hang = mix(0.45, 1, smooth(-2.3, -0.5, near(Math.atan2(y - SHOULDER[1], x - SHOULDER[0]) - ARM)));
      if (f) {
        const dx = x - HINGE[0], dy = y - HINGE[1], angle = near(Math.atan2(dy, dx) + 0.3) - 0.3, far = Math.sqrt(dx * dx + dy * dy);
        const a = mix(angle, -1.4 + (angle - 1) * 0.3, f), r = far * (1 - f * (0.04 + 0.2 * smooth(1.4, 4, far)));
        x = HINGE[0] + 0.12 * f + Math.cos(a) * r; y = HINGE[1] - 0.05 * f + Math.sin(a) * r;
        z += f * (0.62 - 0.26 * far);
      }
      const turn = (px: number, py: number, angle: number) => {
        const c = Math.cos(angle), s = Math.sin(angle), dx = x - px, dy = y - py;
        x = px + dx * c - dy * s; y = py + dx * s + dy * c;
      };
      if (open) {
        turn(TIP[0], TIP[1], bend * smooth(2.1, 4, t) * open);
        turn(WRIST[0], WRIST[1], hand * smooth(0.9, 2.3, t) * open);
        turn(SHOULDER[0], SHOULDER[1], (lift - side * lean * 0.3) * w * hang * open);
        const dx = (x - SHOULDER[0]) * w * open;
        z += dx * sr;
        x -= dx * (1 - cr);
      }
      x *= side;
    } else if (y > 0.5) {
      // The head nods and tilts, and turns on the neck.
      const h = smooth(0.5, 1.25, y), big = 1 + 0.24 * h, n = nod * h, cn = Math.cos(n), sn = Math.sin(n), dy = y - 0.9, dz = z - 0.4;
      y = 0.9 + (dy * cn - dz * sn) * (dy > 0 ? big : 1);
      z = 0.4 + (dz * cn + dy * sn) * big;
      x *= big;
      const l = tilt * h, up = y - 1.2;
      [x, y] = [x * Math.cos(l) + up * Math.sin(l), 1.2 + up * Math.cos(l) - x * Math.sin(l)];
      const a = look * h, c = Math.cos(a), s = Math.sin(a), ahead = z - 0.5;
      z = 0.5 + ahead * c - x * s;
      x = x * c + ahead * s;
    } else if (y < -1 && z > -0.1) {
      const c = Math.cos(kick), s = Math.sin(kick), dy = (y + 1) * (1 - 0.12 * afloat);
      y = -1 + dy * c + x * s * 0.2;
      x -= dy * s;
    }
    // It breathes, sways on its feet, and bends its knees.
    const over = smooth(-FEET, -1.1, y);
    if (y > -1.4 && y < 1) { x *= 1 + breath; z *= 1 + breath; }
    x += sway * (y + FEET);
    y -= dip * mix(1, over, stand);
    [y, z] = [y * ct - z * st * 0.4, z * ct - y * st];
    const across = x * cy + z * sy;
    y += heave;
    points[o] = at[0] + across * cl + y * sl;
    points[o + 1] = at[1] - across * sl + y * cl;
    points[o + 2] = z * cy - x * sy;
  }
  // The tail bends along its chain.
  const chain = bird.tail, turns: number[] = [];
  for (let i = 0; i < LINKS; i++) {
    const angle = Math.atan2(chain[i * 2 + 3]! - chain[i * 2 + 1]!, chain[i * 2 + 2]! - chain[i * 2]!), before = turns[i - 1] ?? -Math.PI / 2;
    turns.push(before + near(angle - before));
  }
  for (let i = tail, o = tail * 3; o < rest.length; i++, o += 3) {
    const s = wing[i]! * LINKS, k = Math.min(Math.floor(s), LINKS - 1), f = s - k, a = LINE[k]!, b = LINE[k + 1]!, other = clamp(f < 0.5 ? k - 1 : k + 1, 0, LINKS - 1), part = Math.abs(f - 0.5);
    // How far it is along the line and beside it in the model, laid out along the line as it is now.
    const was = mix(LINKED[k]!.angle, LINKED[other]!.angle, part), now = mix(turns[k]!, turns[other]!, part), cw = Math.cos(was), sw = Math.sin(was), c = Math.cos(now) * size, n = Math.sin(now) * size;
    const dx = ROOT[0] + (rest[o]! - ROOT[0]) * PLUME - mix(a[0], b[0], f), dy = ROOT[1] + (rest[o + 1]! - ROOT[1]) * PLUME - mix(a[1], b[1], f), ahead = dx * cw + dy * sw, beside = (dy * cw - dx * sw) * Math.sin(mix(bird.twist[k]!, bird.twist[k + 1]!, f) * (Math.PI / 2));
    points[o] = mix(chain[k * 2]!, chain[k * 2 + 2]!, f) + ahead * c - beside * n + heave * sl;
    points[o + 1] = mix(chain[k * 2 + 1]!, chain[k * 2 + 3]!, f) + ahead * n + beside * c + heave * cl * (1 - smooth(0, 5, s));
    points[o + 2] = rest[o + 2]! - 0.1;
  }
  normals.fill(0);
  for (let t = 0; t < corners.length; t += 3) {
    const a = corners[t]! * 3, b = corners[t + 1]! * 3, c = corners[t + 2]! * 3;
    const ux = points[b]! - points[a]!, uy = points[b + 1]! - points[a + 1]!, uz = points[b + 2]! - points[a + 2]!, vx = points[c]! - points[a]!, vy = points[c + 1]! - points[a + 1]!, vz = points[c + 2]! - points[a + 2]!;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const p of [a, b, c]) { normals[p]! += nx; normals[p + 1]! += ny; normals[p + 2]! += nz; }
  }
}

/** What a picture shows at a point of the model: its color in the high half of the byte, its shade in the low half, or 0. */
export function glance({ cols, rows, left, top, places }: Picture, x: number, y: number) {
  const col = Math.floor((x - left) / PHOENIX.grain), row = Math.floor((top - y) / PHOENIX.grain);
  return col < 0 || col >= cols || row < 0 || row >= rows ? 0 : places[row * cols + col]!;
}
