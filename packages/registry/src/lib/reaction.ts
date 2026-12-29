/*
 * What the reactions are made of: a soft body with a face on it, drawn from a
 * few numbers. They all have the same numbers, so any two can blend, and a
 * thumb turns into a laugh with every line of it going somewhere. The line of
 * the thumb's cuff, for one, swings around and becomes the mouth.
 *
 * Everything is in the 100×100 box of Material's shapes.
 */

import { type MaterialShapeName, shapePaths } from "@/registry/tokens/material-shapes";
import { type MotionScheme, getSpring } from "@/registry/tokens/motion";
import { type Point, align, samplePath, smoothPath } from "@/registry/lib/shape-morph";
import { type Spring, type SpringState, springSettled, stepSpring } from "@/registry/lib/spring";

/** A thumbs up in one outline, which Material's shapes don't have. */
const thumb =
  "M17 45L28 45C36 40 41 30 44 17C45.6 9.6 50.5 5.6 56.4 6.8C64.4 8.4 67.8 15.6 66 24L63 37L81 37C90.6 37 96.4 44.6 94.2 53.4L87.4 81.4C85.6 88.8 80.6 93 73 93L17 93C10.8 93 7 89.2 7 83L7 55C7 48.8 10.8 45 17 45Z";

export type ReactionShape = "thumb" | MaterialShapeName;
export const reactionPath = (shape: ReactionShape) => (shape === "thumb" ? thumb : shapePaths[shape]);

/* ----------------------------------------------------------------- faces -- */

/** The numbers of a face. Lengths are half of what you see: 10 wide is 20 from side to side. */
const blank = {
  /** Eyes: how far from the middle, how low, how wide and high, how much they arch and how they slant. */
  eyeX: 17, eyeY: 44, eyeW: 0, eyeH: 0, eyeArch: 0, eyeSlant: 0,
  /** Brows: how low, how wide, how thick, and how they slant. Positive is angry. */
  browY: 34, browW: 0, browH: 0, browSlant: 0,
  /** The mouth: its middle and width, and how far the upper and lower lip hang. */
  mouthX: 50, mouthY: 64, mouthW: 0, upper: 0, lower: 0,
  /** How full its corners are, how far it's turned, and the thickness of its line. */
  full: 0.6, mouthTurn: 0, line: 0, tongue: 0,
  /** A tear: how large, and how far down the cheek. */
  tear: 0, tearY: 0,
};
export type Face = typeof blank;

const face = (numbers: Partial<Face>): Face => ({ ...blank, ...numbers });

export const faces = {
  /** No face: a heart, a star, a flame. */
  none: face({}),
  /** Only the line between hand and cuff. */
  cuff: face({ mouthX: 28, mouthY: 69, mouthW: 12, mouthTurn: 90, line: 7 }),
  smile: face({ eyeY: 42, eyeW: 5.5, eyeH: 7, mouthY: 61, mouthW: 18, upper: 13, lower: 13, line: 6.5 }),
  laugh: face({ eyeX: 19, eyeY: 38, eyeW: 10, eyeH: 3.3, eyeArch: 9, mouthY: 53, mouthW: 22, upper: 2, lower: 26, full: 0.92, line: 6, tongue: 1 }),
  wow: face({ eyeX: 17, eyeY: 41, eyeW: 6, eyeH: 8, browY: 22, browW: 7, browH: 2.4, browSlant: -8, mouthY: 70, mouthW: 9, upper: -15, lower: 15, full: 1, line: 5 }),
  sad: face({ eyeX: 18, eyeY: 47, eyeW: 5.5, eyeH: 6.5, browY: 32, browW: 7.5, browH: 2.6, browSlant: -20, mouthY: 74, mouthW: 13, upper: -11, lower: -11, line: 6, tear: 1 }),
  angry: face({ eyeX: 18, eyeY: 50, eyeW: 5.5, eyeH: 5.5, browY: 37, browW: 11, browH: 3.4, browSlant: 24, mouthY: 73, mouthW: 12, upper: -8, lower: -8, line: 6.5 }),
} satisfies Record<string, Face>;

export type ReactionFace = keyof typeof faces;

/* ----------------------------------------------------------------- moves -- */

/** Where the whole reaction is, on top of its face. */
export interface Stance {
  x: number;
  y: number;
  /** Degrees. */
  turn: number;
  wide: number;
  tall: number;
}

