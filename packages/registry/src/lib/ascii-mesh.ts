import { clamp, type Grid, type Vec } from "@/registry/lib/ascii-figure";

/*
 * Triangles for the ASCII figures that are modelled rather than computed. The
 * mesh is looked at along one direction, then asked what each character sees.
 */

export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = ([x, y, z]: Vec): Vec => {
  const n = 1 / (Math.hypot(x, y, z) || 1);
  return [x * n, y * n, z * n];
};

/** How many tiles divide each side of the view, to find triangles fast. */
const TILES = 60;

/** What a point on a triangle is made of. */
export interface Hit { depth: number; a: number; b: number; c: number; u: number; v: number; w: number }

export interface LookOptions {
  /** Side of the square that holds the mesh from any direction. */
  span?: number;
  /** Thin surfaces, such as petals, are seen from the back too. */
  thin?: boolean;
}

/** Look at a mesh along one direction. The result finds the nearest triangle at a point of that view. */
export function look(points: Float32Array, corners: Uint16Array, right: Vec, up: Vec, toward: Vec, { span = 3, thin = false }: LookOptions = {}) {
  const count = points.length / 3;
  const seen = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = points[i * 3]!, y = points[i * 3 + 1]!, z = points[i * 3 + 2]!;
    seen[i * 3] = x * right[0] + y * right[1] + z * right[2];
    seen[i * 3 + 1] = x * up[0] + y * up[1] + z * up[2];
    seen[i * 3 + 2] = x * toward[0] + y * toward[1] + z * toward[2];
  }
  // Sort the triangles by their nearest corner. Depth and index share one number, so this is a plain sort.
  const total = corners.length / 3, nearest = new Float32Array(total), order = new Float64Array(total);
  let kept = 0;
  for (let t = 0; t < total; t++) {
    const a = corners[t * 3]! * 3, b = corners[t * 3 + 1]! * 3, c = corners[t * 3 + 2]! * 3;
    const ax = seen[a]!, ay = seen[a + 1]!;
    if (!thin && (seen[b]! - ax) * (seen[c + 1]! - ay) - (seen[b + 1]! - ay) * (seen[c]! - ax) <= 0) continue; // Facing away.
    nearest[t] = Math.max(seen[a + 2]!, seen[b + 2]!, seen[c + 2]!);
    order[kept++] = Math.floor((nearest[t]! + 16) * 1e6) * 65536 + t;
  }
  // Every tile starts a chain of the triangles that touch it. Each one goes in front, so the nearest comes first.
  const first = new Int32Array(TILES * TILES).fill(-1);
  const next: number[] = [], triangle: number[] = [];
  const tile = (value: number) => clamp(Math.floor((value / span + 0.5) * TILES), 0, TILES - 1);
  for (const key of order.subarray(0, kept).sort()) {
    const t = (key % 65536) * 3;
    const a = corners[t]! * 3, b = corners[t + 1]! * 3, c = corners[t + 2]! * 3;
    const ax = seen[a]!, ay = seen[a + 1]!, bx = seen[b]!, by = seen[b + 1]!, cx = seen[c]!, cy = seen[c + 1]!;
    const right = tile(Math.max(ax, bx, cx)), bottom = tile(Math.max(ay, by, cy));
    for (let row = tile(Math.min(ay, by, cy)); row <= bottom; row++) for (let col = tile(Math.min(ax, bx, cx)); col <= right; col++) {
      next.push(first[row * TILES + col]!);
      first[row * TILES + col] = triangle.push(t) - 1;
    }
  }
  /** With `beyond`, only triangles nearer than that depth count. */
  return (x: number, y: number, hit: Hit, beyond = -9) => {
    hit.depth = beyond;
    for (let i = first[tile(y) * TILES + tile(x)]!; i >= 0; i = next[i]!) {
      const t = triangle[i]!;
      if (nearest[t / 3]! <= hit.depth) break; // So is everything after it.
      const a = corners[t]! * 3, b = corners[t + 1]! * 3, c = corners[t + 2]! * 3;
      const ax = seen[a]! - x, ay = seen[a + 1]! - y, bx = seen[b]! - x, by = seen[b + 1]! - y, cx = seen[c]! - x, cy = seen[c + 1]! - y;
      const u = bx * cy - by * cx, v = cx * ay - cy * ax, w = ax * by - ay * bx;
      if ((u < 0 || v < 0 || w < 0) && !(thin && u <= 0 && v <= 0 && w <= 0)) continue;
      const scale = 1 / (u + v + w || 1);
      const depth = (seen[a + 2]! * u + seen[b + 2]! * v + seen[c + 2]! * w) * scale;
      if (depth <= hit.depth) continue;
      hit.depth = depth;
      hit.a = a; hit.b = b; hit.c = c;
      hit.u = u * scale; hit.v = v * scale; hit.w = w * scale;
    }
    return hit.depth > beyond;
  };
}

