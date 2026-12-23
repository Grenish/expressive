/**
 * Each vertical slice of the icon owns a share of its ink. Pair it with the
 * same share of the word, then do the same down the two columns. This gives
 * every stroke a destination, including disconnected paths and letter holes.
 * Pair once, then traverse the same paths in either direction.
 */
interface Band {
  start: number;
  length: number;
  share: number;
}

interface Column extends Band {
  runs: Band[];
}

function columns({ width, height, data }: ImageData) {
  const result: Column[] = [];
  let area = 0;
  for (let x = 0; x < width; x++) {
    const runs: Band[] = [];
    let ink = 0;
    const alpha = (y: number) => data[(y * width + x) * 4 + 3]! / 255;
    for (let y = 0; y < height;) {
      if (alpha(y) < 0.1) {
        y++;
        continue;
      }
      const top = y++;
      while (y < height && alpha(y) >= 0.1) y++;
      // Keep fractional coverage at the top and bottom of curved strokes.
      const start = top + 1 - alpha(top);
      const length = Math.max(alpha(top), y - 1 + alpha(y - 1) - start);
      runs.push({ start, length, share: length });
      ink += length;
    }
    if (!ink) continue;
    for (const run of runs) run.share /= ink;
    result.push({ start: x, length: 1, share: ink, runs });
    area += ink;
  }
  for (const col of result) col.share /= area;
  return result;
}

interface Pair {
  from: number;
  to: number;
  fromLength: number;
  toLength: number;
}

// A logo can have several colors or a translucent fill inside a single
// stroke. Follow those pixels as the stroke bends into its new position.
function texture(icon: ImageData, word: ImageData, first: number) {
  const from = icon.data, to = word.data;
  // Skip texture sampling for ordinary single-color icons. A partially
  // covered edge is different from a translucent region inside a stroke.
  const isFlat = (data: Uint8ClampedArray) => {
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3]!;
      if (alpha < 26) continue;
      if (alpha < 250 && data[i + 7] === alpha && data[i + 4 * icon.width + 3] === alpha) return false;
      for (let c = 0; c < 3; c++) {
        if (Math.abs(data[i + c]! - to[first + c]!) > 5) return false;
      }
    }
    return true;
  };
  if (isFlat(from) && isFlat(to)) return null;
  const pixel = (x: number, y: number) => (Math.floor(y) * icon.width + Math.floor(x)) * 4;
  return (data: Uint8ClampedArray, index: number, slice: Pair, run: Pair, v: number, t: number) => {
    const a = pixel(slice.from, run.from + run.fromLength * v);
    const b = pixel(slice.to, run.to + run.toLength * v);
    for (let c = 0; c < 4; c++) data[index * 4 + c] = mix(from[a + c]!, to[b + c]!, t);
  };
}

// Walk two ordered lists together, splitting the larger band at each boundary.
function pair<T extends Band, R>(from: T[], to: T[], make: (pair: Pair, a: T, b: T) => R) {
  const result: R[] = [];
  let i = 0, j = 0, usedA = 0, usedB = 0;
  while (i < from.length && j < to.length) {
    const a = from[i]!, b = to[j]!;
    const share = Math.min(a.share - usedA, b.share - usedB);
    const scaleA = a.length / a.share, scaleB = b.length / b.share;
    result.push(make({
      from: a.start + usedA * scaleA,
      to: b.start + usedB * scaleB,
      fromLength: share * scaleA,
      toLength: share * scaleB,
    }, a, b));
    usedA += share;
    usedB += share;
    if (usedA >= a.share - 1e-10) { i++; usedA = 0; }
    if (usedB >= b.share - 1e-10) { j++; usedB = 0; }
  }
  return result;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);

// Kerning and overhangs put the end of a glyph on either side of its
// measured advance. Split at the nearest gap, not through a letter's edge.
function letterGaps(columns: Column[], breaks: number[], width: number, height: number) {
  const ink = new Float32Array(width);
  for (const col of columns) ink[col.start] = col.share;
  const limit = Math.round(height * 0.075);
  return breaks.map((x) => {
    for (let d = 0; d < limit; d++) {
      if (ink[x - d] === 0) return x - d;
      if (ink[x + d] === 0) return x + d;
    }
    return x;
  });
}

function smooth(input: Float32Array, output: Float32Array, count: number, size: number, stride: number, radius: number) {
  for (let line = 0; line < count; line++) {
    const start = stride === 1 ? line * size : line;
    let sum = 0;
    for (let i = -radius; i < size; i++) {
      if (i + radius < size) sum += input[start + (i + radius) * stride]!;
      if (i > radius) sum -= input[start + (i - radius - 1) * stride]!;
      if (i >= 0) output[start + i * stride] = sum / (radius * 2 + 1);
    }
  }
}

