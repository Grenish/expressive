/**
 * Goo geometry (pure, engine-agnostic): the outline of shapes that melt together.
 *
 * Each shape is a distance field: how far a point is from its edge. A smooth
 * minimum of those fields is one surface that fillets where shapes meet, the way
 * surface tension does, and marching squares walks its edge into a single SVG
 * path. No blur filter: the edge is a real curve, so it stays sharp at any zoom,
 * takes the theme's color and shadow, and never touches the text above it.
 *
 * A frame costs one pass over a few thousand grid points in reused buffers.
 */

/** A rounded rectangle, by its centre. `r` is the corner radius, `k` how far away it starts to stick (px). */
export interface GooBody {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  k: number;
}

/** A neck from a to b. Its radius goes from `ar` down to `waist` at `pinch` (0 = a, 1 = b) and up to `br`. */
export interface GooStrand {
  ax: number;
  ay: number;
  ar: number;
  bx: number;
  by: number;
  br: number;
  waist: number;
  pinch: number;
  k: number;
}

const FAR = 1e4;

/** Smooth minimum: like `Math.min`, but values closer than `k` blend, and dip below both. */
export function smoothMin(a: number, b: number, k: number): number {
  const h = k - Math.abs(a - b);
  return h > 0 ? Math.min(a, b) - (h * h) / (4 * k) : Math.min(a, b);
}

/** Distance from a point to a body's edge; negative inside. */
export function bodyDistance(body: GooBody, px: number, py: number): number {
  const hw = body.w / 2;
  const hh = body.h / 2;
  const r = Math.min(body.r, hw, hh);
  const qx = Math.abs(px - body.x) - hw + r;
  const qy = Math.abs(py - body.y) - hh + r;
  return (qx > 0 && qy > 0 ? Math.sqrt(qx * qx + qy * qy) : Math.max(qx, qy)) - r;
}

// Scratch, shared by every goo on the page and only ever grown: a frame allocates nothing but its string.
let field = new Float32Array(0);
/** Edge → the edge the outline leaves its cell by. Horizontal edges are even, vertical ones odd. */
let next = new Int32Array(0);
let crossX = new Float32Array(0);
let crossY = new Float32Array(0);
let starts = new Int32Array(0);
let loopX = new Float32Array(512);
let loopY = new Float32Array(512);
let flat = new Uint8Array(512);

function reserve(nodes: number) {
  if (field.length >= nodes) return;
  const size = Math.ceil(nodes * 1.5);
  field = new Float32Array(size);
  next = new Int32Array(size * 2).fill(-1);
  crossX = new Float32Array(size * 2);
  crossY = new Float32Array(size * 2);
  starts = new Int32Array(size * 2);
}

function pushPoint(index: number, x: number, y: number) {
  if (index >= loopX.length) {
    const grow = (from: Float32Array) => {
      const to = new Float32Array(from.length * 2);
      to.set(from);
      return to;
    };
    loopX = grow(loopX);
    loopY = grow(loopY);
    flat = new Uint8Array(loopX.length);
  }
  loopX[index] = x;
  loopY[index] = y;
}

const n = (value: number) => Math.round(value * 100) / 100;

/**
 * The outline of every body and strand melted together, as SVG path data.
 * `cell` is the grid size in px: about a tenth of the thinnest shape looks exact.
 */