export interface Unpacked {
  /** Points and normals, x y z each: the packed points, then the middle of every edge. */
  points: Float32Array;
  normals: Float32Array;
  corners: Uint16Array;
  /** The two points each middle lies between. */
  ends: Uint16Array;
  /** Extra bytes for each packed point, and for each point and middle. */
  own: Uint8Array;
  every: Uint8Array;
}

/**
 * Read a packed model and split its triangles in four, with a slight bulge.
 * The data is base64, little endian: each point as int16 x, y, z in 1/16384
 * units, then `own` bytes each. For the points and the middle of every edge, an
 * octahedral normal and then `every` bytes each. Last the triangles: how far
 * each corner is behind the newest point, as a variable-length number.
 */
export function unpack(data: string, { points: base, triangles, edges }: { points: number; triangles: number; edges: number }, own: number, every: number): Unpacked {
  const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  const total = base + edges;
  const points = new Float32Array(total * 3), normals = new Float32Array(total * 3);
  for (let i = 0; i < base * 3; i++) points[i] = view.getInt16(i * 2, true) / 16384;
  let at = base * 6 + base * own;
  const mine = bytes.subarray(base * 6, at);
  for (let i = 0; i < total; i++) {
    let x = view.getInt8(at++) / 127, y = view.getInt8(at++) / 127;
    const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
    normals.set(unit([x, y, z]), i * 3);
  }
  const all = bytes.subarray(at, (at += total * every));

  const coarse = new Uint16Array(triangles * 3);
  for (let i = 0, newest = 0; i < coarse.length; i++) {
    let back = 0, shift = 0, byte: number;
    do { byte = bytes[at++]!; back |= (byte & 127) << shift; shift += 7; } while (byte > 127);
    coarse[i] = newest - back;
    if (!back) newest++;
  }

  // The true surface normals, without the fine detail in the packed ones.
  const smoothed = new Float32Array(base * 3);
  const point = (i: number): Vec => [points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!];
  const uses = new Map<number, number>();
  const key = (a: number, b: number) => Math.min(a, b) * base + Math.max(a, b);
  for (let t = 0; t < coarse.length; t += 3) {
    const [a, b, c] = [coarse[t]!, coarse[t + 1]!, coarse[t + 2]!];
    const [p, q, r] = [point(a), point(b), point(c)];
    const face = cross([q[0] - p[0], q[1] - p[1], q[2] - p[2]], [r[0] - p[0], r[1] - p[1], r[2] - p[2]]);
    for (const i of [a, b, c]) for (let k = 0; k < 3; k++) smoothed[i * 3 + k]! += face[k]!;
    for (const edge of [key(a, b), key(b, c), key(c, a)]) uses.set(edge, (uses.get(edge) ?? 0) + 1);
  }
  for (let i = 0; i < base; i++) smoothed.set(unit([smoothed[i * 3]!, smoothed[i * 3 + 1]!, smoothed[i * 3 + 2]!]), i * 3);

  const ends = new Uint16Array(edges * 2);
  const middles = new Map<number, number>();
  const middle = (a: number, b: number) => {
    const edge = key(a, b);
    let m = middles.get(edge);
    if (m !== undefined) return m;
    m = base + middles.size;
    ends.set([a, b], middles.size * 2);
    middles.set(edge, m);
    for (let k = 0; k < 3; k++) points[m * 3 + k] = (points[a * 3 + k]! + points[b * 3 + k]!) / 2;
    // Push the middle out to where the surface curves, except along an open edge.
    if (uses.get(edge) === 2) {
      const shift = [0, 0, 0];
      for (const end of [a, b]) {
        let off = 0;
        for (let k = 0; k < 3; k++) off += (points[m * 3 + k]! - points[end * 3 + k]!) * smoothed[end * 3 + k]!;
        for (let k = 0; k < 3; k++) shift[k]! -= 0.3 * off * smoothed[end * 3 + k]!;
      }
      for (let k = 0; k < 3; k++) points[m * 3 + k]! += shift[k]!;
    }
    return m;
  };
  const corners = new Uint16Array(triangles * 12);
  for (let t = 0; t < triangles; t++) {
    const a = coarse[t * 3]!, b = coarse[t * 3 + 1]!, c = coarse[t * 3 + 2]!;
    const ab = middle(a, b), bc = middle(b, c), ca = middle(c, a);
    corners.set([a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca], t * 12);
  }
  return { points, normals, corners, ends, own: mine, every: all };
}

