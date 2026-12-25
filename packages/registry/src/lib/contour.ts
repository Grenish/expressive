/**
 * The outline of a sampled field, by marching squares (pure, engine-agnostic).
 *
 * `field` holds one number per grid point, negative inside the shape. Points are
 * placed where the value crosses zero between two neighbours, so an outline taken
 * from distances is far finer than its grid. Everything works in reused buffers.
 */

/** Edge → the edge the outline leaves its cell by. Horizontal edges are even, vertical ones odd. */
let next = new Int32Array(0);
let crossX = new Float32Array(0);
let crossY = new Float32Array(0);
let starts = new Int32Array(0);
let loopX = new Float32Array(512);
let loopY = new Float32Array(512);

function reserve(nodes: number) {
  if (starts.length >= nodes * 2) return;
  const size = Math.ceil(nodes * 1.5) * 2;
  next = new Int32Array(size).fill(-1);
  crossX = new Float32Array(size);
  crossY = new Float32Array(size);
  starts = new Int32Array(size);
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
  }
  loopX[index] = x;
  loopY[index] = y;
}

/**
 * Calls `visit` with every closed loop, in grid units. The arrays are shared:
 * read the first `length` entries before returning. The grid's rim has to be
 * outside the shape, so that every loop closes.
 */
export function contours(
  field: Float32Array,
  cols: number,
  rows: number,
  visit: (x: Float32Array, y: Float32Array, length: number) => void,
) {
  reserve(cols * rows);
  let count = 0;
  // Every cell the outline crosses links the edge it comes in by to the edge it leaves by, with the inside on the right.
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
    crossX[from] = vertical ? col : col + t;
    crossY[from] = vertical ? row + t : row;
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
    if (length > 2) visit(loopX, loopY, length);
  }
}
