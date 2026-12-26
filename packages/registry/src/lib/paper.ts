/*
 * Folding paper in SVG. A model says where a square sheet is creased and how it
 * looks at every step of the way. The sheet shows a picture: every triangle
 * between the creases holds that whole picture, cut to the triangle and moved
 * into place with one matrix(). No canvas and no WebGL.
 *
 * Sizes are in sheets (1 is the side of the square), x to the right, y down and z
 * toward the viewer, until draw() turns them into pixels.
 */

export type Vec = [number, number, number];
/** A rotation, as a quaternion: w, x, y, z. */
export type Turn = [number, number, number, number];

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
/** 0 before `from`, 1 after `to`, with an even start and stop in between. */
export const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: Vec): Vec => {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

// ---------------------------------------------------------------------------
// Turning

/** The model's own axes on a flat sheet: forward is the top left corner, up is toward the viewer. */
const FORWARD: Vec = [-Math.SQRT1_2, -Math.SQRT1_2, 0];
const UP: Vec = [0, 0, 1];
const RIGHT: Vec = [Math.SQRT1_2, -Math.SQRT1_2, 0];

export const FLAT: Turn = [1, 0, 0, 0];

/** The rotation that points a model's forward, up and right along `f`, `u` and `r`. */
function turnTo(f: Vec, u: Vec, r: Vec): Turn {
  const m = (i: 0 | 1 | 2, j: 0 | 1 | 2) => f[i] * FORWARD[j] + u[i] * UP[j] + r[i] * RIGHT[j];
  const [a, b, c] = [m(0, 0), m(1, 1), m(2, 2)];
  if (a + b + c > 0) {
    const s = Math.sqrt(a + b + c + 1) * 2;
    return [s / 4, (m(2, 1) - m(1, 2)) / s, (m(0, 2) - m(2, 0)) / s, (m(1, 0) - m(0, 1)) / s];
  }
  if (a > b && a > c) {
    const s = Math.sqrt(1 + a - b - c) * 2;
    return [(m(2, 1) - m(1, 2)) / s, s / 4, (m(0, 1) + m(1, 0)) / s, (m(0, 2) + m(2, 0)) / s];
  }
  if (b > c) {
    const s = Math.sqrt(1 + b - a - c) * 2;
    return [(m(0, 2) - m(2, 0)) / s, (m(0, 1) + m(1, 0)) / s, s / 4, (m(1, 2) + m(2, 1)) / s];
  }
  const s = Math.sqrt(1 + c - a - b) * 2;
  return [(m(1, 0) - m(0, 1)) / s, (m(0, 2) + m(2, 0)) / s, (m(1, 2) + m(2, 1)) / s, s / 4];
}

/** Part of the way from one rotation to another. */
export function between(a: Turn, b: Turn, t: number): Turn {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const sign = dot < 0 ? -1 : 1;
  dot *= sign;
  let p = 1 - t, q = t;
  if (dot < 0.9995) {
    const angle = Math.acos(dot), sin = Math.sin(angle);
    p = Math.sin(p * angle) / sin;
    q = Math.sin(q * angle) / sin;
  }
  const out: Turn = [p * a[0] + q * sign * b[0], p * a[1] + q * sign * b[1], p * a[2] + q * sign * b[2], p * a[3] + q * sign * b[3]];
  const length = Math.hypot(...out);
  return [out[0] / length, out[1] / length, out[2] / length, out[3] / length];
}

function rotate([w, x, y, z]: Turn, v: Vec): Vec {
  const c = cross([x, y, z], v), d = cross([x, y, z], c);
  return [v[0] + 2 * (w * c[0] + d[0]), v[1] + 2 * (w * c[1] + d[1]), v[2] + 2 * (w * c[2] + d[2])];
}

/** The viewer looks down on the scene a little, so what is farther away is also higher up. */
export const PITCH = 0.42;
const COS = Math.cos(PITCH), SIN = Math.sin(PITCH);
export const look = ([x, y, z]: Vec): Vec => [x, y * COS + z * SIN, z * COS - y * SIN];
/** The place in the scene that shows up at x, y on screen, `z` in front of the page. */
export const lookBack = (x: number, y: number, z: number): Vec => [x, (y - z * SIN) / COS, z];

/** Facing along `direction`, leaning into a turn by `bank` and nose up by `pitch`, in radians. */
export function heading(direction: Vec, bank = 0, pitch = 0): Turn {
  let f = unit(direction);
  let r = unit(cross([0, -1, 0], f));
  let u = cross(f, r);
  const tip = (a: Vec, b: Vec, angle: number): [Vec, Vec] => {
    const c = Math.cos(angle), s = Math.sin(angle);
    return [[a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s], [b[0] * c - a[0] * s, b[1] * c - a[1] * s, b[2] * c - a[2] * s]];
  };
  if (pitch) [f, u] = tip(f, u, pitch);
  if (bank) [u, r] = tip(u, r, bank);
  return turnTo(look(f), look(u), look(r));
}

// ---------------------------------------------------------------------------
// The model

export interface PackedPaper {
  corners: number;
  packed: number;
  middle: number;
  triangles: number;
  faces: number;
  steps: number;
}

export interface Paper {
  corners: number;
  /** x and y of every corner on the sheet, 0 to 1. */
  sheet: Float64Array;
  /** Three corners for every triangle, and the face it is part of. */
  triangles: Uint8Array;
  face: Uint8Array;
  faces: number;
  /** For every face, whether it looks up (1) or down (-1) when the model lies flat. */
  up: Int8Array;
  /** For every two faces: 1 when the first covers the second in the folded model, -1 when it is under it, 0 when they are apart. */
  covers: Int8Array;
  /** For every two faces, whether they share a crease. */
  joined: Uint8Array;
  /** Forward, up and right of every corner at every step. */
  steps: Float32Array[];
}

/** Unpacks a model such as `crane-model.ts`, which describes the format. */
export function readPaper(info: PackedPaper, packed: string): Paper {
  const bytes = Uint8Array.from(atob(packed), (char) => char.charCodeAt(0)), data = new DataView(bytes.buffer);
  const { corners, packed: stored, middle, faces } = info, half = stored - middle;
  const sheet = new Float64Array(corners * 2);
  let at = 0;
  for (let i = 0; i < stored; i++, at += 4) {
    const x = data.getUint16(at, true) / 65535, y = data.getUint16(at + 2, true) / 65535;
    sheet.set([x, y], i * 2);
    if (i >= middle) sheet.set([y, x], (i + half) * 2);
  }
  const triangles = bytes.slice(at, (at += info.triangles * 3)), face = bytes.slice(at, (at += info.triangles));
  const up = Int8Array.from(bytes.slice(at, (at += faces)), (v) => (v ? 1 : -1));
  const covers = new Int8Array(faces * faces), joined = new Uint8Array(faces * faces);
  let pair = 0;
  for (let i = 0; i < faces; i++) {
    for (let j = i + 1; j < faces; j++, pair++) {
      const code = (bytes[at + (pair >> 2)]! >> ((pair % 4) * 2)) & 3, sign = code === 1 ? 1 : code === 2 ? -1 : 0;
      covers[i * faces + j] = sign;
      covers[j * faces + i] = -sign;
    }
  }
  at += Math.ceil(pair / 4);
  const sides = new Map<string, number>();
  for (let k = 0; k < triangles.length; k++) {
    const t = k - (k % 3), a = triangles[k]!, b = triangles[t + ((k + 1) % 3)]!, here = face[t / 3]!, there = sides.get(`${b},${a}`);
    sides.set(`${a},${b}`, here);
    if (there !== undefined && there !== here) joined[here * faces + there] = joined[there * faces + here] = 1;
  }
  const steps = Array.from({ length: info.steps }, () => {
    const step = new Float32Array(corners * 3);
    for (let i = 0; i < stored; i++, at += 6) {
      const f = data.getInt16(at, true) / 16384, u = data.getInt16(at + 2, true) / 16384, r = data.getInt16(at + 4, true) / 16384;
      step.set([f, u, r], i * 3);
      if (i >= middle) step.set([f, u, -r], (i + half) * 3);
    }
    return step;
  });
  return { corners, sheet, triangles, face, faces, up, covers, joined, steps };
}

/** Bends `pose` to how the sheet looks when it is folded by `amount`: 0 is flat, 1 is done. */
export function foldTo({ steps }: Paper, amount: number, pose: Float64Array) {
  const last = steps.length - 1, x = clamp(amount) * last, i = Math.min(last - 1, Math.floor(x)), t = x - i;
  const a = steps[Math.max(0, i - 1)]!, b = steps[i]!, c = steps[i + 1]!, d = steps[Math.min(last, i + 2)]!;
  // A smooth curve through the steps, so the paper never changes speed with a jerk.
  const wa = ((2 - t) * t - 1) * t * 0.5, wb = ((3 * t - 5) * t * t + 2) * 0.5, wc = ((4 - 3 * t) * t + 1) * t * 0.5, wd = (t - 1) * t * t * 0.5;
  for (let k = 0; k < pose.length; k++) pose[k] = wa * a[k]! + wb * b[k]! + wc * c[k]! + wd * d[k]!;
}

// ---------------------------------------------------------------------------
// Drawing

const SVG = "http://www.w3.org/2000/svg";
export function node<K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string>, parent?: Element): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVG, name);
  for (const key in attributes) element.setAttribute(key, attributes[key]!);
  parent?.appendChild(element);
  return element;
}

