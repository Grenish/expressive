/**
 * Ink: marks around text, drawn the way a pen draws them.
 *
 * Every mark is the same thing underneath: a few strokes, each a row of points
 * with a width. A circle is a row that goes round, dots are a row whose width
 * keeps dropping to nothing, a highlight is a row as wide as the text is tall.
 * That's why any mark can turn into any other: the points only have to move.
 *
 * Geometry is in pixels from the start of a line's baseline, with y pointing
 * down. Everything except `measureLines` and `createPen` is a pure function.
 */
import { type Spring, type SpringState, springSettled, stepSpring } from "@/registry/lib/spring";

export type MarkName =
  | "highlight"
  | "underline"
  | "double"
  | "wavy"
  | "dotted"
  | "circle"
  | "box"
  | "brackets"
  | "burst"
  | "strike"
  | "scribble";

/** One line of the marked text. Text that wraps has several. */
export interface TextLine {
  /** Where the line's baseline begins, from the corner of the drawing. */
  x: number;
  y: number;
  width: number;
  /** The font size. Marks are measured in it, so they fit any text. */
  em: number;
  /** Free space before and after the text. None, when a comma or a letter follows directly. */
  room: [before: number, after: number];
  first: boolean;
  last: boolean;
  /** Right-to-left: the pen starts on the other side. */
  rtl: boolean;
}

type InkPoint = [x: number, y: number, width: number];

interface Stroke {
  /** Where the pen is, and how wide its line, part of the way (0 to 1) along. */
  at: (t: number) => InkPoint;
  /** Radius of the corners at both ends. Left out, the ends are round. */
  corner?: number;
  /** How far the ends lean, like a chisel tip. */
  lean?: number;
}

interface Mark {
  strokes: Stroke[];
  /** Points each stroke needs to look smooth. */
  detail: number;
}

/** A stroke as points, ready to draw or to blend with another. */
interface Trace {
  points: InkPoint[];
  corner: number;
  lean: number;
}

const { PI, abs, cos, max, min, round, sign, sin, sqrt } = Math;
const clamp = (value: number, low = 0, high = 1) => min(high, max(low, value));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/* ------------------------------------------------------------------ hand */

/** Random numbers that are the same every time for the same seed. */
function randomFrom(seed: number) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number for a string, to seed the hand with. */
export function seedOf(text: string) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash;
}

/** The small, slow drift of a hand: about -1 to 1. */
function drift(random: () => number) {
  const [a, b] = [random(), random()];
  return (t: number) => 0.6 * sin(2 * PI * (t * 0.9 + a)) + 0.4 * sin(2 * PI * (t * 2.3 + b));
}

/** Follows corner points with rounded turns, at an even pace. */
function through(corners: [number, number][], radius: number) {
  const path: [number, number][] = [corners[0]!];
  for (let i = 1; i < corners.length - 1; i++) {
    const [before, corner, after] = [corners[i - 1]!, corners[i]!, corners[i + 1]!];
    const toward = ([x, y]: [number, number]): [number, number] => {
      const length = Math.hypot(x - corner[0], y - corner[1]);
      const share = min(radius, length / 2) / length;
      return [mix(corner[0], x, share), mix(corner[1], y, share)];
    };
    const [enter, leave] = [toward(before), toward(after)];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      path.push([
        mix(mix(enter[0], corner[0], t), mix(corner[0], leave[0], t), t),
        mix(mix(enter[1], corner[1], t), mix(corner[1], leave[1], t), t),
      ]);
    }
  }
  path.push(corners[corners.length - 1]!);
  const along = distances(path);
  let i = 1;
  return (t: number) => {
    const goal = t * along[along.length - 1]!;
    if (goal < along[i - 1]!) i = 1; // it's nearly always asked in order
    while (i < path.length - 1 && along[i]! < goal) i++;
    const share = (goal - along[i - 1]!) / (along[i]! - along[i - 1]! || 1);
    return [mix(path[i - 1]![0], path[i]![0], share), mix(path[i - 1]![1], path[i]![1], share)] as const;
  };
}

/** How far along the row each point is. */
function distances(points: readonly (readonly number[])[]) {
  const along = [0];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    along.push(along[i - 1]! + Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!));
  }
  return along;
}

/* ----------------------------------------------------------------- marks */

