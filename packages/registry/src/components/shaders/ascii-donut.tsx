"use client";

import * as React from "react";
import { AsciiFigure, type AsciiFigureProps, clamp, type Figure, smooth } from "@/registry/lib/ascii-figure";
import { seededRandom, type ShaderColor } from "@/registry/lib/shader";

export interface AsciiDonutProps extends AsciiFigureProps {
  /** Color of the icing, under its words. Leave it out to let the dough show through. */
  icing?: ShaderColor;
  /** How many sprinkles, from 0 (none) to 1. */
  sprinkles?: number;
  /** Colors the sprinkles take turns with. Without them they are only shaded. */
  sprinkleColors?: readonly ShaderColor[];
  /** Take a bite out of it. */
  bite?: boolean;
  /** Where the turn starts, in degrees. 0 looks through the hole and 180 shows the plain back. */
  angle?: number;
  /** How fast it rolls over, 0 to 1. At 0 it spins in place with the icing toward you. */
  tumble?: number;
}

const NOTES = [
  "A baker's dozen is thirteen.", "Glaze while they are still warm.", "The hole is the best part.",
  "Fry at 180 degrees, a minute a side.", "Save one for the night shift.", "Dunk, count to two, lift.",
  "Topologically, this is a mug.", "Proof the dough until it sighs.", "Nobody ever regrets the second one.",
  "Ask for the box with the window.", "Sprinkles are a food group.", "Round food for a square meal.",
  "Leave the last one for Noor.", "Powdered sugar tells on everyone.", "Open at five, sold out by nine.",
  "Cut the ring, keep the middle.", "Everything comes back around.", "Coffee first, then the news.",
].join("  ");

/*
 * A torus around the z axis, iced on the side that faces the viewer. A point on
 * it has two angles: `around` the ring, and `over` the tube, which is 0 on top
 * of the icing, positive toward the rim and negative toward the hole.
 */
const RING = 0.635, TUBE = 0.345;
const EDGE = RING + TUBE + 0.06;
const ICING = 0.036;
const DOUGH = 0, ICED = 1, SPRINKLE = 2;

/** The icing and sprinkles, unrolled into a map over both angles. */
const ACROSS = 720, DOWN = 256;
interface Topping {
  /** How far the surface rises above the dough. */
  height: Float32Array;
  /** Soft shade where the icing and the sprinkles touch what is under them, 0 to 1. */
  shade: Float32Array;
  part: Uint8Array;
}

const wrap = (value: number, size: number) => ((value % size) + size) % size;

function decorate(seed: number, amount: number, colors: number): Topping {
  const random = seededRandom(seed * 6271);
  const height = new Float32Array(ACROSS * DOWN), shade = new Float32Array(ACROSS * DOWN).fill(1), part = new Uint8Array(ACROSS * DOWN);
  /** A closed, wavy line around the ring: where the icing stopped running. */
  const drip = (waves: ReadonlyArray<readonly [number, number]>) => {
    const phases = waves.map(() => random() * Math.PI * 2);
    return (around: number) => waves.reduce((sum, [count, size], i) => sum + Math.sin(around * count + phases[i]!) * size, 0);
  };
  const outside = drip([[4, 0.1], [7, 0.17], [11, 0.1]]), inside = drip([[3, 0.09], [5, 0.12]]);
  const rim = (around: number) => 1.42 + outside(around), hole = (around: number) => 1.36 + inside(around);

  for (let i = 0; i < ACROSS; i++) {
    const around = (i / ACROSS) * Math.PI * 2;
    const far = rim(around), near = hole(around);
    for (let j = 0; j < DOWN; j++) {
      const over = (j / DOWN) * Math.PI * 2 - Math.PI;
      const gap = Math.min(far - over, over + near) * TUBE;
      const at = j * ACROSS + i;
      if (gap > 0) {
        const slope = 1 - Math.min(1, gap / 0.06);
        height[at] = ICING * Math.sqrt(1 - slope * slope);
        part[at] = ICED;
      } else shade[at] = 1 - 0.42 * Math.exp(gap / 0.03);
    }
  }

  // Scatter the sprinkles, leaving a little room around each.
  const placed: Array<readonly [number, number, number]> = [];
  const LONG = 0.062, WIDE = 0.029;
  for (let tries = 0, goal = Math.round(amount * 105); placed.length < goal && tries < 2400; tries++) {
    const around = random() * Math.PI * 2, over = random() * 2.5 - 1.25, turn = random() * Math.PI, chance = random();
    const reach = RING + TUBE * Math.sin(over);
    if (chance > reach / (RING + TUBE) || over > rim(around) - 0.3 || over < 0.3 - hole(around)) continue;
    const spot = [reach * Math.cos(around), reach * Math.sin(around), TUBE * Math.cos(over)] as const;
    if (placed.some((other) => Math.hypot(spot[0] - other[0], spot[1] - other[1], spot[2] - other[2]) < 0.165)) continue;
    const kind = SPRINKLE + (placed.push(spot) - 1) % colors;
    const c = Math.cos(turn), s = Math.sin(turn);
    const columns = Math.ceil(((LONG + WIDE * 2) / reach / (Math.PI * 2)) * ACROSS), lines = Math.ceil(((LONG + WIDE * 2) / TUBE / (Math.PI * 2)) * DOWN);
    const column = (around / (Math.PI * 2)) * ACROSS, line = ((over + Math.PI) / (Math.PI * 2)) * DOWN;
    for (let dj = -lines; dj <= lines; dj++) for (let di = -columns; di <= columns; di++) {
      const i = Math.round(column) + di, j = Math.round(line) + dj;
      if (j < 0 || j >= DOWN) continue;
      const x = ((i - column) / ACROSS) * Math.PI * 2 * reach, y = ((j - line) / DOWN) * Math.PI * 2 * TUBE;
      const along = x * c + y * s;
      const off = Math.hypot(along - clamp(along, -LONG, LONG), y * c - x * s);
      const at = j * ACROSS + wrap(i, ACROSS);
      if (off < WIDE) {
        height[at] = ICING + Math.sqrt(WIDE * WIDE - off * off);
        shade[at] = 1;
        part[at] = kind;
      } else if (part[at] === ICED) shade[at] = Math.min(shade[at]!, 1 - 0.4 * Math.exp((WIDE - off) / 0.014));
    }
  }
  return { height, shade, part };
}