interface Move {
  /** Throws little copies of itself in the air when it's chosen. Not for the sad ones. */
  bits?: boolean;
  /** Seconds for one round. */
  period: number;
  /** The point it turns and grows from. */
  from: readonly [number, number];
  /** Adds to the face and the stance at `t`, from 0 to 1 through a round. Both ends are at rest. */
  at: (t: number) => Partial<Face> & Partial<Stance>;
}

const TAU = Math.PI * 2;
/** Rises and falls once between two moments. */
const beat = (t: number, start: number, end: number) => (t <= start || t >= end ? 0 : Math.sin(((t - start) / (end - start)) * Math.PI) ** 2);
/** Comes in and goes out, and holds in between. */
const hold = (t: number, edge: number) => Math.min(1, t / edge, (1 - t) / edge) ** 2 * (3 - 2 * Math.min(1, t / edge, (1 - t) / edge));

export const moves = {
  /** Winds up, then throws the thumb in the air. */
  cheer: {
    bits: true,
    period: 1.5,
    from: [30, 90],
    at: (t) => {
      const [down, up, again] = [beat(t, 0, 0.24), beat(t, 0.12, 0.46), beat(t, 0.4, 0.68)];
      return { turn: down * 13 - up * 21 - again * 9, y: -up * 9 - again * 3, tall: up * 0.08 - down * 0.08, wide: down * 0.05 - up * 0.03 };
    },
  },
  /** Two beats and a rest. */
  beat: {
    bits: true,
    period: 1.15,
    from: [50, 56],
    at: (t) => {
      const size = beat(t, 0, 0.3) * 0.2 + beat(t, 0.24, 0.56) * 0.13;
      return { wide: size, tall: size * 0.86, turn: (beat(t, 0, 0.3) - beat(t, 0.24, 0.56)) * 5 };
    },
  },
  /** Ha, ha, ha, and a breath. */
  laugh: {
    bits: true,
    period: 1.6,
    from: [50, 92],
    at: (t) => {
      const on = beat(t, 0, 0.82) ** 0.5;
      const ha = Math.abs(Math.sin(t * 4.92 * TAU * 0.62)) * on;
      return { y: -ha * 7, tall: ha * 0.07 - on * 0.03, wide: on * 0.03 - ha * 0.04, turn: Math.sin((t / 0.82) * TAU) * on * 9, lower: ha * 7 - on * 3, eyeArch: ha * 3, eyeY: -ha * 2, mouthW: on * 2 };
    },
  },
  /** Breathes in, and in, and stays there. */
  gasp: {
    period: 2.1,
    from: [50, 70],
    at: (t) => {
      const on = hold(t, 0.22);
      const shiver = Math.sin(t * 13 * TAU) * on;
      return { y: -on * 5, tall: on * 0.07, wide: -on * 0.03, x: shiver * 0.5, eyeW: on * 1.6, eyeH: on * 2, eyeY: -on * 2, browY: -on * 6, mouthW: on * 3.5, upper: -on * 5, lower: on * 6 };
    },
  },
  /** One tear after another, with a trembling lip. */
  weep: {
    period: 2,
    from: [50, 92],
    at: (t) => {
      const on = hold(t, 0.2);
      // It rolls down and is gone, and the next one wells up.
      const fall = Math.min(1, Math.max(0, (t - 0.08) / 0.56));
      const gone = t < 0.64 ? Math.max(0, (fall - 0.75) / 0.25) : Math.max(0, 1 - (t - 0.68) / 0.24);
      return {
        y: on * 2.5, tall: -on * 0.05, wide: on * 0.025, turn: Math.sin(t * TAU) * 4,
        mouthW: Math.sin(t * 9 * TAU) * on * 1.2, upper: -on * 2, lower: -on * 2, browSlant: -on * 7, eyeH: -on * 1.6,
        tear: -Math.min(1, gone), tearY: t < 0.66 ? fall ** 1.8 * 42 : 0,
      };
    },
  },
  /** Holds it in, and can't. */
  fume: {
    period: 1.7,
    from: [50, 60],
    at: (t) => {
      const on = beat(t, 0, 0.8) ** 0.7;
      return { x: Math.sin(t * 17 * TAU) * on * 2.4, turn: Math.sin(t * 8.5 * TAU) * on * 2, wide: on * 0.08, tall: on * 0.03, browY: on * 4, browSlant: on * 5, eyeH: -on * 1.8, mouthW: on * 2, upper: -on * 2, lower: on * 2 };
    },
  },
} satisfies Record<string, Move>;

export type ReactionMove = keyof typeof moves;