type Draft = (line: Omit<TextLine, "x" | "y" | "rtl">, random: () => number) => Mark;

/** The pen's own width, in ems. Never thinner than 1.75px, so it holds up in small text. */
const nib = (em: number) => max(1.75, em * 0.085);

/** How far a line around the text stays from it. It takes a full stop or a comma in, rather than run through it. */
const around = ({ em, room }: Pick<TextLine, "em" | "room">) => room.map((free) => (free < 0.1 * em ? 0.33 : 0.2) * em) as TextLine["room"];

const marks: Record<MarkName, Draft> = {
  highlight({ width, em, room }, random) {
    const [edge, tilt] = [drift(random), (random() - 0.5) * 0.05 * em];
    // It's opaque, so where the next character is close it stops short of it, or it would hide it.
    const [before, after] = room.map((free) => min(0.14 * em, free)) as TextLine["room"];
    return {
      detail: 40,
      strokes: [
        {
          corner: 0.2 * em,
          lean: min(before, after) < 0.07 * em ? 0.04 : 0.12,
          at: (t) => [
            mix(-before, width + after, t),
            -0.31 * em + tilt * (0.5 - t) + 0.012 * em * edge(t),
            1.1 * em + 0.035 * em * edge(t + 0.4),
          ],
        },
      ],
    };
  },

  underline({ width, em }, random) {
    const hand = drift(random);
    return {
      detail: 48,
      strokes: [
        {
          at: (t) => [
            mix(-0.04 * em, width + 0.05 * em, t),
            0.3 * em - min(0.075 * em + 0.004 * width, 0.14 * em) * sin(PI * t ** 0.85) + 0.014 * em * hand(t),
            nib(em) * (1.15 - 0.35 * t + 0.08 * hand(t + 0.3)),
          ],
        },
      ],
    };
  },

  double({ width, em }, random) {
    const [upper, lower] = [drift(random), drift(random)];
    return {
      detail: 48,
      strokes: [
        { at: (t) => [mix(-0.04 * em, width + 0.06 * em, t), 0.2 * em - 0.04 * em * sin(PI * t) + 0.012 * em * upper(t), nib(em) * (1.05 - 0.2 * t)] },
        // The second one is quicker: a bit short, and lighter.
        {
          at: (t) => [
            mix(min(0.18 * em, width * 0.06), width - min(0.3 * em, width * 0.08), t),
            0.375 * em - 0.03 * em * sin(PI * t) + 0.014 * em * lower(t),
            nib(em) * (0.85 - 0.2 * t),
          ],
        },
      ],
    };
  },

  wavy({ width, em }, random) {
    const hand = drift(random);
    const waves = max(2, round(width / (0.5 * em)));
    return {
      detail: waves * 14,
      strokes: [
        {
          at: (t) => {
            // Swell from flat and settle back, so the ends don't break off mid-wave.
            const swell = min(1, t * waves * 1.5, (1 - t) * waves * 1.5);
            return [t * width, 0.27 * em - 0.075 * em * swell * sin(2 * PI * waves * t) + 0.01 * em * hand(t), nib(em) * 0.95];
          },
        },
      ],
    };
  },

  dotted({ width, em }) {
    const radius = max(1.2, 0.062 * em);
    const dots = max(2, round((width - 2 * radius) / (0.27 * em)) + 1);
    const gap = (width - 2 * radius) / (dots - 1);
    return {
      detail: dots * 18,
      strokes: [
        {
          corner: 0,
          at: (t) => {
            // Most points go round a dot; a few cross the empty part to the next.
            const place = t * (dots - 0.25);
            const dot = min(dots - 1, Math.floor(place));
            const turn = (place - dot) / 0.75;
            const [x, half] =
              turn <= 1 ? [radius - radius * cos(PI * turn), radius * sin(PI * turn)] : [mix(2 * radius, gap, (turn - 1) * 3), 0];
            return [dot * gap + x, 0.25 * em, 2 * half];
          },
        },
      ],
    };
  },

  circle({ width, em, room }, random) {
    const [hand, tilt] = [drift(random), (random() - 0.5) * 0.06];
    const [before, after] = around({ em, room });
    const [cx, cy] = [(width + after - before) / 2, -0.29 * em];
    // The ends sit in the spaces around the words, so the curve has to be squarish to clear the letters.
    const [rx, ry] = [(width + before + after) / 2, 0.74 * em];
    const square = clamp(0.8 - (width / em) * 0.03, 0.5, 0.8);
    const bend = (n: number) => sign(n) * abs(n) ** square;
    return {
      detail: 110,
      strokes: [
        {
          at: (t) => {
            // Anticlockwise from the top right, past where it began, and a little further out.
            const angle = -0.36 * PI - 2.2 * PI * t;
            const reach = 0.93 + 0.14 * t + 0.012 * hand(t);
            const [x, y] = [rx * bend(cos(angle)) * (1 + (reach - 1) * min(1, em / rx)), ry * bend(sin(angle)) * reach];
            return [cx + x, cy + y + x * tilt * min(1, (3 * em) / width), nib(em) * (1.1 - 0.35 * t + 0.1 * hand(t + 0.5))];
          },
        },
      ],
    };
  },

  box({ width, em, room }, random) {
    const loose = () => (random() - 0.5) * 0.07 * em;
    const [before, after] = around({ em, room });
    const [left, right, top, bottom] = [-before, width + after, -0.95 * em, 0.36 * em];
    const path = through(
      [
        [left - 0.1 * em, top + loose()],
        [right + loose(), top + loose()],
        [right + loose(), bottom + loose()],
        [left + loose(), bottom + loose()],
        [left + loose(), top - 0.12 * em],
      ],
      0.16 * em,
    );
    const hand = drift(random);
    return { detail: 150, strokes: [{ at: (t) => [...path(t), nib(em) * (1.05 - 0.2 * t + 0.1 * hand(t))] }] };
  },

  /** Text that wraps opens on its first line and closes on its last. What follows directly stays outside. */
  brackets({ width, em, room, first, last }, random) {
    const [before, after] = room.map((free) => clamp(free, 0.04 * em, 0.19 * em)) as TextLine["room"];
    const loose = () => (random() - 0.5) * 0.05 * em;
    const side = (x: number, inward: number, there: boolean): Stroke => {
      const [top, bottom] = [-0.92 * em, 0.32 * em];
      const path = through([[x + inward + loose(), top + loose()], [x, top], [x + loose(), bottom], [x + inward + loose(), bottom + loose()]], 0.1 * em);
      return { at: (t) => [...path(t), there ? nib(em) * (1.05 - 0.15 * t) : 0] };
    };
    return { detail: 60, strokes: [side(-before, 0.17 * em, first), side(width + after, -0.17 * em, last)] };
  },

  /** Three rays off the last corner, as if the word had just popped up. */
  burst({ width, em, last }, random) {
    const [x, y] = [width + 0.02 * em, -0.66 * em];
    const ray = (degrees: number, length: number): Stroke => {
      const angle = ((degrees + (random() - 0.5) * 8) * PI) / 180;
      const from = 0.22 * em;
      return {
        at: (t) => {
          const reach = from + length * em * t;
          return [x + cos(angle) * reach, y + sin(angle) * reach, last ? nib(em) * (0.8 + 0.5 * t) : 0];
        },
      };
    };
    return { detail: 24, strokes: [ray(-90, 0.28), ray(-45, 0.4), ray(0, 0.28)] };
  },

  strike({ width, em }, random) {
    const [hand, slope] = [drift(random), min(0.09 * em, width * 0.03)];
    return {
      detail: 48,
      strokes: [
        {
          at: (t) => [
            mix(-0.12 * em, width + 0.14 * em, t),
            -0.27 * em + slope * (0.5 - t) + 0.02 * em * sin(PI * t) + 0.012 * em * hand(t),
            nib(em) * (1.2 - 0.35 * t),
          ],
        },
      ],
    };
  },

  scribble({ width, em }, random) {
    const loose = (size: number) => (random() - 0.5) * size * em;
    const turns = max(5, round(width / (0.17 * em)));
    const corners = Array.from({ length: turns + 1 }, (_, k): [number, number] => {
      const up = k % 2 === 1;
      return [mix(-0.1 * em, width - 0.02 * em, k / turns) + (up ? 0.16 * em : 0) + loose(0.09), (up ? -0.68 : 0.08) * em + loose(0.2)];
    });
    const [path, hand] = [through(corners, 0.07 * em), drift(random)];
    return { detail: turns * 12, strokes: [{ at: (t) => [...path(t), nib(em) * (0.9 + 0.12 * hand(t))] }] };
  },
};