export function traceGoo(bodies: readonly GooBody[], strands: readonly GooStrand[], cell: number): string {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  const include = (x: number, y: number, rx: number, ry: number) => {
    left = Math.min(left, x - rx);
    top = Math.min(top, y - ry);
    right = Math.max(right, x + rx);
    bottom = Math.max(bottom, y + ry);
  };
  for (const b of bodies) if (b.w > 0 && b.h > 0) include(b.x, b.y, b.w / 2 + b.k / 2, b.h / 2 + b.k / 2);
  for (const s of strands) {
    include(s.ax, s.ay, s.ar + s.k / 2, s.ar + s.k / 2);
    include(s.bx, s.by, s.br + s.k / 2, s.br + s.k / 2);
  }
  if (!(right > left)) return "";

  // Snapped to the page, not to the shapes, so a still edge gives the same points every frame.
  const ox = (Math.floor(left / cell) - 1) * cell;
  const oy = (Math.floor(top / cell) - 1) * cell;
  const cols = Math.ceil((right - ox) / cell) + 2;
  const rows = Math.ceil((bottom - oy) / cell) + 2;
  reserve(cols * rows);
  field.fill(FAR, 0, cols * rows);

  /* Fill: each shape only visits the grid points it can affect. */
  const clampCol = (x: number) => Math.min(cols - 1, Math.max(0, x));
  const clampRow = (y: number) => Math.min(rows - 1, Math.max(0, y));
  for (const b of bodies) {
    if (!(b.w > 0 && b.h > 0)) continue;
    const hw = b.w / 2;
    const hh = b.h / 2;
    const r = Math.min(b.r, hw, hh);
    const pad = b.k + cell * 2;
    const c0 = clampCol(Math.floor((b.x - hw - pad - ox) / cell));
    const c1 = clampCol(Math.ceil((b.x + hw + pad - ox) / cell));
    const r0 = clampRow(Math.floor((b.y - hh - pad - oy) / cell));
    const r1 = clampRow(Math.ceil((b.y + hh + pad - oy) / cell));
    for (let j = r0; j <= r1; j++) {
      const qy = Math.abs(oy + j * cell - b.y) - hh + r;
      for (let i = c0, at = j * cols + c0; i <= c1; i++, at++) {
        const qx = Math.abs(ox + i * cell - b.x) - hw + r;
        const d = (qx > 0 && qy > 0 ? Math.sqrt(qx * qx + qy * qy) : qx > qy ? qx : qy) - r;
        const old = field[at]!;
        const h = b.k - Math.abs(old - d);
        field[at] = (old < d ? old : d) - (h > 0 ? (h * h) / (4 * b.k) : 0);
      }
    }
  }
  for (const s of strands) {
    const dx = s.bx - s.ax;
    const dy = s.by - s.ay;
    const length2 = dx * dx + dy * dy || 1e-6;
    const pad = Math.max(s.ar, s.br, s.waist) + s.k + cell * 2;
    const c0 = clampCol(Math.floor((Math.min(s.ax, s.bx) - pad - ox) / cell));
    const c1 = clampCol(Math.ceil((Math.max(s.ax, s.bx) + pad - ox) / cell));
    const r0 = clampRow(Math.floor((Math.min(s.ay, s.by) - pad - oy) / cell));
    const r1 = clampRow(Math.ceil((Math.max(s.ay, s.by) + pad - oy) / cell));
    for (let j = r0; j <= r1; j++) {
      const py = oy + j * cell - s.ay;
      for (let i = c0, at = j * cols + c0; i <= c1; i++, at++) {
        const px = ox + i * cell - s.ax;
        let t = (px * dx + py * dy) / length2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = px - t * dx;
        const ey = py - t * dy;
        // A soap-film profile: steep where it leaves the shape, nearly straight at the waist.
        const u = t < s.pinch ? (s.pinch - t) / s.pinch : s.pinch < 1 ? (t - s.pinch) / (1 - s.pinch) : 0;
        const radius = s.waist + ((t < s.pinch ? s.ar : s.br) - s.waist) * u * u * u;
        const d = Math.sqrt(ex * ex + ey * ey) - radius;
        const old = field[at]!;
        const h = s.k - Math.abs(old - d);
        field[at] = (old < d ? old : d) - (h > 0 ? (h * h) / (4 * s.k) : 0);
      }
    }
  }

  /*
   * March: every cell the outline crosses links the edge it comes in by to the
   * edge it leaves by, always with the inside on the right. The grid's rim is
   * always outside, so every chain closes.
   */
  let count = 0;
  const link = (from: number, to: number) => {
    next[from] = to;
    starts[count++] = from;
    const node = from >> 1;
    const vertical = from & 1;
    const a = field[node]!;
    const b = field[vertical ? node + cols : node + 1]!;
    const t = a / (a - b);
    const col = node % cols;
    const row = (node - col) / cols;
    crossX[from] = ox + (vertical ? col : col + t) * cell;
    crossY[from] = oy + (vertical ? row + t : row) * cell;
  };
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0, at = j * cols; i < cols - 1; i++, at++) {
      const tl = field[at]!;
      const tr = field[at + 1]!;
      const bl = field[at + cols]!;
      const br = field[at + cols + 1]!;
      const kind = (tl < 0 ? 1 : 0) | (tr < 0 ? 2 : 0) | (br < 0 ? 4 : 0) | (bl < 0 ? 8 : 0);
      if (kind === 0 || kind === 15) continue;
      const T = at * 2;
      const B = (at + cols) * 2;
      const L = at * 2 + 1;
      const R = (at + 1) * 2 + 1;
      switch (kind) {
        case 1: link(T, L); break;
        case 2: link(R, T); break;
        case 3: link(R, L); break;
        case 4: link(B, R); break;
        case 6: link(B, T); break;
        case 7: link(B, L); break;
        case 8: link(L, B); break;
        case 9: link(T, B); break;
        case 11: link(R, B); break;
        case 12: link(L, R); break;
        case 13: link(T, R); break;
        case 14: link(L, T); break;
        // Two opposite corners: the middle decides whether they touch.
        case 5:
          if (tl + tr + bl + br < 0) { link(T, R); link(B, L); } else { link(T, L); link(B, R); }
          break;
        case 10:
          if (tl + tr + bl + br < 0) { link(L, T); link(R, B); } else { link(R, T); link(L, B); }
          break;
      }
    }
  }

  let path = "";
  for (let s = 0; s < count; s++) {
    let edge = starts[s]!;
    if (next[edge]! < 0) continue;
    let length = 0;
    while (next[edge]! >= 0) {
      pushPoint(length++, crossX[edge]!, crossY[edge]!);
      const to = next[edge]!;
      next[edge] = -1;
      edge = to;
    }
    if (length > 2) path += smoothLoop(length);
  }
  return path;
}

