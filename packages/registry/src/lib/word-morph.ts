import { contours } from "@/registry/lib/contour";

/**
 * An icon that turns liquid and pops into a word (pure, no DOM).
 *
 * The icon crouches, leaps and melts into a ribbon that necks into drops, one for
 * each letter. The drops hop into place and bloom in a wave across the word.
 *
 * Every shape is a distance field: how far each point is from the nearest edge.
 * Blending two fields gives one clean outline at any point between them, a smooth
 * minimum joins neighbours by a neck, and counters open as pinholes.
 *
 * A frame depends only on `progress`, so it can be scrubbed, and playing it
 * backwards retraces it.
 */

/** Ink per pixel, 0 to 1. */
export interface Mask {
  width: number;
  height: number;
  data: Float32Array;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A measured shape: its box, and the distances in and around it. */
interface Shape {
  box: Box;
  /** Where the texture starts. */
  left: number;
  top: number;
  cols: number;
  rows: number;
  field: Float32Array;
  /** How much of the box is ink. */
  fill: number;
}

/** One letter in one frame, for coloring it. */
export interface MorphLetter {
  /** Its box now, and the ones it comes from and goes to. `now` is placed by its center. */
  now: Box;
  icon: Box;
  word: Box;
  /** 0 = all icon, 1 = all word. */
  done: number;
}

export interface WordMorph {
  /** Calls `visit` with each closed loop of the outline, in mask pixels. The arrays are shared. */
  outline(progress: number, visit: (x: Float32Array, y: Float32Array, length: number) => void): readonly MorphLetter[];
}

const clamp = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t);
const smooth = (t: number) => {
  const c = clamp(t);
  return c * c * c * (c * (c * 6 - 15) + 10);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Up from 0 and back to 0 between `from` and `to`. */
const bump = (t: number, from: number, to: number) => {
  const c = clamp((t - from) / (to - from));
  return Math.sin(Math.PI * c) ** 2;
};

/** For each pixel, the index of the closest one where `seed` is 1, or -1 when there are none. */
export function nearest(seed: Uint8Array, cols: number, rows: number): Int32Array {
  // Down each column first, then across each row, where the candidates are parabolas (Felzenszwalb & Huttenlocher).
  const row = new Int32Array(cols * rows).fill(-1);
  for (let x = 0; x < cols; x++) {
    let last = -1;
    for (let y = 0; y < rows; y++) {
      if (seed[y * cols + x]) last = y;
      row[y * cols + x] = last;
    }
    last = -1;
    for (let y = rows - 1; y >= 0; y--) {
      if (seed[y * cols + x]) last = y;
      const above = row[y * cols + x]!;
      if (last >= 0 && (above < 0 || last - y < y - above)) row[y * cols + x] = last;
    }
  }
  const result = new Int32Array(cols * rows).fill(-1);
  const hull = new Int32Array(cols);
  const edge = new Float64Array(cols + 1);
  for (let y = 0; y < rows; y++) {
    let k = -1;
    const height = (x: number) => (y - row[y * cols + x]!) ** 2 + x * x;
    for (let x = 0; x < cols; x++) {
      if (row[y * cols + x]! < 0) continue;
      let start = -Infinity;
      while (k >= 0) {
        start = (height(x) - height(hull[k]!)) / (2 * (x - hull[k]!));
        if (start > edge[k]!) break;
        k--;
      }
      if (k < 0) start = -Infinity;
      hull[++k] = x;
      edge[k] = start;
    }
    if (k < 0) continue;
    for (let x = 0, at = 0; x < cols; x++) {
      while (at < k && edge[at + 1]! < x) at++;
      result[y * cols + x] = row[y * cols + hull[at]!]! * cols + hull[at]!;
    }
  }
  return result;
}

/** Signed distance to the edge, negative inside, exact to a small part of a pixel because it reads partial coverage. */
export function distances({ width, height, data }: Mask): Float32Array {
  const some = new Uint8Array(data.length);
  const gaps = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) {
    some[i] = data[i]! > 0.004 ? 1 : 0;
    gaps[i] = data[i]! < 0.996 ? 1 : 0;
  }
  const inside = nearest(some, width, height);
  const outside = nearest(gaps, width, height);
  const result = new Float32Array(data.length);
  const far = (i: number, j: number) => Math.hypot((i % width) - (j % width), Math.floor(i / width) - Math.floor(j / width));
  for (let i = 0; i < data.length; i++) {
    if (some[i] && gaps[i]) result[i] = 0.5 - data[i]!;
    else if (some[i]) result[i] = outside[i]! < 0 ? -width : -far(i, outside[i]!) + 0.5 - data[outside[i]!]!;
    else result[i] = inside[i]! < 0 ? width : far(i, inside[i]!) + 0.5 - data[inside[i]!]!;
  }
  return result;
}