type Spot = [x: number, y: number];

/** A triangle's outline, `by` pixels larger all around: neighbors overlap a little, so no seams show. Its points are cut off flat. */
function outline(corners: [Spot, Spot, Spot], by: number): string {
  const [a, b, c] = corners, out = (b[0] - a[0]) * (c[1] - a[1]) > (b[1] - a[1]) * (c[0] - a[0]) ? by : -by;
  const points = corners.flatMap((p, i) => {
    const q = corners[(i + 1) % 3]!, length = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, x = ((q[1] - p[1]) / length) * out, y = ((p[0] - q[0]) / length) * out;
    return [p, q].map((end) => `${(end[0] + x).toFixed(2)} ${(end[1] + y).toFixed(2)}`);
  });
  return `M${points.join("L")}Z`;
}

interface Facet {
  /** Holds the paper and its shade, cut to the triangle. */
  group: SVGGElement;
  clip: SVGPathElement;
  front: SVGUseElement;
  back: SVGPathElement;
  shade: SVGPathElement;
  /** Its first corner on the picture, and what turns a move on screen back into a move on the picture. */
  x: number;
  y: number;
  inverse: [number, number, number, number];
  // What is on screen now. Every change to an element costs time, so only what is different gets written.
  shown: boolean;
  side: number;
  tone: string;
  amount: number;
  /** In deep shade, which is painted under the paper instead of over it. */
  deep: boolean;
}