/* --------------------------------------------------------------- drawing -- */

const n = (value: number) => Math.round(value * 100) / 100;

/** A soft bar, `w` by `h` from its middle, that arches up. As high as it's wide, it's a dot. It's a line with round ends. */
function bar(w: number, h: number, arch = 0) {
  const r = Math.max(0, Math.min(w, h));
  const [x, y] = [Math.max(w - r, 0.01), h - r];
  return { d: `M${n(-x)} ${n(arch / 2 - y)}Q0 ${n(-arch * 1.5)} ${n(x)} ${n(arch / 2 + y)}`, "stroke-width": n(r * 2) };
}

/** Both lips, between the same two corners. */
function lips({ mouthW: w, upper, lower, full }: Face) {
  const reach = n(w * full);
  const height = (lip: number) => n((lip * 4) / 3);
  return `M${n(-w)} 0C${-reach} ${height(upper)} ${reach} ${height(upper)} ${n(w)} 0C${reach} ${height(lower)} ${-reach} ${height(lower)} ${n(-w)} 0Z`;
}

/** Attributes for each part of a face, by the part's name. */
export function drawFace(face: Face) {
  const { eyeX, eyeY, eyeW, eyeH, eyeArch, eyeSlant, browY, browW, browH, browSlant, mouthX, mouthY, mouthW, mouthTurn, line, upper, lower, tongue, tear, tearY } = face;
  const eye = bar(eyeW, eyeH, eyeArch);
  const brow = bar(browW, browH);
  const at = (x: number, y: number, turn = 0) => `translate(${n(x)} ${n(y)}) rotate(${n(turn)})`;
  // No larger than the mouth has room for.
  const lick = Math.max(0, tongue) * Math.min(1, Math.max(0, lower - upper) / 24);
  return {
    "eye-left": { ...eye, transform: at(50 - eyeX, eyeY, eyeSlant) },
    "eye-right": { ...eye, transform: at(50 + eyeX, eyeY, -eyeSlant) },
    "brow-left": { ...brow, transform: at(50 - eyeX, browY, browSlant) },
    "brow-right": { ...brow, transform: at(50 + eyeX, browY, -browSlant) },
    mouth: { d: lips(face), transform: at(mouthX, mouthY, mouthTurn), "stroke-width": n(Math.max(0, line)) },
    tongue: { ...bar(lick * mouthW * 0.5, lick * 4.6, 3), transform: at(mouthX, mouthY + lower - 4) },
    tear: { transform: `translate(${n(50 + eyeX + 7)} ${n(eyeY + 12 + tearY)}) scale(${n(Math.max(0, tear))})` },
  };
}

export const tearPath = "M0 -11C3 -6 7.5 -2 7.5 3A7.5 7.5 0 0 1 -7.5 3C-7.5 -2 -3 -6 0 -11Z";
/** The outline is as thick as this, so the shape inside is that much smaller. */
export const RIM = 8;
export const bodyTransform = `translate(50 50) scale(${1 - RIM / 100}) translate(-50 -50)`;

const about = ([px, py]: readonly [number, number], { x, y, turn, wide, tall }: Stance) =>
  `translate(${n(px + x)} ${n(py + y)}) rotate(${n(turn)}) scale(${n(wide)} ${n(tall)}) translate(${-px} ${-py})`;

/* ---------------------------------------------------------------- motion -- */

/** What there is to show: a reaction, without its name and color. */
export interface Look {
  shape: ReactionShape;
  face: ReactionFace;
  move: ReactionMove;
  /** Only the outline: nothing chosen yet. */
  outlined: boolean;
}

export const BITS = 7;
/** Seconds it takes to duck before it leaps, and the bits to fly. */
const DUCK = 0.1;
const FLIGHT = 0.75;
/** How long it shows off a new reaction, in seconds. It always finishes the round. */
const SHOW = 2;

const still = (value: number): SpringState => ({ value, velocity: 0 });
const keys = Object.keys(blank) as Array<keyof Face>;
const upright: Stance = { x: 0, y: 0, turn: 0, wide: 1, tall: 1 };

const outlines = new Map<ReactionShape, Point[] | null>();
/** Null where the browser can't measure a path. Then the shape changes at once. */
function outlineOf(shape: ReactionShape) {
  if (!outlines.has(shape)) outlines.set(shape, samplePath(reactionPath(shape)));
  return outlines.get(shape)!;
}