/** Runs many times per character, where Math.hypot is too slow. */
const span = (a: number, b: number) => Math.sqrt(a * a + b * b);

/** Where the bite is, how wide, and how far each tooth went in. */
const BITE = { x: -0.86, y: -0.6, size: 0.47, tooth: 0.07 };

interface Recipe {
  /** The icing, and the sprinkles, have a color of their own. */
  colored: boolean;
  painted: boolean;
  bite: boolean;
  tumble: number;
}

function createDonut({ height, shade, part }: Topping, { colored, painted, bite, tumble }: Recipe): Figure {
  // Without a color of its own, the icing is told apart by a darker shade.
  const glaze = colored ? 0.82 : 0.5;
  // Sprinkles without colors are dark on colored icing, and light on the darker shade.
  const sugar = colored && !painted ? 0.1 : 1.3;
  const cell = (around: number, over: number) =>
    Math.min(DOWN - 1, Math.floor((over / (Math.PI * 2) + 0.5) * DOWN)) * ACROSS + Math.floor(wrap(around / (Math.PI * 2), 1) * ACROSS) % ACROSS;
  const rise = (i: number, j: number) => height[wrap(j, DOWN) * ACROSS + wrap(i, ACROSS)]!;
  /** How far a point is inside the bite, counting the marks its teeth left. */
  const bitten = (x: number, y: number) => {
    const dx = x - BITE.x, dy = y - BITE.y;
    const away = span(dx, dy);
    return away > BITE.size + 0.2 ? BITE.size - away : BITE.size + BITE.tooth * Math.abs(Math.sin(Math.atan2(dy, dx) * 4.5)) - away;
  };
  return {
    unit: 248, fit: 0.43, reach: 1.16, originY: 290, bounds: [EDGE, EDGE, -EDGE], front: 0, pitch: -0.62, level: 0, light: [-0.55, 0.62],
    idle: [0.3 * tumble, 0.19 * tumble],
    trace({ right, up, toward, light, time }) {
      // Spinning in place only moves the icing, so turn the view and the light around the axis instead.
      const spin = time * 0.14, cs = Math.cos(spin), ss = Math.sin(spin);
      const turned = ([x, y, z]: readonly [number, number, number]) => [x * cs + y * ss, y * cs - x * ss, z] as const;
      const [rx, ry, rz] = turned(right), [ux, uy, uz] = turned(up), [dx, dy, dz] = turned(toward), [lx, ly, lz] = turned(light);
      const shine = 1 / Math.hypot(lx + dx, ly + dy, lz + dz);
      const hx = (lx + dx) * shine, hy = (ly + dy) * shine, hz = (lz + dz) * shine;

      return (X, Y, sample) => {
        const room = EDGE * EDGE - X * X - Y * Y;
        if (room <= 0) return false;
        const ox = rx * X + ux * Y, oy = ry * X + uy * Y, oz = rz * X + uz * Y;
        const last = -Math.sqrt(room);
        let depth = -last, x = 0, y = 0, z = 0, reach = 0, tube = 0, cut = false, hit = false;
        // Walk in from the viewer, each time as far as nothing can be in the way.
        for (let step = 0; step < 200 && depth > last; step++) {
          x = ox + dx * depth; y = oy + dy * depth; z = oz + dz * depth;
          reach = span(x, y);
          tube = span(reach - RING, z);
          let gap = tube - TUBE;
          if (gap < 0.09) gap -= height[cell(Math.atan2(y, x), Math.atan2(reach - RING, z))]!;
          cut = false;
          if (bite) {
            const inside = bitten(x, y);
            if (inside > gap) { gap = inside; cut = true; }
          }
          if (gap < 0.004) { hit = true; break; }
          depth -= Math.max(gap * 0.85, 0.004);
        }
        if (!hit) return false;

        const around = Math.atan2(y, x), over = Math.atan2(reach - RING, z);
        const cosA = x / reach, sinA = y / reach, sinO = (reach - RING) / tube, cosO = z / tube;
        const at = cell(around, over);
        // Pores in the dough, larger where it was bitten open.
        const pores = Math.sin(x * 41 + 3 * Math.sin(y * 23)) * Math.sin(y * 37 + 3 * Math.sin(z * 29)) * Math.sin(z * 43 + 3 * Math.sin(x * 19));
        let nx = cosA * sinO, ny = sinA * sinO, nz = cosO;
        let kind = DOUGH, tint = 1, contact = 1;
        if (cut) {
          const bx = BITE.x - x, by = BITE.y - y, length = Math.hypot(bx, by) || 1;
          nx = bx / length; ny = by / length; nz = 0;
          tint = 1.4 - 0.55 * smooth(0.12, 0.5, pores);
          // The crust is darker than the crumb.
          contact = 1 - 0.45 * smooth(TUBE - 0.045, TUBE - 0.01, tube);
        } else {
          kind = part[at]!;
          contact = shade[at]!;
          const i = at % ACROSS, j = Math.floor(at / ACROSS);
          const alongRing = (rise(i + 2, j) - rise(i - 2, j)) / ((4 / ACROSS) * Math.PI * 2 * reach);
          const alongTube = (rise(i, j + 1) - rise(i, j - 1)) / ((2 / DOWN) * Math.PI * 2 * TUBE);
          const a = clamp(alongRing, -1.4, 1.4), b = clamp(alongTube, -1.4, 1.4);
          nx += sinA * a - cosA * cosO * b; ny += -cosA * a - sinA * cosO * b; nz += sinO * b;
          const length = 1 / Math.hypot(nx, ny, nz);
          nx *= length; ny *= length; nz *= length;
          // Dough that floated above the oil stays pale, in a line around the middle.
          if (kind === DOUGH) tint = 0.84 + 0.24 * Math.exp(-(((over - 1.75) / 0.16) ** 2)) - 0.16 * smooth(0.2, 0.6, pores);
          else if (kind === ICED) tint = glaze;
          else tint = sugar;
        }

        let diffuse = Math.max(0, nx * lx + ny * ly + nz * lz);
        if (diffuse > 0) {
          // Look toward the light for the other side of the ring.
          let clear = 1;
          for (let away = 0.07, step = 0; step < 12 && away < 1.6; step++) {
            const sx = x + lx * away, sy = y + ly * away, sz = z + lz * away;
            let gap = span(span(sx, sy) - RING, sz) - TUBE;
            if (bite) gap = Math.max(gap, bitten(sx, sy));
            clear = Math.min(clear, 0.5 + (gap * 7) / away);
            if (clear <= 0) break;
            away += Math.max(0.05, gap);
          }
          diffuse *= clamp(clear, 0, 1);
        }
        const facing = clamp(nx * dx + ny * dy + nz * dz, 0, 1);
        // The inside of the hole sees less of the room.
        const open = 1 - 0.42 * smooth(0.1, 1, -sinO);
        const gloss = kind === DOUGH ? 0 : 0.55 * Math.max(0, nx * hx + ny * hy + nz * hz) ** 34 * (diffuse > 0 ? 1 : 0);
        // Light bounced off the counter keeps the far side from going solid.
        const bounce = 0.28 + 0.13 * Math.max(0, -(nx * lx + ny * ly + nz * lz)) + 0.06 * facing;
        sample.light = (bounce + 0.8 * diffuse) * tint * contact * open * (0.7 + 0.3 * smooth(0, 0.4, facing)) + gloss;
        sample.part = kind > ICED && !painted ? ICED : kind;
        return true;
      };
    },
  };
}

/*
 * A frosted donut written in your own words, tumbling slowly like the classic
 * terminal one. With `interactive` it stops to show its icing to the pointer.
 *   <AsciiDonut interactive align="right" body="#f2c48d" icing="#ff9ec4" className="h-dvh">
 *     <h1>Fresh at five</h1>
 *   </AsciiDonut>
 */
export function AsciiDonut({
  angle = -24, icing, sprinkles = 0.7, sprinkleColors, bite = false, tumble = 0.6, rows = 84, ...props
}: AsciiDonutProps) {
  const seed = props.seed ?? 1;
  const amount = clamp(sprinkles, 0, 1);
  const roll = clamp(tumble, 0, 1);
  const colors = sprinkleColors ?? [];
  const kinds = Math.max(1, colors.length);
  const colored = icing !== undefined, painted = colors.length > 0;
  const topping = React.useMemo(() => decorate(seed, amount, kinds), [seed, amount, kinds]);
  const figure = React.useMemo(() => createDonut(topping, { colored, painted, bite, tumble: roll }), [topping, colored, painted, bite, roll]);
  return <AsciiFigure {...props} rows={rows} name="ascii-donut" notes={NOTES} angle={angle} figure={figure} parts={[icing, ...colors]} />;
}