/** The part of `mask` that `keep` picks, measured. `soft` is the distance at which being further stops counting. */
function measure(mask: Mask, keep: ((index: number) => boolean) | null, soft: number, reach = soft * 3): Shape | null {
  const { width, height, data } = mask;
  let [left, right, top, bottom, area] = [Infinity, -Infinity, Infinity, -Infinity, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const a = data[i]!;
      if (a < 0.02 || (keep && !keep(i))) continue;
      // Partly covered pixels push the box out by what they cover.
      left = Math.min(left, x + 1 - a);
      right = Math.max(right, x + a);
      top = Math.min(top, y + 1 - a);
      bottom = Math.max(bottom, y + a);
      area += a;
    }
  }
  if (!(right > left && bottom > top) || area < 0.5) return null;
  const pad = Math.ceil(reach) + 2;
  const originX = Math.floor(left) - pad;
  const originY = Math.floor(top) - pad;
  const cols = Math.ceil(right) + pad - originX;
  const rows = Math.ceil(bottom) + pad - originY;
  const piece = new Float32Array(cols * rows);
  for (let y = Math.max(0, originY); y < Math.min(height, originY + rows); y++) {
    for (let x = Math.max(0, originX); x < Math.min(width, originX + cols); x++) {
      const i = y * width + x;
      if (!keep || keep(i)) piece[(y - originY) * cols + x - originX] = data[i]!;
    }
  }
  const field = distances({ width: cols, height: rows, data: piece });
  for (let i = 0; i < field.length; i++) field[i] = field[i]! / (1 + Math.abs(field[i]!) / soft);
  const box = { x: left, y: top, w: right - left, h: bottom - top };
  return { box, left: originX, top: originY, cols, rows, field, fill: Math.min(1, area / (box.w * box.h)) };
}

/** Which letter each pixel of the word belongs to, by connected shape, so kerned letters that overlap stay whole. */
function letterShapes(word: Mask, breaks: number[], em: number, soft: number): Shape[] {
  const { width, height, data } = word;
  const letterAt = (x: number) => {
    let i = 0;
    while (i < breaks.length && x >= breaks[i]!) i++;
    return i;
  };
  const owner = new Int16Array(width * height).fill(-1);
  const stack: number[] = [];
  const members: number[] = [];
  for (let seed = 0; seed < data.length; seed++) {
    if (owner[seed] !== -1 || data[seed]! < 0.02) continue;
    stack.push(seed);
    members.length = 0;
    owner[seed] = -2;
    let [left, right] = [width, 0];
    while (stack.length) {
      const i = stack.pop()!;
      members.push(i);
      const x = i % width;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      for (const j of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (j < 0 || j >= data.length || owner[j] !== -1 || data[j]! < 0.02) continue;
        owner[j] = -2;
        stack.push(j);
      }
    }
    // One letter, even if its arms reach over a neighbour, unless it plainly runs through several (a joined script).
    const slack = Math.min(em * 0.18, (right - left) * 0.34);
    const [a, b] = [letterAt(left + slack), letterAt(right - slack)];
    for (const i of members) owner[i] = a === b ? a : letterAt((i % width) + 0.5);
  }
  const shapes: Shape[] = [];
  for (let letter = 0; letter <= breaks.length; letter++) {
    const shape = measure(word, (i) => owner[i] === letter, soft);
    if (shape) shapes.push(shape);
  }
  return shapes;
}

/** Where in the icon each letter's drop gathers: the strip that holds the same share of the ink. */
function iconStrips(icon: Mask, box: Box, shares: number[]) {
  const { width, height, data } = icon;
  const strips: { box: Box; x: number; y: number }[] = [];
  let total = 0;
  for (let i = 0; i < data.length; i++) total += data[i]!;
  let [sum, sumX, sumY, wanted, left] = [0, 0, 0, shares[0]! * total, box.x];
  let filled = 0;
  for (let x = 0; x < width && strips.length < shares.length; x++) {
    let column = 0;
    let middle = 0;
    for (let y = 0; y < height; y++) {
      column += data[y * width + x]!;
      middle += data[y * width + x]! * (y + 0.5);
    }
    if (!column) continue;
    middle /= column;
    // A column can end one strip and fill the next.
    let used = 0;
    while (strips.length < shares.length - 1 && filled + column - used >= wanted) {
      const part = wanted - filled;
      const end = x + (used + part) / column;
      sum += part;
      sumX += part * end;
      sumY += part * middle;
      strips.push({ box: { x: left, y: box.y, w: end - left, h: box.h }, x: sumX / sum, y: sumY / sum });
      used += part;
      filled = wanted;
      wanted += shares[strips.length]! * total;
      left = end;
      sum = sumX = sumY = 0;
    }
    const rest = column - used;
    sum += rest;
    sumX += rest * (x + 0.5);
    sumY += rest * middle;
    filled += rest;
  }
  const last = sum || 1;
  strips.push({ box: { x: left, y: box.y, w: box.x + box.w - left, h: box.h }, x: sumX / last || left, y: sumY / last || box.y });
  return strips;
}