/**
 * Moves the parts of one drawing. It ducks, leaps, and changes shape on the way
 * up, every point of the outline and every number of the face on a spring of
 * its own. So a change halfway through another carries on from where it is.
 */
export class ReactionRig {
  private look: Look;
  /** How lively it is by itself, from 0 to 1. */
  private energy = 0;
  /** The outline on its way somewhere: x, y, x, y… Null at rest. */
  private points: SpringState[] | null = null;
  private goal: number[] = [];
  private readonly face: Record<keyof Face, SpringState>;
  private readonly fill: SpringState;
  private readonly wide = still(1);
  private readonly tall = still(1);
  private readonly hop = still(0);
  private readonly life = still(0);
  /** Ducked, with this long to go. */
  private ducks = 0;
  /** Seconds it has been showing off, null when it isn't, and how far through a round it is. */
  private showing: number | null = null;
  private round = 0;
  /** Seconds since the bits flew off. */
  private flight = FLIGHT;
  private springs!: Record<"shape" | "face" | "body" | "quick", Spring>;
  private frame = 0;
  private last = 0;
  private readonly parts: Map<string, Element>;
  private readonly bits: Element[];

  constructor(svg: SVGSVGElement, look: Look) {
    this.look = look;
    this.face = Object.fromEntries(keys.map((key) => [key, still(faces[look.face][key])])) as Record<keyof Face, SpringState>;
    this.fill = still(look.outlined ? 0 : 1);
    this.parts = new Map([...svg.querySelectorAll("[data-part]")].map((part) => [part.getAttribute("data-part")!, part]));
    this.bits = [...svg.querySelectorAll("[data-bit]")];
  }