/** The nearest triangle in every character cell. */
export interface Plate {
  /** Depth toward the viewer, or -99 where there's nothing. */
  depth: Float32Array;
  /** Where the triangle's corners start in the list, and the share of the first two. */
  face: Int32Array;
  u: Float32Array;
  v: Float32Array;
}

/**
 * Draw a mesh straight onto the character cells, seen along z. For scenes with
 * thousands of small triangles this is quicker than asking `look` cell by cell.
 * Triangles from `thin` on are seen from both sides. Pass an old plate of the same size to draw on it again.
 */
export function plate({ cols, rows, left, top, width, height }: Grid, points: Float32Array, corners: Uint16Array | Uint32Array, count: number, thin: number, spare?: Plate): Plate {
  const cells = cols * rows;
  const { depth, face, u: us, v: vs } = spare?.depth.length === cells ? spare : { depth: new Float32Array(cells), face: new Int32Array(cells), u: new Float32Array(cells), v: new Float32Array(cells) };
  depth.fill(-99);
  for (let t = 0; t < count; t += 3) {
    const a = corners[t]! * 3, b = corners[t + 1]! * 3, c = corners[t + 2]! * 3;
    const ax = (points[a]! - left) / width, ay = (top - points[a + 1]!) / height;
    const bx = (points[b]! - left) / width, by = (top - points[b + 1]!) / height;
    const cx = (points[c]! - left) / width, cy = (top - points[c + 1]!) / height;
    // Rows run down the page, so a triangle that faces the viewer has a negative area here.
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (area === 0 || (area > 0 && t < thin)) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), x1 = Math.min(cols - 1, Math.floor(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))), y1 = Math.min(rows - 1, Math.floor(Math.max(ay, by, cy)));
    if (x0 > x1 || y0 > y1) continue;
    const az = points[a + 2]!, bz = points[b + 2]!, cz = points[c + 2]!, scale = 1 / area;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = ((bx - x) * (cy - y) - (by - y) * (cx - x)) * scale, v = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) * scale;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const z = az * u + bz * v + cz * (1 - u - v), i = y * cols + x;
      if (z <= depth[i]!) continue;
      depth[i] = z; face[i] = t; us[i] = u; vs[i] = v;
    }
  }
  return { depth, face, u: us, v: vs };
}