/** Read `shape`'s field at a point, between its pixels. */
function sample({ left, top, cols, rows, field }: Shape, x: number, y: number): number {
  const px = Math.max(0, Math.min(cols - 1.001, x - left - 0.5));
  const py = Math.max(0, Math.min(rows - 1.001, y - top - 0.5));
  const col = px | 0;
  const at = (py | 0) * cols + col;
  const u = px - col;
  const v = py - (py | 0);
  const a = field[at]! + (field[at + 1]! - field[at]!) * u;
  const b = field[at + cols]! + (field[at + cols + 1]! - field[at + cols]!) * u;
  return a + (b - a) * v;
}

export interface MorphOptions {
  icon: Mask;
  word: Mask;
  /** Where one letter ends and the next begins, left to right. */
  breaks: number[];
  rtl: boolean;
  /** Font size in mask pixels. */
  em: number;
  /** How springy the letters land, 0 to 1. */
  bounce?: number;
}

const BINS = 256;

export function wordMorph({ icon, word, breaks, rtl, em, bounce = 1 }: MorphOptions): WordMorph | null {
  /** Past this far from an edge, further hardly counts. Keeps big shapes from drowning thin ones. */
  const soft = em * 0.12;
  const letters = letterShapes(word, breaks, em, soft);
  /** The same for the whole icon: more, so its outline swells and closes instead of tearing. */
  const softer = em * 0.4;
  const whole = measure(icon, null, softer, em * 0.5);
  if (!letters.length || !whole) return null;

  const count = letters.length;
  const { width, height } = word;
  const areaOf = ({ box, fill }: Shape) => box.w * box.h * fill;
  const ink = areaOf(whole);
  const total = letters.reduce((sum, letter) => sum + areaOf(letter), 0);
  const strips = iconStrips(icon, whole.box, letters.map((letter) => areaOf(letter) / total));
  const drops = letters.map((letter) => ({ from: Math.sqrt((4 / Math.PI) * ink * (areaOf(letter) / total)), to: Math.sqrt((4 / Math.PI) * areaOf(letter)) }));
  // Drops sit as far apart as the ink they came from, letters as far apart as they're set.
  const gaps = letters.map(({ box }, i) => i ? {
    from: strips[i]!.x - strips[i - 1]!.x - (drops[i]!.from + drops[i - 1]!.from) / 2,
    to: box.x - letters[i - 1]!.box.x - letters[i - 1]!.box.w,
  } : { from: 0, to: 0 });
  const middle = {
    from: (strips[0]!.x - drops[0]!.from / 2 + strips[count - 1]!.x + drops[count - 1]!.from / 2) / 2,
    to: (letters[0]!.box.x + letters[count - 1]!.box.x + letters[count - 1]!.box.w) / 2,
  };
  const floor = whole.box.y + whole.box.h;
  const center = whole.box.x + whole.box.w / 2;

  const all = new Float32Array(width * height);
  const own = new Float32Array(width * height);
  const melted = new Float32Array(width);
  const spine = new Float32Array(width);
  const histogram = new Float32Array(BINS);
  const frame: MorphLetter[] = letters.map((letter, i) => ({ now: { ...letter.box }, icon: strips[i]!.box, word: letter.box, done: 0 }));
  const state = letters.map(() => ({ x: 0, y: 0, w: 0, h: 0, angle: 0, bloom: 0 }));

  /** The edge that leaves `target` pixels inside, from a histogram of distances. */
  const level = (target: number, soft: number) => {
    let sum = 0;
    let bin = 0;
    while (bin < BINS && sum + histogram[bin]! < target) sum += histogram[bin++]!;
    return ((bin + (histogram[bin] ? (target - sum) / histogram[bin]! : 0)) / BINS) * soft * 2 - soft;
  };
  const tally = (d: number, soft: number) => {
    const bin = ((d + soft) * BINS) / (soft * 2);
    histogram[bin < 0 ? 0 : bin >= BINS ? BINS - 1 : bin | 0]!++;
  };
  const squeeze = (d: number, soft: number) => d / (1 + Math.abs(d) / soft);

  /** Lay the drops and letters out for time `t`. */
  const place = (t: number, leap: number) => {
    let span = 0;
    for (let i = 0; i < count; i++) {
      const order = count > 1 ? (rtl ? count - 1 - i : i) / (count - 1) : 0;
      const travel = smooth((t - 0.16 - order * 0.2) / 0.5);
      const time = clamp((t - 0.3 - order * 0.24) / 0.46);
      const bloom = smooth(time / 0.7);
      const at = state[i]!;
      const { box } = letters[i]!;
      const size = mix(drops[i]!.from, drops[i]!.to, travel);
      at.bloom = bloom;
      at.w = mix(size, box.w, bloom);
      at.h = mix(size, box.h, bloom);
      const hop = Math.sin(Math.PI * clamp(time / 0.66)) * em * 0.2 * bounce;
      at.y = mix(strips[i]!.y - leap * em * 0.16, box.y + box.h / 2, travel) - hop;
      if (i) {
        // The ribbon snaps wide, a little too far, and pinches into beads. Then each letter pulls up to the last.
        const pull = clamp((t - 0.28 - order * 0.1) / 0.3);
        const snap = smooth(pull * 1.5) + Math.sin(Math.PI * clamp((pull - 0.3) / 0.7)) * 0.3 * bounce;
        span += mix(mix(gaps[i]!.from, em * 0.05, snap), gaps[i]!.to, Math.max(bloom, state[i - 1]!.bloom) * travel);
      }
      at.x = span + at.w / 2;
      span += at.w;

      // It lands with a squash that rings out, feet on the ground.
      const ring = clamp((time - 0.5) / 0.5);
      const spring = Math.sin(ring * Math.PI * 2) * (1 - ring) ** 1.5 * ring ** 0.5 * bounce;
      const tall = at.h * (1 + 0.36 * spring);
      at.y -= (tall - at.h) / 2;
      at.h = tall;
      at.w *= 1 - 0.3 * spring;
      at.angle = Math.sin(Math.PI * clamp(time / 0.8)) ** 2 * (rtl ? 0.14 : -0.14) * bounce;
    }
    const left = mix(middle.from, middle.to, smooth(t)) - span / 2;
    for (const at of state) at.x += left;
  };

  /** Add letter `i` to the liquid, somewhere between its drop and itself. */
  const pour = (i: number, melting: boolean) => {
    const { x: cx, y: cy, w, h, angle, bloom } = state[i]!;
    const letter = letters[i]!;
    const { box } = letter;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    // Neighbours hold on to each other, more willingly while both are drops.
    const hold = (j: number) => em * 0.24 * Math.sqrt((1 - bloom) * (1 - (state[j]?.bloom ?? 1)));
    const neck = hold(i - 1);
    const margin = melting ? em * 0.5 : soft * 0.5 + Math.max(neck, hold(i + 1)) * 1.25;
    const rx = (Math.abs(cos) * w + Math.abs(sin) * h) / 2 + margin;
    const ry = (Math.abs(cos) * h + Math.abs(sin) * w) / 2 + margin;
    const x0 = Math.max(1, Math.floor(cx - rx));
    const x1 = Math.min(width - 2, Math.ceil(cx + rx));
    const y0 = Math.max(1, Math.floor(cy - ry));
    const y1 = Math.min(height - 2, Math.ceil(cy + ry));
    const mixed = bloom > 0 && bloom < 1;
    if (mixed) histogram.fill(0);
    for (let y = y0; y <= y1; y++) {
      const dy = y + 0.5 - cy;
      for (let x = x0, at = y * width + x0; x <= x1; x++, at++) {
        const dx = x + 0.5 - cx;
        const u = (dx * cos + dy * sin) / w;
        const v = (dy * cos - dx * sin) / h;
        let d = 0;
        if (bloom < 1) d = (1 - bloom) * squeeze((Math.sqrt(u * u + v * v) - 0.5) * Math.min(w, h), soft);
        if (bloom > 0) d += bloom * sample(letter, box.x + (u + 0.5) * box.w, box.y + (v + 0.5) * box.h);
        own[at] = d;
        if (mixed) tally(d, soft);
      }
    }
    // Where a thin shape meets a round one they cancel out. Move the edge so it keeps its share of ink.
    const edge = mixed ? level(w * h * mix(Math.PI / 4, letter.fill, bloom), soft) * smooth(Math.min(bloom, 1 - bloom) * 5) : 0;
    for (let y = y0; y <= y1; y++) {
      for (let at = y * width + x0, end = y * width + x1; at <= end; at++) {
        const flat = own[at]! - edge;
        const room = 1 - Math.abs(flat) / soft;
        const d = flat / (room > 0.1 ? room : 0.1);
        const old = all[at]!;
        const touch = neck - Math.abs(old - d);
        all[at] = (old < d ? old : d) - (touch > 0 ? (touch * touch) / (4 * neck) : 0);
      }
    }
  };

  /** Blend the whole icon into the liquid, from one side to the other. */
  const melt = (t: number, wide: number, tall: number, rise: number) => {
    let share = 0;
    for (let x = 0; x < width; x++) {
      const across = clamp((x + 0.5 - whole.box.x) / whole.box.w);
      melted[x] = smooth((t - 0.12 - (rtl ? 1 - across : across) * 0.07) / 0.26);
      if (x + 0.5 > whole.box.x && x + 0.5 < whole.box.x + whole.box.w) share += melted[x]! / whole.box.w;
    }
    // The ribbon's middle in every column, for the icon to be drawn into.
    for (let x = 0, i = 0; x < width; x++) {
      while (i < count - 2 && x + 0.5 > state[i + 1]!.x) i++;
      const a = state[i]!;
      const b = state[Math.min(i + 1, count - 1)]!;
      spine[x] = mix(a.y, b.y, smooth((x + 0.5 - a.x) / (b.x - a.x || 1)));
    }
    // Only where there's something to see, with a little room to swell.
    const spare = em * 0.15;
    const { box } = whole;
    const reach = (low: number, high: number, size: number) => [Math.max(1, Math.floor(low - spare)), Math.min(size - 2, Math.ceil(high + spare))] as const;
    const [x0, x1] = reach(
      Math.min(center - (box.w / 2) * wide, ...state.map((at) => at.x - at.w / 2)),
      Math.max(center + (box.w / 2) * wide, ...state.map((at) => at.x + at.w / 2)), width);
    const [y0, y1] = reach(
      Math.min(floor - box.h * tall - rise, ...state.map((at) => at.y - at.h / 2)),
      Math.max(floor - rise, ...state.map((at) => at.y + at.h / 2)), height);
    histogram.fill(0);
    let liquid = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0, at = y * width + x0; x <= x1; x++, at++) {
        const m = melted[x]!;
        if (all[at]! < 0) liquid++;
        const pool = squeeze(all[at]!, softer);
        let d = pool;
        if (m < 1) {
          const drawn = spine[x]! + (y + 0.5 - spine[x]!) / (1 - 0.65 * m);
          d = m * pool + (1 - m) * sample(whole, center + (x + 0.5 - center) / wide, floor + (drawn + rise - floor) / tall);
        }
        own[at] = d;
        tally(d, softer);
      }
    }
    const edge = share > 0 ? level(mix(ink * wide * tall, liquid, clamp(share)) * (1 + (0.2 + 0.7 * (1 - whole.fill)) * Math.sin(Math.PI * clamp(share))), softer) : 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0, at = y * width + x0; x <= x1; x++, at++) {
        const m = melted[x]!;
        all[at] = own[at]! - edge * smooth(Math.min(m, 1 - m) * 5);
      }
    }
  };

  return {
    outline(progress, visit) {
      const t = clamp(progress);
      const spirit = mix(0.4, 1, bounce);
      const crouch = bump(t, 0, 0.22) * spirit;
      const leap = bump(t, 0.1, 0.54) * spirit;
      const tall = 1 - 0.24 * crouch + 0.2 * leap;
      const wide = 1 + 0.15 * crouch - 0.06 * leap;
      const rise = leap * em * 0.16;
      place(t, leap);
      all.fill(em * 4);
      const melting = t < 0.45;
      if (t > 0.12) for (let i = 0; i < count; i++) pour(i, melting);
      if (melting) melt(t, wide, tall, rise);

      for (const [i, { now, icon: from }] of frame.entries()) {
        const at = state[i]!;
        const order = count > 1 ? (rtl ? count - 1 - i : i) / (count - 1) : 0;
        const m = smooth((t - 0.12 - order * 0.07) / 0.26);
        now.w = mix(from.w * wide, at.w, m);
        now.h = mix(from.h * tall, at.h, m);
        now.x = mix(center + (from.x + from.w / 2 - center) * wide, at.x, m);
        now.y = mix(floor - (floor - from.y - from.h / 2) * tall - rise, at.y, m);
        frame[i]!.done = mix(smooth((t - 0.2 - order * 0.24) / 0.4), 1, at.bloom);
      }
      contours(all, width, height, visit);
      return frame;
    },
  };
}