function createFacet(id: string, picture: string, defs: Element, parent: Element): Facet {
  const clip = node("path", {}, node("clipPath", { id }, defs)), group = node("g", { "clip-path": `url(#${id})` }, parent);
  return {
    group, clip,
    front: node("use", { href: `#${picture}` }, group),
    back: node("path", { fill: "var(--paper-back)" }, group),
    shade: node("path", {}, group),
    x: 0, y: 0, inverse: [1, 0, 0, 1], shown: true, side: 0, tone: "", amount: -1, deep: false,
  };
}

function cutFacet(facet: Facet, corners: [Spot, Spot, Spot]) {
  const [a, b, c] = corners, x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = c[0] - a[0], y2 = c[1] - a[1], det = x1 * y2 - x2 * y1;
  facet.x = a[0];
  facet.y = a[1];
  facet.inverse = [y2 / det, -x2 / det, -y1 / det, x1 / det];
  facet.clip.setAttribute("d", outline(corners, 0.7));
  const wide = outline(corners, 3);
  facet.back.setAttribute("d", wide);
  facet.shade.setAttribute("d", wide);
}

/** Moves a facet so its corners land on three places on screen, and lights it: above 0 is brighter than flat paper, below is darker. */
function placeFacet(facet: Facet, ax: number, ay: number, bx: number, by: number, cx: number, cy: number, side: number, light: number) {
  const [i, j, k, l] = facet.inverse, x1 = bx - ax, y1 = by - ay, x2 = cx - ax, y2 = cy - ay;
  const a = x1 * i + x2 * k, c = x1 * j + x2 * l, b = y1 * i + y2 * k, d = y1 * j + y2 * l;
  const x = ax - a * facet.x - c * facet.y, y = ay - b * facet.x - d * facet.y;
  facet.group.setAttribute("transform", `matrix(${a.toFixed(4)} ${b.toFixed(4)} ${c.toFixed(4)} ${d.toFixed(4)} ${x.toFixed(2)} ${y.toFixed(2)})`);
  const turned = facet.side !== side;
  if (turned) {
    facet.side = side;
    facet.front.style.display = side > 0 ? "" : "none";
    facet.back.style.display = side > 0 ? "none" : "";
  }
  const tone = light >= 0 ? "var(--paper-light)" : side > 0 ? "var(--paper-shade)" : "var(--paper-back-shade)";
  const amount = Math.round(100 * (light >= 0 ? light * 0.85 : Math.min(0.78, -light * (side > 0 ? 0.74 : 0.62)))) / 100, deep = amount > 0.5;
  if (facet.tone !== tone) facet.shade.setAttribute("fill", (facet.tone = tone));
  if (facet.amount === amount && !turned) return;
  facet.amount = amount;
  // Where two facets meet, each covers its last pixel only partly and what it painted first shows
  // through the rest. So the stronger of the two goes first, or every seam would light up.
  if (facet.deep !== deep) {
    facet.deep = deep;
    if (deep) facet.group.prepend(facet.shade);
    else {
      facet.group.append(facet.shade);
      facet.front.style.opacity = facet.back.style.opacity = "";
    }
  }
  facet.shade.setAttribute("fill-opacity", deep ? "1" : `${amount}`);
  if (deep) (side > 0 ? facet.front : facet.back).style.opacity = `${1 - amount}`;
}