/** Letter boundaries are measured in the rendered font, from left to right. */
export function wordMorph(icon: ImageData, word: ImageData, breaks: number[], rtl: boolean) {
  const a = columns(icon), b = columns(word);
  if (!a.length || !b.length) return null;

  const { width, height } = word;
  const gaps = letterGaps(b, breaks, width, height);
  let first = 3;
  for (let i = 3; i < word.data.length && word.data[first] !== 255; i += 4) {
    if (word.data[i]! > word.data[first]!) first = i;
  }
  const tint = texture(icon, word, first - 3);
  const foreground = new Uint32Array(word.data.buffer)[(first - 3) / 4]!;
  const center = (cols: Column[]) => (cols[0]!.start + cols[cols.length - 1]!.start + 1) / 2;
  const centerA = center(a), centerB = center(b);
  let letter = 0;
  const slices = pair(a, b, (span, source, target) => {
    while (letter < gaps.length && target.start >= gaps[letter]!) letter++;
    return {
      ...span, letter, runs: pair(source.runs, target.runs, (run) => run),
      left: 0, length: 0,
    };
  });

  const ink = new Float32Array(width * height);
  const temp = new Float32Array(ink.length);
  const rounded = new Float32Array(ink.length);
  const edge = new Float32Array(width);
  const phases = new Float32Array(breaks.length + 1);
  const radius = Math.max(1, Math.round(height * 0.023));

  return (output: ImageData, progress: number) => {
    new Uint32Array(output.data.buffer).fill(foreground);
    // A wave travels through the letters. Already formed letters can move
    // along the baseline while their neighbors are still part of the icon.
    for (let i = 0; i < phases.length; i++) {
      const order = rtl ? breaks.length - i : i;
      phases[i] = ease(breaks.length ? progress * 2 - order / breaks.length : progress);
    }
    let span = 0, endA = a[0]!.start, endB = b[0]!.start, previous = -1;
    for (const slice of slices) {
      const t = phases[slice.letter]!;
      span += mix(slice.from - endA, slice.to - endB, t);
      if (previous !== -1 && previous !== slice.letter) {
        const opening = (phases[previous]! + t) / 2;
        span += height * 0.12 * opening * (1 - opening);
      }
      previous = slice.letter;
      slice.left = span;
      slice.length = mix(slice.fromLength, slice.toLength, t);
      span += slice.length;
      endA = slice.from + slice.fromLength;
      endB = slice.to + slice.toLength;
    }

    ink.fill(0);
    edge.fill(0);
    const left = mix(centerA, centerB, ease(progress)) - span / 2;
    for (const slice of slices) {
      const t = phases[slice.letter]!;
      const lift = height * 0.2 * t * (1 - t);
      const x0 = left + slice.left, x1 = x0 + slice.length;
      for (let x = Math.max(0, Math.floor(x0)); x < x1 && x < width; x++) {
        const dx = Math.min(x + 1, x1) - Math.max(x, x0);
        edge[x] = Math.max(edge[x]!, Math.min(1, 85 * t * (1 - t)));
        for (const run of slice.runs) {
          const top = mix(run.from, run.to, t) - lift;
          const bottom = top + mix(run.fromLength, run.toLength, t);
          const pad = tint ? radius : 0;
          for (let y = Math.max(0, Math.floor(top) - pad); y < bottom + pad && y < height; y++) {
            const index = y * width + x;
            const dy = Math.min(y + 1, bottom) - Math.max(y, top);
            if (tint && (dy > 0 || !ink[index])) {
              const v = Math.min(0.99999, Math.max(0, (y + 0.5 - top) / (bottom - top)));
              tint(output.data, index, slice, run, v, t);
            }
            if (dy > 0) ink[index] = ink[index]! + dx * dy;
          }
        }
      }
    }

    // Round only the moving seams. Sharpen back to a solid silhouette so
    // narrow counters open cleanly and settled letters keep their edges.
    smooth(ink, temp, height, width, 1, radius);
    smooth(temp, rounded, width, height, width, radius);
    smooth(rounded, temp, height, width, 1, radius);
    smooth(temp, rounded, width, height, width, radius);
    for (let i = 0; i < ink.length; i++) {
      const amount = edge[i % width]!;
      const coverage = mix(ink[i]! - 0.5, rounded[i]! - 0.45, amount);
      const opacity = output.data[i * 4 + 3]!;
      output.data[i * 4 + 3] = opacity * Math.min(1, 0.5 + coverage * mix(1, radius, amount));
    }
  };
}