export const markNames = Object.keys(marks) as MarkName[];

/** Marks that go over the text. The others stay behind it. */
export const isOver = (name: MarkName) => name === "strike" || name === "scribble";

/** The mark for one line, as points. `least` asks for more of them than it needs. */
export function trace(name: MarkName, line: TextLine, seed: number, least = 0): Trace[] {
  const { strokes, detail } = marks[name](line, randomFrom(seed));
  const count = clamp(max(detail, least), 2, 1200);
  return strokes.map(({ at, corner = Infinity, lean = 0 }) => {
    const points = Array.from({ length: count }, (_, i): InkPoint => {
      const [x, y, width] = at(i / (count - 1));
      return [line.x + (line.rtl ? line.width - x : x), line.y + y, width];
    });
    // "Round" as a number, so it can blend with corners that aren't.
    return { points, corner: min(corner, max(...points.map((p) => p[2])) / 2), lean: line.rtl ? -lean : lean };
  });
}

/** The same row with another number of points. */
function resample(points: InkPoint[], count: number): InkPoint[] {
  if (points.length === count) return points;
  return Array.from({ length: count }, (_, i) => {
    const place = (i / (count - 1)) * (points.length - 1);
    const k = min(points.length - 2, Math.floor(place));
    return points[k]!.map((n, axis) => mix(n, points[k + 1]![axis]!, place - k)) as InkPoint;
  });
}