/** The places in a list whose numbers already go up, as many as possible. Move the rest and the list is in order. */
function rising(list: number[]): Set<number> {
  const ends: number[] = [], before: number[] = [], places = new Set<number>();
  list.forEach((value, i) => {
    let low = 0, high = ends.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (list[ends[middle]!]! < value) low = middle + 1;
      else high = middle;
    }
    before[i] = ends[low - 1] ?? -1;
    ends[low] = i;
  });
  for (let i = ends[ends.length - 1] ?? -1; i >= 0; i = before[i]!) places.add(i);
  return places;
}

/** Where the light comes from, and how much of it a flat sheet gets. */
const LIGHT = unit([-0.42, -0.62, 0.66]);
/** How far the viewer is from the page, in sheets. */
export const EYE = 3.4;
/** The sheet floats a little above the page, which its shadow falls on. */
const LIFT = 0.09;
/** The side of the grid that tells which triangles are out of sight. */
const GRID = 256;

export interface PaperView {
  pose: Float64Array;
  turn: Turn;
  /** Where the middle of the model is, from the middle of the card, in sheets. */
  at: Vec;
  /** How much its layers are pressed together, 0 to 1. Pressed layers keep the order they were folded in. */
  pressed: number;
  /** How strong the shadow is, 0 to 1. */
  shadow: number;
  /** Light on all of it, whichever way it faces: brighter above 0, darker below, up to 1. */
  ambient: number;
}

export interface Sheet {
  /** Fits the sheet to a card, in pixels. The square in the middle of the card gets folded. */
  fit(width: number, height: number): void;
  /** Folds what sticks out of that square behind it: 0 is flat, 1 is out of sight. */
  tuck(amount: number, dx: number, dy: number, scale: number): void;
  draw(view: PaperView): void;
  hide(): void;
  remove(): void;
}

/**
 * Puts the paper into an SVG: one group for each triangle in `parent`, their clip paths in `defs`.
 * `picture` is the id of the `<image>` it shows. `shadow` needs an `<svg>` of its own, since
 * Safari can blur one as a whole but nothing inside it.
 */