  /** Turn into this, or without a scheme be it at once. */
  show(look: Look, energy: number, scheme: MotionScheme | null, element: Element) {
    const before = this.look;
    const changed = before.shape !== look.shape || before.face !== look.face || before.outlined !== look.outlined;
    this.look = look;
    this.energy = scheme ? energy : 0;
    if (!scheme) return this.rest();

    const soft = getSpring(scheme, "spatial", "slow", element);
    const firm = getSpring(scheme, "spatial", "default", element);
    const quick = getSpring(scheme, "spatial", "fast", element);
    this.springs = { shape: soft, face: firm, body: { ...quick, dampingRatio: quick.dampingRatio * 0.75 }, quick };
    if (changed) {
      this.showing = null;
      // Putting a reaction away is nothing to jump for.
      if (look.outlined) this.melt();
      else this.ducks = DUCK;
    }
    this.start();
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private start() {
    if (this.frame) return;
    this.last = 0;
    this.frame = requestAnimationFrame(this.tick);
  }

  /** Set off for the new shape from wherever the outline is now. */
  private melt() {
    const to = outlineOf(this.look.shape);
    const body = this.parts.get("body")!;
    if (!to) return body.setAttribute("d", reactionPath(this.look.shape));
    const from = this.points ? to.map((_, i): Point => [this.points![i * 2]!.value, this.points![i * 2 + 1]!.value]) : (samplePath(body.getAttribute("d")!) ?? to);
    this.goal = align(from, to).flat();
    this.points ??= from.flat().map(still);
  }

  private leap() {
    this.melt();
    const move: Move = moves[this.look.move];
    // The livelier the springs, the higher it goes.
    const bounce = Math.min(1, (1 - this.springs.quick.dampingRatio) / 0.4);
    this.hop.velocity = -900 * bounce;
    this.tall.velocity = 9 * bounce;
    this.wide.velocity = -6 * bounce;
    this.round = this.showing = 0;
    if (!move.bits) return;
    this.flight = 0;
    const path = reactionPath(this.look.shape === "thumb" ? "circle" : this.look.shape);
    for (const bit of this.bits) bit.setAttribute("d", path);
  }

  private readonly tick = (now: number) => {
    const dt = Math.min(Math.max((now - (this.last || now)) / 1000, 0), 0.064);
    this.last = now;
    const { shape, face, body, quick } = this.springs;
    if (this.ducks > 0 && (this.ducks -= dt) <= 0) this.leap();
    const ducked = this.ducks > 0;

    // It fills up while it ducks, along with the color, which has no reason to wait.
    stepSpring(this.fill, this.look.outlined ? 0 : 1, { ...quick, dampingRatio: 1 }, dt);
    if (!ducked) {
      const target = faces[this.look.face];
      for (const key of keys) stepSpring(this.face[key], target[key], face, dt);
      // The top goes first and the rest is pulled along.
      this.points?.forEach((point, i) => {
        const height = this.goal[i | 1]! / 100;
        stepSpring(point, this.goal[i]!, { ...shape, stiffness: shape.stiffness * (1.5 - height * 0.8) }, dt);
      });
    }
    stepSpring(this.wide, ducked ? 1.16 : 1, body, dt);
    stepSpring(this.tall, ducked ? 0.74 : 1, body, dt);
    stepSpring(this.hop, 0, body, dt);

    const liveliness = ducked ? 0 : this.showing === null ? this.energy : 1;
    stepSpring(this.life, liveliness, { ...quick, dampingRatio: 1 }, dt);
    if (!ducked) {
      this.round += dt / moves[this.look.move].period;
      if (this.showing !== null) this.showing += dt;
      if (this.round >= 1) {
        this.round %= 1;
        // Between two rounds it's at rest, so this is where it can stop.
        if (this.showing !== null && this.showing >= SHOW) {
          this.showing = null;
          if (!this.energy) Object.assign(this.life, still(0));
        }
      }
    }
    this.flight = Math.min(FLIGHT, this.flight + dt);

    if (!ducked && this.points?.every((point, i) => springSettled(point, this.goal[i]!, 50))) this.settle();
    const settled =
      !ducked &&
      !liveliness &&
      !this.points &&
      this.flight >= FLIGHT &&
      springSettled(this.life, 0, 1) &&
      springSettled(this.fill, this.look.outlined ? 0 : 1, 1) &&
      springSettled(this.wide, 1, 1) &&
      springSettled(this.tall, 1, 1) &&
      springSettled(this.hop, 0, 50) &&
      keys.every((key) => springSettled(this.face[key], faces[this.look.face][key], 20));
    if (settled) return this.rest();
    this.draw();
    this.frame = requestAnimationFrame(this.tick);
  };

  /** The outline has arrived: from here on it's the real one, sharp corners and all. */
  private settle() {
    this.points = null;
    this.parts.get("body")!.setAttribute("d", reactionPath(this.look.shape));
  }

  private rest() {
    this.stop();
    this.ducks = this.round = 0;
    this.showing = null;
    this.flight = FLIGHT;
    for (const key of keys) Object.assign(this.face[key], still(faces[this.look.face][key]));
    Object.assign(this.fill, still(this.look.outlined ? 0 : 1));
    for (const spring of [this.wide, this.tall]) Object.assign(spring, still(1));
    for (const spring of [this.hop, this.life]) Object.assign(spring, still(0));
    this.settle();
    this.draw();
  }

  private draw() {
    const now = Object.fromEntries(keys.map((key) => [key, this.face[key].value])) as Face;
    const stance = { ...upright };
    const move: Move = moves[this.look.move];
    for (const [key, amount] of Object.entries(move.at(this.round))) {
      const numbers: Record<string, number> = key in now ? now : stance as unknown as Record<string, number>;
      numbers[key]! += amount * this.life.value;
    }
    const set = (name: string, attributes: Record<string, string | number>) => {
      for (const [key, value] of Object.entries(attributes)) this.parts.get(name)?.setAttribute(key, String(value));
    };
    for (const [name, attributes] of Object.entries(drawFace(now))) set(name, attributes);
    if (this.points) set("body", { d: smoothPath(this.goal.flatMap((_, i) => (i % 2 ? [] : [[this.points![i]!.value, this.points![i + 1]!.value] as Point]))) });
    set("body", { "fill-opacity": n(Math.min(1, Math.max(0, this.fill.value))) });
    set("stance", { transform: `${about([50, 94], { ...upright, y: this.hop.value, wide: this.wide.value, tall: this.tall.value })} ${about(move.from, stance)}` });

    const t = this.flight / FLIGHT;
    this.bits.forEach((bit, i) => {
      if (t >= 1) return bit.setAttribute("transform", "scale(0)");
      // A fan upward. Every other one flies further.
      const angle = ((i / (BITS - 1) - 0.5) * 170 * Math.PI) / 180;
      const far = (i % 2 ? 78 : 104) * (1 - (1 - t) ** 3);
      const size = 0.2 * Math.sin(Math.PI * t ** 0.7);
      bit.setAttribute("transform", `translate(${n(50 + Math.sin(angle) * far)} ${n(50 - Math.cos(angle) * far + 46 * t * t)}) rotate(${n((i - 3) * 50 * t)}) scale(${n(Math.max(0, size))}) translate(-50 -50)`);
    });
  }
}