/** Part of the way from one mark to another. A stroke only one of them has splits off, or melts into, the first. */
function blend(from: Trace[], to: Trace[], t: number): Trace[] {
  return Array.from({ length: max(from.length, to.length) }, (_, k) => {
    const [a, b] = [from[k] ?? from[0]!, to[k] ?? to[0]!];
    const points = resample(a.points, b.points.length);
    return {
      points: b.points.map((p, i): InkPoint => [mix(points[i]![0], p[0], t), mix(points[i]![1], p[1], t), max(0, mix(points[i]![2], p[2], t))]),
      corner: max(0, mix(a.corner, b.corner, t)),
      lean: mix(a.lean, b.lean, t),
    };
  });
}

/* --------------------------------------------------------------- outline */

const CAP_STEPS = [0, 1, 2, 3, 4, 5, 6].map((k) => 1 - cos((k * PI) / 12));
const tidy = (n: number) => round(n * 100) / 100;

/**
 * The outline of the ink once the pen has gone `progress` of the way. Past 1
 * it runs on in a straight line, which is what a spring's overshoot looks like.
 */
export function outline({ points, corner, lean }: Trace, progress: number, em: number): string {
  const along = distances(points);
  const length = along[along.length - 1]!;
  const tip = length * progress;
  if (tip <= 0.01 || points.every(([, , width]) => width === 0)) return "";

  // The wet end is long and pointed while there's far to go, and settles into the real one.
  const nose = max(corner, min((length - tip) * 0.5, 1.1 * em, tip * 0.8));
  const start = min(corner, tip / 2);
  const end = min(nose, tip - start);
  const stops = [...CAP_STEPS.flatMap((s) => [s * start, tip - s * end]), ...along.filter((d) => d < tip)].sort((a, b) => a - b);

  const [left, right]: [number, number][][] = [[], []];
  let i = 1;
  for (const stop of stops) {
    while (i < points.length - 1 && along[i]! < stop) i++;
    const [a, b] = [points[i - 1]!, points[i]!];
    const step = along[i]! - along[i - 1]! || 1;
    const share = (stop - along[i - 1]!) / step;
    // The direction here, eased between the neighbours so turns stay smooth.
    const [before, after] = [points[max(0, i - 2)]!, points[min(points.length - 1, i + 1)]!];
    const ease = clamp(share);
    const dx = mix(b[0] - before[0], after[0] - a[0], ease);
    const dy = mix(b[1] - before[1], after[1] - a[1], ease);
    const size = Math.hypot(dx, dy) || 1;

    let half = mix(a[2], b[2], ease) / 2;
    const round = (distance: number, reach: number, depth: number) => {
      if (reach > 0 && distance < reach) half -= depth * (1 - sqrt(max(0, 1 - (1 - distance / reach) ** 2)));
    };
    round(stop, start, min(corner, half));
    round(tip - stop, end, min(max(corner, nose * 0.6), half));
    half = max(0, half);

    const [x, y] = [mix(a[0], b[0], share), mix(a[1], b[1], share)];
    const [nx, ny] = [(-dy / size + (dx / size) * lean) * half, (dx / size + (dy / size) * lean) * half];
    left!.push([x - nx, y - ny]);
    right!.push([x + nx, y + ny]);
  }

  // Curves through the middles of the sides: smooth, and cheap to print.
  const ring = [...left!, ...right!.reverse()];
  const middle = (k: number) => {
    const [p, q] = [ring[k % ring.length]!, ring[(k + 1) % ring.length]!];
    return `${tidy((p[0] + q[0]) / 2)} ${tidy((p[1] + q[1]) / 2)}`;
  };
  return `M${middle(0)}${ring.map((_, k) => `Q${ring[(k + 1) % ring.length]!.map(tidy).join(" ")} ${middle(k + 1)}`).join("")}Z`;
}