export function createSheet(paper: Paper, id: string, picture: string, defs: Element, parent: Element, shadow: SVGPathElement): Sheet {
  const { corners, sheet, triangles, face, faces, up, covers, joined } = paper, count = face.length;
  const extra = node("g", {}, parent), body = node("g", {}, parent), clips = node("g", {}, defs);
  // The clip paths sit in a <g> that is easy to remove; a <defs> child is never drawn.
  const flaps = [0, 1, 2, 3].map((k) => createFacet(`${id}-flap-${k}`, picture, clips, extra));
  const facets = Array.from(face, (_, k) => createFacet(`${id}-${k}`, picture, clips, body));
  let width = 0, height = 0, side = 1, glow = 0, flapCorners: Spot[][] = [];
  const lit = (light: number) => mix(light, Math.sign(glow), Math.abs(glow));

  const x = new Float64Array(corners), y = new Float64Array(corners), z = new Float64Array(corners);
  const px = new Float64Array(corners), py = new Float64Array(corners);
  const facing = new Int8Array(count), hidden = new Uint8Array(count), box = new Float64Array(count * 4), plane = new Float64Array(count * 3);
  // The largest triangles cast the shadow; the small ones wouldn't show.
  const area = (k: number) => {
    const [a, b, c] = [triangles[k * 3]! * 2, triangles[k * 3 + 1]! * 2, triangles[k * 3 + 2]! * 2] as const;
    return (sheet[b]! - sheet[a]!) * (sheet[c + 1]! - sheet[a + 1]!) - (sheet[b + 1]! - sheet[a + 1]!) * (sheet[c]! - sheet[a]!);
  };
  const casting = Array.from(face, (_, k) => k).sort((p, q) => area(q) - area(p)).slice(0, 60);

  // What lies in front of what, for every two triangles that overlap on screen.
  const before = new Int8Array(count * count), waiting = new Float64Array(count);
  const covered: number[][] = Array.from({ length: count }, () => []), weight: number[][] = Array.from({ length: count }, () => []);
  let shape = new Float64Array(24), spare = new Float64Array(24);
  let touching = 0, order = Array.from(face, (_, k) => k);
  /** The order their groups are in. Only the ones that show have to be right. */
  const drawn = order.slice();
  // The spots of a coarse grid that are taken, and for how many frames nothing of a triangle has shown.
  const taken = new Uint8Array(GRID * GRID), unseen = new Uint8Array(count);

  /** Above 0 when triangle i is in front of j, below when it is behind, 0 when they don't overlap. The size is how sure that is, in pixels. */
  function inFront(i: number, j: number): number {
    // Cut triangle j down to the part that triangle i covers on screen.
    let n = 3;
    for (let v = 0; v < 3; v++) {
      const corner = triangles[j * 3 + v]!;
      shape[v * 2] = px[corner]!;
      shape[v * 2 + 1] = py[corner]!;
    }
    for (let e = 0; e < 3; e++) {
      const a = triangles[i * 3 + e]!, b = triangles[i * 3 + ((e + 1) % 3)]!, w = facing[i]!;
      const ex = (px[b]! - px[a]!) * w, ey = (py[b]! - py[a]!) * w;
      let m = 0;
      for (let v = 0; v < n; v++) {
        const u = (v + 1) % n, x1 = shape[v * 2]!, y1 = shape[v * 2 + 1]!, x2 = shape[u * 2]!, y2 = shape[u * 2 + 1]!;
        const p = ex * (y1 - py[a]!) - ey * (x1 - px[a]!), q = ex * (y2 - py[a]!) - ey * (x2 - px[a]!);
        if (p >= 0) {
          spare[m * 2] = x1;
          spare[m++ * 2 + 1] = y1;
        }
        if ((p > 0 && q < 0) || (p < 0 && q > 0)) {
          spare[m * 2] = x1 + ((x2 - x1) * p) / (p - q);
          spare[m++ * 2 + 1] = y1 + ((y2 - y1) * p) / (p - q);
        }
      }
      if ((n = m) < 3) return 0;
      [shape, spare] = [spare, shape];
    }
    // Then compare how deep they are in the middle of it.
    let size = 0, cx = 0, cy = 0;
    const x0 = shape[0]!, y0 = shape[1]!;
    for (let v = 1; v < n - 1; v++) {
      const x1 = shape[v * 2]!, y1 = shape[v * 2 + 1]!, x2 = shape[v * 2 + 2]!, y2 = shape[v * 2 + 3]!, part = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      size += part;
      cx += (part * (x0 + x1 + x2)) / 3;
      cy += (part * (y0 + y1 + y2)) / 3;
    }
    if (Math.abs(size) < 0.8) return 0;
    cx /= size;
    cy /= size;
    const near = plane[i * 3]! * cx + plane[i * 3 + 1]! * cy + plane[i * 3 + 2]! - plane[j * 3]! * cx - plane[j * 3 + 1]! * cy - plane[j * 3 + 2]!;
    // Layers that touch are too close to tell by depth. The folded model knows which one is on top.
    const p = face[i]!, q = face[j]!, known = covers[p * faces + q]! * facing[i]! * up[p]!;
    if (known && facing[i]! * up[p]! === facing[j]! * up[q]!) {
      if (joined[p * faces + q]) return known * 50;
      if (Math.abs(near) < touching) return known * (touching + 1 - Math.abs(near));
    }
    return near || 1e-6;
  }

  /**
   * Puts the triangles in order, from back to front, and leaves them where they were as long as that
   * is right. Where a loop makes it impossible, the least certain pair gives in.
   */
  function stack() {
    for (let k = 0; k < count; k++) {
      covered[k]!.length = weight[k]!.length = 0;
      waiting[k] = 0;
    }
    for (let i = 0; i < count; i++) {
      if (hidden[i]) continue;
      for (let j = i + 1; j < count; j++) {
        if (hidden[j] || face[i] === face[j]) continue;
        if (box[i * 4]! >= box[j * 4 + 2]! || box[j * 4]! >= box[i * 4 + 2]! || box[i * 4 + 1]! >= box[j * 4 + 3]! || box[j * 4 + 1]! >= box[i * 4 + 3]!) continue;
        let near = inFront(i, j);
        if (!near) continue;
        // Too close to call: keep what was in front, so nothing flickers.
        if (Math.abs(near) < 0.12 && before[i * count + j]) near = before[i * count + j]! * Math.abs(near);
        else before[i * count + j] = near > 0 ? 1 : -1;
        const sure = Math.min(Math.abs(near), 50), [front, behind] = near > 0 ? [i, j] : [j, i];
        covered[behind]!.push(front);
        weight[behind]!.push(sure);
        waiting[front]! += sure;
      }
    }
    const left = new Set(order);
    order = [];
    while (left.size) {
      let next = -1, least = Infinity;
      for (const k of left) {
        if (waiting[k]! >= least - 1e-9) continue;
        least = waiting[k]!;
        next = k;
        if (least < 1e-9) break;
      }
      left.delete(next);
      order.push(next);
      covered[next]!.forEach((k, m) => (waiting[k]! -= weight[next]![m]!));
    }
  }

  /** Brings the groups in that order, and moves as few as possible. */
  function arrange() {
    const show = order.filter((k) => facets[k]!.shown), stay = rising(show.map((k) => drawn.indexOf(k)));
    for (let i = show.length - 1; i >= 0; i--) {
      if (stay.has(i)) continue;
      const k = show[i]!, next = show[i + 1];
      body.insertBefore(facets[k]!.group, next === undefined ? null : facets[next]!.group);
      drawn.splice(drawn.indexOf(k), 1);
      drawn.splice(next === undefined ? drawn.length : drawn.indexOf(next), 0, k);
    }
  }

  /** Finds the triangles that others cover completely. That is more than half of a folded model. */
  function cover() {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (let k = 0; k < count; k++) {
      if (hidden[k]) continue;
      left = Math.min(left, box[k * 4]!);
      top = Math.min(top, box[k * 4 + 1]!);
      right = Math.max(right, box[k * 4 + 2]!);
      bottom = Math.max(bottom, box[k * 4 + 3]!);
    }
    const zoom = Math.min(0.5, GRID / Math.max(right - left, bottom - top));
    taken.fill(0);
    // From front to back, each takes the spots that are still free.
    for (let n = count - 1; n >= 0; n--) {
      const k = order[n]!;
      if (hidden[k]) continue;
      let free = 0;
      for (let row = Math.max(0, Math.ceil((box[k * 4 + 1]! - top) * zoom - 0.5)), end = Math.min(GRID, (box[k * 4 + 3]! - top) * zoom - 0.5); row < end; row++) {
        const level = (row + 0.5) / zoom + top;
        let from = Infinity, to = -Infinity;
        for (let e = 0; e < 3; e++) {
          const a = triangles[k * 3 + e]!, b = triangles[k * 3 + ((e + 1) % 3)]!;
          if (py[a]! <= level === py[b]! <= level) continue;
          const at = px[a]! + ((level - py[a]!) * (px[b]! - px[a]!)) / (py[b]! - py[a]!);
          from = Math.min(from, at);
          to = Math.max(to, at);
        }
        for (let spot = Math.max(0, Math.ceil((from - left) * zoom - 0.5)), last = Math.min(GRID, (to - left) * zoom - 0.5); spot < last; spot++) {
          if (taken[row * GRID + spot]) continue;
          taken[row * GRID + spot] = 1;
          free++;
        }
      }
      // Something that comes and goes stays for a moment, since hiding and showing is slow as well.
      unseen[k] = free ? 0 : Math.min(unseen[k]! + 1, 9);
    }
  }

  return {
    fit(w, h) {
      if (w === width && h === height) return;
      [width, height, side] = [w, h, Math.min(w, h)];
      const left = (w - side) / 2, top = (h - side) / 2, spot = (i: number): Spot => [left + sheet[i * 2]! * side, top + sheet[i * 2 + 1]! * side];
      facets.forEach((facet, k) => cutFacet(facet, [spot(triangles[k * 3]!), spot(triangles[k * 3 + 1]!), spot(triangles[k * 3 + 2]!)]));
      // What sticks out: a strip on the left and right of a wide card, or above and below a tall one.
      const [a, b] = [left > 0 ? [left, 0] : [0, top], left > 0 ? [left + side, 0] : [0, top + side]] as [Spot, Spot];
      const along: Spot = left > 0 ? [0, h] : [w, 0], out: Spot = left > 0 ? [left, 0] : [0, top];
      const quad = (at: Spot, sign: number): Spot[] => [at, [at[0] + along[0], at[1] + along[1]], [at[0] + along[0] + sign * out[0], at[1] + along[1] + sign * out[1]], [at[0] + sign * out[0], at[1] + sign * out[1]]];
      flapCorners = [quad(a, -1), quad(b, 1)];
      if (side < Math.max(w, h)) flapCorners.forEach((q, k) => { cutFacet(flaps[k * 2]!, [q[0]!, q[1]!, q[2]!]); cutFacet(flaps[k * 2 + 1]!, [q[0]!, q[2]!, q[3]!]); });
    },
    tuck(amount, dx, dy, scale) {
      const show = amount < 0.98 && side < Math.max(width, height);
      extra.style.display = show ? "" : "none";
      if (!show) return;
      const angle = (amount * Math.PI) / 2, cos = Math.cos(angle), sin = Math.sin(angle), wide = width > height;
      flapCorners.forEach((quad, k) => {
        const reach = wide ? (width - side) / 2 : (height - side) / 2, eye = EYE * side;
        const spots = quad.map(([qx, qy], i): Spot => {
          // The two far corners swing away from the viewer, around the edge of the square.
          const far = i > 1, z = far ? -reach * sin : 0, sign = k ? 1 : -1, back = far ? sign * reach * (1 - cos) : 0;
          const s = (scale * eye) / (eye - z), x = (qx - (wide ? back : 0) - width / 2) * s, y = (qy - (wide ? 0 : back) - height / 2) * s;
          return [width / 2 + dx + x, height / 2 + dy + y];
        });
        const [a, b, c, d] = spots as [Spot, Spot, Spot, Spot], light = lit(-sin * (k ? 0.75 : 0.45)), at = (p: Spot, q: Spot, r: Spot) => [...p, ...q, ...r] as const;
        placeFacet(flaps[k * 2]!, ...at(a, b, c), 1, light);
        placeFacet(flaps[k * 2 + 1]!, ...at(a, c, d), 1, light);
      });
    },
    draw({ pose, turn, at, pressed, shadow: dark, ambient }) {
      const f = rotate(turn, FORWARD), u = rotate(turn, UP), r = rotate(turn, RIGHT), eye = EYE * side;
      touching = 0.046 * side * pressed;
      glow = ambient;
      for (let i = 0; i < corners; i++) {
        const a = pose[i * 3]!, b = pose[i * 3 + 1]!, c = pose[i * 3 + 2]!;
        x[i] = (at[0] + f[0] * a + u[0] * b + r[0] * c) * side;
        y[i] = (at[1] + f[1] * a + u[1] * b + r[1] * c) * side;
        z[i] = (at[2] + f[2] * a + u[2] * b + r[2] * c) * side;
        const scale = eye / Math.max(eye - z[i]!, eye * 0.2);
        px[i] = width / 2 + x[i]! * scale;
        py[i] = height / 2 + y[i]! * scale;
      }
      for (let k = 0; k < count; k++) {
        const a = triangles[k * 3]!, b = triangles[k * 3 + 1]!, c = triangles[k * 3 + 2]!;
        const x1 = px[b]! - px[a]!, y1 = py[b]! - py[a]!, x2 = px[c]! - px[a]!, y2 = py[c]! - py[a]!, size = x1 * y2 - x2 * y1;
        hidden[k] = Math.abs(size) < 0.6 ? 1 : 0;
        if (hidden[k]) continue;
        facing[k] = size > 0 ? 1 : -1;
        box[k * 4] = Math.min(px[a]!, px[b]!, px[c]!);
        box[k * 4 + 1] = Math.min(py[a]!, py[b]!, py[c]!);
        box[k * 4 + 2] = Math.max(px[a]!, px[b]!, px[c]!);
        box[k * 4 + 3] = Math.max(py[a]!, py[b]!, py[c]!);
        const z1 = z[b]! - z[a]!, z2 = z[c]! - z[a]!, gx = (z1 * y2 - z2 * y1) / size, gy = (x1 * z2 - x2 * z1) / size;
        plane[k * 3] = gx;
        plane[k * 3 + 1] = gy;
        plane[k * 3 + 2] = z[a]! - gx * px[a]! - gy * py[a]!;
      }
      stack();
      cover();
      for (let k = 0; k < count; k++) {
        const facet = facets[k]!, show = !hidden[k] && unseen[k]! < 9;
        if (facet.shown !== show) facet.group.style.display = (facet.shown = show) ? "" : "none";
        if (!show) continue;
        const a = triangles[k * 3]!, b = triangles[k * 3 + 1]!, c = triangles[k * 3 + 2]!;
        const n = cross([x[b]! - x[a]!, y[b]! - y[a]!, z[b]! - z[a]!], [x[c]! - x[a]!, y[c]! - y[a]!, z[c]! - z[a]!]), length = Math.hypot(...n) * Math.sign(n[2] || 1) || 1;
        placeFacet(facet, px[a]!, py[a]!, px[b]!, py[b]!, px[c]!, py[c]!, facing[k]!, lit((n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) / length - LIGHT[2]));
      }
      arrange();
      body.style.display = "";
      if (dark < 0.01) return void shadow.setAttribute("opacity", "0");
      let d = "";
      for (const k of casting) {
        const [a, b, c] = [triangles[k * 3]!, triangles[k * 3 + 1]!, triangles[k * 3 + 2]!].map((i) => {
          const high = Math.max(0, z[i]! + LIFT * side);
          return `${(width / 2 + x[i]! + high * 0.3).toFixed(1)} ${(height / 2 + y[i]! + high * 0.52).toFixed(1)}`;
        });
        // All in the same direction, so overlaps don't cut holes.
        d += facing[k]! > 0 ? `M${a}L${b}L${c}Z` : `M${a}L${c}L${b}Z`;
      }
      shadow.setAttribute("d", d);
      shadow.ownerSVGElement!.style.filter = `blur(${((0.011 + Math.max(0, at[2] + LIFT) * 0.075) * side).toFixed(1)}px)`;
      shadow.setAttribute("opacity", (0.34 * dark).toFixed(3));
    },
    hide() {
      extra.style.display = body.style.display = "none";
      shadow.setAttribute("opacity", "0");
    },
    remove() {
      for (const element of [extra, body, clips]) element.remove();
    },
  };
}