/** A closed curve through the middle of every side, with the points as handles. Long straight runs keep only their ends. */
function smoothLoop(length: number): string {
  for (let i = 0; i < length; i++) {
    const a = i === 0 ? length - 1 : i - 1;
    const b = i === length - 1 ? 0 : i + 1;
    const ux = loopX[i]! - loopX[a]!;
    const uy = loopY[i]! - loopY[a]!;
    const vx = loopX[b]! - loopX[i]!;
    const vy = loopY[b]! - loopY[i]!;
    flat[i] = Math.abs(ux * vy - uy * vx) < 0.002 ? 1 : 0;
  }
  let path = "";
  let px = 0;
  let py = 0;
  let first = -1;
  let qx = 0;
  let qy = 0;
  let mx = 0;
  let my = 0;
  for (let i = 0; i < length; i++) {
    // Its neighbours must be straight too, or the curve next to it would change shape.
    if (flat[i] && flat[i === 0 ? length - 1 : i - 1] && flat[i === length - 1 ? 0 : i + 1]) continue;
    const x = loopX[i]!;
    const y = loopY[i]!;
    if (first < 0) {
      first = i;
      qx = x;
      qy = y;
    } else {
      const hx = n((px + x) / 2);
      const hy = n((py + y) / 2);
      if (!path) {
        path = `M${hx} ${hy}`;
        mx = hx;
        my = hy;
      } else {
        path += `Q${n(px)} ${n(py)} ${hx} ${hy}`;
      }
    }
    px = x;
    py = y;
  }
  if (!path) return "";
  const hx = n((px + qx) / 2);
  const hy = n((py + qy) / 2);
  return `${path}Q${n(px)} ${n(py)} ${hx} ${hy}Q${n(qx)} ${n(qy)} ${mx} ${my}Z`;
}

/** Where a neck leaves `body` toward a point: the nearest spot on its spine, so a long pill lets go by its end. */
export function anchor(body: GooBody, tx: number, ty: number): [number, number, number] {
  const r = Math.min(body.w, body.h) / 2;
  const sx = body.w / 2 - r;
  const sy = body.h / 2 - r;
  return [body.x + Math.max(-sx, Math.min(sx, tx - body.x)), body.y + Math.max(-sy, Math.min(sy, ty - body.y)), r];
}

const strand = (): GooStrand => ({ ax: 0, ay: 0, ar: 0, bx: 0, by: 0, br: 0, waist: 0, pinch: 0.5, k: 0 });

/** Seconds for the two halves of a snapped neck to pull back. */
const RECOIL = 0.05;

/**
 * The neck between two bodies. It thins as they part, snaps when it's too thin
 * to hold, and then both halves whip back, leaving a bead where it broke.
 */
export class GooNeck {
  broken = false;
  /** The bead left by the snap. It drifts into `b`; `w` is 0 when there's none. */
  readonly bead: GooBody = { x: 0, y: 0, w: 0, h: 0, r: 0, k: 0 };
  readonly strands: GooStrand[] = [];
  private readonly whole = strand();
  /** The stub left on `b` by a snap; `whole` becomes the one on `a`. */
  private readonly half = strand();
  private recoil = 0;
  private breakX = 0;
  private breakY = 0;
  private beadX = 0;
  private beadY = 0;
  private beadAge = 0;