/** The finished mark on one line. For drawing one where there's no text to measure. */
export function markPath(name: MarkName, line: Partial<TextLine> & Pick<TextLine, "width" | "em">, seed = 1): string {
  return trace(name, { x: 0, y: 0, room: [line.em, line.em], first: true, last: true, rtl: false, ...line }, seed)
    .map((stroke) => outline(stroke, 1, line.em))
    .join("");
}

/* --------------------------------------------------------------- measure */

let context: CanvasRenderingContext2D | null | undefined;

/** How much of a line's height is above the baseline. It differs from font to font. */
function ascentShare({ fontStyle, fontWeight, fontSize, fontFamily }: CSSStyleDeclaration) {
  try {
    context ??= document.createElement("canvas").getContext("2d");
    if (!context) return 0.79;
    context.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = context.measureText("x");
    return up / (up + down) || 0.79;
  } catch {
    return 0.79; // no canvas, as in tests
  }
}

/** Where the character right before or after the marked text is. Nowhere, if that's a space. */
function neighbour(root: HTMLElement, side: "before" | "after") {
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  texts.currentNode = side === "before" ? root : root.lastChild!;
  let text: Text | null;
  do text = (side === "before" ? texts.previousNode() : texts.nextNode()) as Text | null;
  while (text && !text.length);
  if (!text) return null;
  const at = side === "before" ? text.length - 1 : 0;
  if (!text.data[at]!.trim()) return null;
  const range = document.createRange();
  range.setStart(text, at);
  range.setEnd(text, at + 1);
  return range.getBoundingClientRect();
}

/** The lines `root`'s text takes up. It's between two drawings, and measured from their corner. */
export function measureLines(root: HTMLElement): TextLine[] {
  const [drawing, over] = [root.firstElementChild!, root.lastElementChild!];
  const range = document.createRange();
  range.setStartAfter(drawing);
  range.setEndBefore(over);
  if (!range.getClientRects) return [];

  const origin = drawing.getBoundingClientRect();
  const scale = origin.width || 1; // the drawing is 1px wide, so this is how far an ancestor scales it

  // A line can come in pieces: links, bold words, text in two directions.
  const rows: { left: number; right: number; top: number; bottom: number }[] = [];
  for (const { left, right, top, bottom, width } of Array.from(range.getClientRects())) {
    if (width <= scale * 1.01) continue; // nothing there, or the drawing of a mark inside this one
    const row = rows.find((r) => min(r.bottom, bottom) - max(r.top, top) > 0.5 * min(r.bottom - r.top, bottom - top));
    if (row) Object.assign(row, { left: min(row.left, left), right: max(row.right, right), top: min(row.top, top), bottom: max(row.bottom, bottom) });
    else rows.push({ left, right, top, bottom });
  }

  const style = getComputedStyle(root);
  const share = ascentShare(style);
  const rtl = style.direction === "rtl";
  const em = Number.parseFloat(style.fontSize) || 16;
  const close = [neighbour(root, "before"), neighbour(root, "after")].filter((box) => box !== null);
  return rows.map(({ left, right, top, bottom }, i) => {
    const beside = close.filter((box) => box.top < bottom && box.bottom > top);
    const free = (space: number) => tidy(clamp(space / scale, 0, em));
    const onLeft = min(em, ...beside.filter((box) => box.left < left).map((box) => free(left - box.right)));
    const onRight = min(em, ...beside.filter((box) => box.right > right).map((box) => free(box.left - right)));
    return {
      x: tidy((left - origin.left) / scale),
      y: tidy((mix(top, bottom, share) - origin.top) / scale),
      width: tidy((right - left) / scale),
      em,
      room: rtl ? [onRight, onLeft] : [onLeft, onRight],
      first: i === 0,
      last: i === rows.length - 1,
      rtl,
    };
  });
}