  /** Forget the snap: the shapes are touching again. */
  mend() {
    this.broken = false;
    this.recoil = 0;
  }

  /**
   * Move the neck to follow its bodies. `reach` is the gap it can span (px),
   * `cell` the grid it's drawn on, which can't show anything thinner, and `grip`
   * (0 to 1) how firmly it holds. Returns true on the frame it snaps.
   */
  update(a: GooBody, b: GooBody, dt: number, reach: number, cell: number, grip = 1): boolean {
    const [ax, ay, ar] = anchor(a, b.x, b.y);
    const [bx, by, br] = anchor(b, a.x, a.y);
    const gap = Math.hypot(bx - ax, by - ay) - ar - br;
    const thin = Math.min(ar, br);
    const tip = cell * 0.6;
    let snapped = false;
    this.strands.length = 0;

    if (!this.broken) {
      const left = 1 - Math.max(0, gap) / reach;
      const waist = left > 0 ? thin * 0.9 * left ** 1.5 * grip : 0;
      if (gap > 0 && waist < tip) {
        this.broken = snapped = true;
        this.recoil = 1;
        // It gives at the thinnest point, nearer the smaller shape.
        const at = ar / (ar + br);
        this.breakX = ax + (bx - ax) * at;
        this.breakY = ay + (by - ay) * at;
        if (gap > thin) {
          this.bead.x = this.breakX;
          this.bead.y = this.breakY;
          this.bead.w = this.bead.h = Math.max(cell * 2.4, Math.min(9, thin * 0.5));
          this.bead.r = this.bead.w;
          this.beadX = this.beadY = this.beadAge = 0;
        }
      } else if (gap > -thin * 1.2) {
        const s = this.whole;
        s.ax = ax;
        s.ay = ay;
        s.ar = ar * 0.8;
        s.bx = bx;
        s.by = by;
        s.br = br * 0.8;
        s.waist = Math.max(waist, 0.1);
        s.pinch = ar / (ar + br);
        // The neck already flares into both shapes; any more pull would raise a hump where it meets them.
        s.k = Math.min(a.k, b.k) * 0.5;
        this.strands.push(s);
      }
    }
    if (this.broken && this.recoil > 0.04) {
      const stub = (s: GooStrand, x: number, y: number, r: number, k: number, tx: number, ty: number) => {
        // Gone once the shape has flown past the break.
        if ((this.breakX - x) * (tx - x) + (this.breakY - y) * (ty - y) <= 0) return;
        s.ax = x;
        s.ay = y;
        s.ar = r * 0.8 * Math.min(1, 0.4 + this.recoil);
        s.bx = x + (this.breakX - x) * this.recoil;
        s.by = y + (this.breakY - y) * this.recoil;
        s.br = s.waist = tip;
        s.pinch = 1;
        s.k = k * 0.5;
        this.strands.push(s);
      };
      stub(this.whole, ax, ay, ar, a.k, bx, by);
      stub(this.half, bx, by, br, b.k, ax, ay);
      this.recoil *= Math.exp(-dt / RECOIL);
    }
    const { bead } = this;
    if (bead.w > 0) {
      // Pulled home, harder the longer it's been out.
      this.beadAge += dt;
      const pull = 260 + this.beadAge * 2600;
      this.beadX += ((b.x - bead.x) * pull - this.beadX * 24) * dt;
      this.beadY += ((b.y - bead.y) * pull - this.beadY * 24) * dt;
      bead.x += this.beadX * dt;
      bead.y += this.beadY * dt;
      bead.k = b.k * 0.6;
      if (bodyDistance(b, bead.x, bead.y) < -bead.w * 0.6 || this.beadAge > 0.6) bead.w = bead.h = 0;
    }
    return snapped;
  }

  /** Its strands, sorted by the shape each hangs from. A whole neck joins both, so it goes with `a`. */
  collect(a: GooStrand[], b: GooStrand[]) {
    for (const s of this.strands) (s === this.half ? b : a).push(s);
  }

  /** Nothing left to draw or finish. */
  get idle() {
    return this.bead.w === 0 && (!this.broken || this.recoil <= 0.04);
  }
}