/* --------------------------------------------------------------- letters */

interface Letter {
  text: Text;
  at: number;
  /** How much of its line's width comes before it, from 0 to 1. */
  share: number;
}

/** The letters of each line, in reading order. */
function lettersOf(root: HTMLElement, lines: TextLine[]): Letter[][] {
  const origin = root.firstElementChild!.getBoundingClientRect();
  const scale = origin.width || 1;
  const rows: Letter[][] = lines.map(() => []);
  const [texts, range] = [document.createTreeWalker(root, NodeFilter.SHOW_TEXT), document.createRange()];
  for (let text = texts.nextNode() as Text | null; text; text = texts.nextNode() as Text | null) {
    for (let at = 0; at < text.length; at++) {
      range.setStart(text, at);
      range.setEnd(text, at + 1);
      const box = range.getBoundingClientRect();
      const [top, bottom] = [(box.top - origin.top) / scale, (box.bottom - origin.top) / scale];
      const i = lines.findIndex(({ y }) => top < y && y < bottom);
      if (i < 0) continue;
      const across = ((box.left + box.right) / 2 - origin.left) / scale;
      const share = (across - lines[i]!.x) / lines[i]!.width;
      rows[i]!.push({ text, at, share: lines[i]!.rtl ? 1 - share : share });
    }
  }
  return rows;
}

/** Letters painted by `::highlight(text-marker-waiting)`, for every marker on the page. */
function waitingLetters(): Highlight | null {
  if (typeof Highlight === "undefined" || typeof CSS === "undefined" || !CSS.highlights) return null;
  const name = "text-marker-waiting";
  if (!CSS.highlights.has(name)) CSS.highlights.set(name, new Highlight());
  return CSS.highlights.get(name)!;
}

/* ------------------------------------------------------------------- pen */

const still = (value: number): SpringState => ({ value, velocity: 0 });

/** How much of a line has to be done before the pen moves on to the next. */
const NEXT_LINE = 0.75;

/** Draws marks around the text in `root`, frame by frame. Every change can be interrupted by the next. */
export function createPen(root: HTMLElement) {
  /** One drawing is under the text, the other over it. */
  const [under, over] = [root.firstElementChild!.querySelector("path")!, root.lastElementChild!.querySelector("path")!];
  let name: MarkName = "highlight";
  let lines: TextLine[] = [];
  let placed = "";
  /** The finished marks, one per line, and what they're changing from while they change. */
  let goal: Trace[][] = [];
  let from: Trace[][] | null = null;
  let change = still(1);
  let changeSpring: Spring | null = null;
  /** How far the pen has to go on each line, in ems. */
  let ways: number[] = [];
  /** How much of that it has done, from 0 to 1. */
  let ink: SpringState[] = [];
  let inkSpring: Spring | null = null;
  let drawn = false;
  /** A highlight's text changes color. Letters wait with that until the ink gets to them, or leaves them. */
  const queue = waitingLetters();
  let letters: Letter[][] = [];
  let waiting: (Range | null)[] = [];
  let frame = 0;
  let last = 0;

  const shape = () => (from ? goal.map((to, i) => blend(from![i]!, to, change.value)) : goal);

  /** One line at a time, in reading order. Taking the mark back goes the other way. */
  const aim = (i: number) => {
    if (drawn) return i === 0 || ink[i - 1]!.value > NEXT_LINE ? 1 : 0;
    return i === ink.length - 1 || ink[i + 1]!.value < 1 - NEXT_LINE ? 0 : 1;
  };
  const resting = () => !from && ink.every(({ value, velocity }) => velocity === 0 && value === (drawn ? 1 : 0));

  function paint() {
    const d = shape().map((strokes, i) => {
      const progress = ink[i]!.value;
      return strokes.map((stroke, k) => {
        // The next stroke starts before the last is done.
        const own = progress * (1 + 0.4 * (strokes.length - 1)) - 0.4 * k;
        return outline(stroke, min(own, max(1, progress)), lines[i]!.em);
      });
    });
    const [path, other] = isOver(name) ? [over, under] : [under, over];
    path.setAttribute("d", d.flat().join(""));
    other.removeAttribute("d");

    letters.forEach((row, i) => {
      const reached = row.filter(({ share }) => share < ink[i]!.value).length;
      const [a, b] = drawn ? [row[reached], row.at(-1)] : [row[0], row[reached - 1]];
      const old = waiting[i];
      if (old && a && b && old.startContainer === a.text && old.startOffset === a.at && old.endContainer === b.text && old.endOffset === b.at + 1) return;
      if (old) queue!.delete(old);
      waiting[i] = null;
      if (!a || !b) return;
      const range = document.createRange();
      range.setStart(a.text, a.at);
      range.setEnd(b.text, b.at + 1);
      queue!.add((waiting[i] = range));
    });
  }

  function noLetters() {
    for (const range of waiting) if (range) queue!.delete(range);
    [letters, waiting] = [[], []];
  }

  function tick(now: number) {
    if (now < last) {
      frame = requestAnimationFrame(tick); // still waiting to begin
      return;
    }
    const dt = min((now - last) / 1000, 0.064);
    last = now;
    if (from && changeSpring) {
      stepSpring(change, 1, changeSpring, dt);
      if (springSettled(change, 1, 1)) [from, change] = [null, still(1)];
    }
    ink.forEach((state, i) => {
      const target = aim(i);
      if (!inkSpring || (state.value === target && state.velocity === 0)) return;
      // A long way takes longer, though not as much longer as it is.
      const pace = clamp(0.8 * ways[i]! ** -0.75, 0.05, 1) * (drawn ? 1 : 2);
      stepSpring(state, target, { ...inkSpring, stiffness: inkSpring.stiffness * pace }, dt);
      if (springSettled(state, target, 1) || (target === 0 && state.value < 0)) Object.assign(state, still(target));
    });
    paint();
    frame = resting() ? 0 : requestAnimationFrame(tick);
    if (!frame) noLetters();
  }

  function run(delay = 0) {
    paint();
    if (frame || resting()) return;
    last = performance.now() + delay;
    frame = requestAnimationFrame(tick);
  }

  return {
    /** Lay a mark out. With a spring it changes from the one that's there; without, it's just there. */
    place(next: MarkName, nextLines: TextLine[], seed: number, spring: Spring | null) {
      const key = JSON.stringify([next, seed, nextLines]);
      if (key === placed) return;
      placed = key;
      const current = shape();
      goal = nextLines.map((line, i) => trace(next, line, seed + i, current[i]?.[0]?.points.length));
      ways = goal.map((strokes, i) => strokes.reduce((sum, { points }) => sum + distances(points).at(-1)!, 0) / nextLines[i]!.em);
      const changes = spring && next !== name && ink.some(({ value }) => value > 0);
      from = changes ? goal.map((to, i) => current[i] ?? to) : null;
      change = still(changes ? 0 : 1);
      changeSpring = spring;
      // Lines come and go as text wraps. New ones join a finished mark, or wait their turn in one that isn't.
      const finished = drawn && (!inkSpring || (ink.length > 0 && ink.every(({ value }) => value === 1)));
      ink = nextLines.map((_, i) => ink[i] ?? still(finished ? 1 : 0));
      [name, lines] = [next, nextLines];
      if (letters.length) {
        noLetters();
        letters = lettersOf(root, lines);
      }
      run();
    },

    /** Draw the mark, after `delay` milliseconds, or take it back the way it came. Without a spring, at once. */
    draw(next: boolean, spring: Spring | null, delay = 0) {
      [drawn, inkSpring] = [next, spring];
      if (!spring) ink = ink.map(() => still(next ? 1 : 0));
      noLetters();
      if (spring && queue && name === "highlight") {
        // The change has only just begun, so this is still the color from before.
        root.style.setProperty("--text-marker-was", getComputedStyle(root).color);
        letters = lettersOf(root, lines);
      }
      run(next ? delay : 0);
    },

    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      noLetters();
    },
  };
}
