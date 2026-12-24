"use client";

import * as React from "react";
import { AsciiFigure, type AsciiFigureProps, clamp, type Figure, type Grid, smooth, type Vec } from "@/registry/lib/ascii-figure";
import { type Plate, plate } from "@/registry/lib/ascii-mesh";
import { BODY, circuit, createShape, EYE, type Flight, fly, HAIR, HORN, launch, LENGTH, MOUTH, pose, SKIN } from "@/registry/lib/loong";
import type { ShaderColor } from "@/registry/lib/shader";

export interface AsciiLoongProps extends AsciiFigureProps {
  /** Color of the belly plates. Leave out any of these colors to let the body show through. */
  belly?: ShaderColor;
  /** Color of the lines between the scales. */
  scales?: ShaderColor;
  /** Color of the mane, crest and tail. */
  mane?: ShaderColor;
  /** Color of the antlers, claws and fangs. */
  horns?: ShaderColor;
  /** Color of the pearl, the eyes and the heart of the fire. */
  pearl?: ShaderColor;
  /** Color of the flames and the mouth. */
  fire?: ShaderColor;
  /** Color of the clouds. Leave it out for faint letters on the paper. */
  cloud?: ShaderColor;
  /** How restless it is, 0 to 1: its speed, its waves and its stride. */
  activity?: number;
  /** How many clouds it flies through, 0 to 1. */
  clouds?: number;
  /** Breathe fire while pressed, and now and then on its own. */
  breath?: boolean;
}

const NOTES = [
  "It carries the rain in its sleeves.", "Follow the pearl, not the thunder.", "Nine sons and none alike.",
  "The river stood up and flew.", "Antlers of a deer, claws of an eagle.", "It sleeps at the bottom of the autumn sea.",
  "Paint the eyes last, or it will leave.", "Every cloud is a door.", "The carp that jumped the gate.",
  "Drums for the new year.", "One breath makes the weather.", "It is longer than the story.",
  "The mountain moved over to let it pass.", "Ask politely for rain.", "Eighty-one scales on its back.",
].join("  ");

/** Colors, as `sample.part` counts them. The body is 0. */
const BELLY = 1, SCALE = 2, MANE = 3, HORNS = 4, PEARL = 5, FIRE = 6, CLOUD = 7;

const TAU = Math.PI * 2;
const hash = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
/** Smooth noise, 0 to 1. */
const noise = (x: number, y: number) => {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u, low = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
  return top * (1 - v) + low * v;
};

/** Puffs that make one bank of cloud: across, up and radius. */
const PUFFS = [[-1.5, -0.05, 0.36], [-1.0, 0.12, 0.52], [-0.35, 0.3, 0.68], [0.35, 0.14, 0.6], [0.95, 0.06, 0.48], [1.5, -0.08, 0.32]] as const;
/** Banks of cloud: where, how large, how fast they drift, and whether the loong flies behind them. */
const BANKS = [
  [-3.9, -1.75, 0.95, 0.05, 1], [3.1, 1.75, 0.8, 0.035, 0], [1.6, -2.3, 1.15, 0.06, 1], [-2.6, 2.0, 0.7, 0.03, 0], [5.6, -0.7, 0.9, 0.05, 1], [-0.6, 0.55, 0.75, 0.04, 0],
] as const;

/** A bank of cloud as characters: the ink of each cell, and how much of it covers the loong when it is drawn in ink alone. */
function bank(i: number, size: number, y: number, { top, width, height }: Grid, solid: boolean) {
  const half = Math.ceil((size * 2.1) / width), across = half * 2 + 1;
  const first = Math.ceil((top - y - size * 1.05) / height), high = Math.floor((top - y + size * 1.05) / height) - first + 1;
  const ink = new Float32Array(across * high), thick = new Float32Array(across * high);
  for (let r = 0; r < high; r++) for (let c = 0; c < across; c++) {
    const px = (c - half) * width, py = top - (r + first) * height - y;
    let inside = 0, rim = 0;
    for (const [dx, dy, radius] of PUFFS) {
      const d = 1 - Math.hypot(px - dx * size, (py - dy * size) * 1.15) / (radius * size);
      if (d > inside) { inside = d; rim = d * radius * size; }
    }
    // Flat and ragged below, and outlined above.
    const fade = smooth(-0.42, 0.05, py / size);
    if (!inside || noise(px * 2.6 + i * 9 + 40, i) > fade * 1.5 - 0.1) continue;
    ink[r * across + c] = rim < 0.085 ? 0.46 : 0.2 + (solid ? 0.1 * (1 - fade) : 0);
    thick[r * across + c] = 0.62 + fade * 0.4;
  }
  return { ink, thick, across, top: first, high };
}

function createLoong(state: { flight?: Flight }, filled: boolean, colored: boolean, solid: boolean, activity: number, clouds: number, breath: boolean): Figure {
  const shape = createShape();
  let way: ReturnType<typeof circuit> | undefined, fits = "", banks: ReturnType<typeof bank>[] = [], drawn = "";
  // Kept from one picture to the next, so there is little to clean up.
  let sheet: Plate | undefined, haze = new Uint8Array(), glow = new Float32Array(), height = new Float32Array();
  return {
    unit: 100, fit: 0.155, reach: 4.4, originY: 300, bounds: [99, 99, -99], front: 0, pitch: 0, light: [-0.55, 0.8], idle: [0, 0], roams: true, fps: 15,
    trace({ grid, room, light, time, pointer, pressing }) {
      const key = room.map((side) => side.toFixed(2)).join();
      if (!way || key !== fits) { way = circuit(room); fits = key; }
      // The still picture, on the server and with motion off, never touches the flight.
      const start = way.lap * 0.085;
      let flight: Flight;
      if (!time) flight = launch(way, start);
      else {
        flight = state.flight ??= launch(way, start);
        fly(flight, way, time, pointer, pressing, 0.5 + 1.1 * activity, breath);
      }
      pose(shape, flight, activity);
      const { points, normals, kind, first, second, corners } = shape;
      const { cols, rows } = grid, cells = cols * rows;
      const { depth, face, u, v } = (sheet = plate(grid, points, corners, shape.count, shape.thin, sheet));

      // What floats in front of or behind the loong: 0 nothing, 1 letters on paper, 2 the pearl, 3 to 5 fire from its heart out.
      if (haze.length !== cells) [haze, glow, height] = [new Uint8Array(cells), new Float32Array(cells), new Float32Array(cells)];
      haze.fill(0);
      height.fill(-90);
      const cover = (x: number, y: number, reachX: number, reachY: number, each: (cell: number, x: number, y: number, col: number, row: number) => void) => {
        const c0 = Math.max(0, Math.ceil((x - reachX - grid.left) / grid.width)), c1 = Math.min(cols - 1, Math.floor((x + reachX - grid.left) / grid.width));
        const r0 = Math.max(0, Math.ceil((grid.top - y - reachY) / grid.height)), r1 = Math.min(rows - 1, Math.floor((grid.top - y + reachY) / grid.height));
        for (let row = r0; row <= r1; row++) for (let col = c0; col <= c1; col++) each(row * cols + col, grid.left + col * grid.width, grid.top - row * grid.height, col, row);
      };

      const size = `${cols} ${rows} ${grid.width}`;
      if (size !== drawn) {
        drawn = size;
        banks = BANKS.slice(0, Math.round(clouds * BANKS.length)).map(([, by, large], i) => bank(i, large, by * Math.min(1.6, room[1] / 3), grid, solid));
      }
      const span = room[0] * 2 + 4;
      banks.forEach(({ ink, thick, across, top, high }, i) => {
        const [bx, , , drift, near] = BANKS[i]!;
        const x = ((((bx * Math.min(1, room[0] / 5) + time * drift + span / 2) % span) + span) % span) - span / 2;
        // A cloud drifts a whole character at a time, so its shape holds still in between.
        const left = Math.round((x - grid.left) / grid.width) - (across - 1) / 2;
        for (let r = Math.max(0, -top); r < high && r + top < rows; r++) for (let c = Math.max(0, -left); c < across && c + left < cols; c++) {
          const dark = ink[r * across + c]!, cell = (r + top) * cols + c + left;
          if (!dark) continue;
          if (near && (solid || hash(c + left + 17, r + top) < thick[r * across + c]!)) { haze[cell] = 1; height[cell] = 9; glow[cell] = dark; }
          else if (haze[cell] !== 1 || height[cell] !== 9) { haze[cell] = 1; height[cell] = -50; glow[cell] = dark; }
        }
      });

      // The pearl burns with a slow flame that leans away from the way it moves.
      const [ox, oy, oz] = flight.pearl, R = 0.21;
      cover(ox, oy + 0.2, 0.7, 0.85, (cell, px, py) => {
        const x = px - ox, y = py - oy, d = Math.hypot(x, y);
        // It shines through the clouds, so there is always something to follow.
        if (oz < height[cell]! && haze[cell] !== 1) return;
        if (d < R) { haze[cell] = 2; height[cell] = oz + 0.2; glow[cell] = 0.5 + 0.55 * smooth(0.26, 0, Math.hypot(x + 0.07, y - 0.08)); return; }
        const a = Math.atan2(y, x), tongue = noise(a * 3.1 + 20, time * 2.4 - d * 3.4) * (0.5 + 0.5 * Math.sin(a));
        const reach = R + 0.05 + 0.75 * Math.max(0, tongue - 0.1);
        if (d < reach) { haze[cell] = d < R + (reach - R) * 0.45 ? 4 : 5; height[cell] = oz; glow[cell] = 0.95 - 0.4 * (d / reach); }
      });

      // Fire: a widening stream that breaks up as it goes.
      if (flight.heat > 0.03) {
        const { mouth, blow, size } = shape, flat = Math.hypot(blow[0], blow[1]) || 1, long = 3.4 * flight.heat * size, dx = blow[0] / flat, dy = blow[1] / flat;
        cover(mouth[0] + dx * long / 2, mouth[1] + dy * long / 2, Math.abs(dx) * long / 2 + 0.8, Math.abs(dy) * long / 2 + 0.8, (cell, px, py) => {
          const x = px - mouth[0], y = py - mouth[1], q = (x * dx + y * dy) / long;
          if (q < 0 || q > 1) return;
          const w = (y * dx - x * dy) + Math.sin(q * 7 - time * 9) * 0.07 * q, wide = (0.1 + 0.62 * q ** 0.8) * size;
          const edge = 1 - Math.abs(w) / wide, curl = noise(q * 7 - time * 7, w * 4.5 + 30) * 0.65 + noise(q * 15 - time * 11, w * 9) * 0.35;
          const heat = edge * 0.9 + 0.42 - q * 0.75 + (curl - 0.5) * 1.15;
          if (edge <= 0 || heat < 0.22) return;
          haze[cell] = heat > 0.8 ? 3 : heat > 0.5 ? 4 : 5; height[cell] = mouth[2] + 0.3; glow[cell] = 0.55 + heat * 0.5;
        });
      }

      const at = (cell: number, col: number) => (col < 0 || col >= cols || cell < 0 || cell >= cells ? -99 : depth[cell]!);
      const L: Vec = light;
      // Where to look for a shadow: columns over, cells up and how high the light is there.
      const steps = [1, 2, 3, 4, 5].flatMap((i) => {
        const far = 0.16 * i ** 1.35;
        return [Math.round((L[0] * far) / grid.width), -Math.round((L[1] * far) / grid.height) * cols, L[2] * far];
      });

      return (X, Y, sample, cell) => {
        const z = depth[cell]!, float = haze[cell]!;
        if (float && height[cell]! > z) {
          sample.light = glow[cell]!;
          if (float === 1 && solid) { sample.part = CLOUD; sample.light = 1 - sample.light; }
          else if (float === 1) sample.ground = true;
          else sample.part = float === 5 ? FIRE : float === 4 && colored ? FIRE : PEARL;
          if (float === 4) sample.light = Math.min(1, sample.light + 0.25);
          return true;
        }
        if (z < -90) return false;
        const t = face[cell]!, a = corners[t]!, b = corners[t + 1]!, c = corners[t + 2]!, p = u[cell]!, q = v[cell]!, r = 1 - p - q;
        const nx = normals[a * 3]! * p + normals[b * 3]! * q + normals[c * 3]! * r, ny = normals[a * 3 + 1]! * p + normals[b * 3 + 1]! * q + normals[c * 3 + 1]! * r, nz = normals[a * 3 + 2]! * p + normals[b * 3 + 2]! * q + normals[c * 3 + 2]! * r;
        const norm = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1), facing = Math.max(0, nz * norm);
        const s = first[a]! * p + first[b]! * q + first[c]! * r, w = second[a]! * p + second[b]! * q + second[c]! * r, k = kind[a]!;
        let diffuse = Math.max(0, (nx * L[0] + ny * L[1] + nz * L[2]) * norm);

        // Shadows from whatever passes overhead, found by walking toward the light across the picture.
        const col = cell % cols;
        for (let i = 0; i < 5 && diffuse > 0.05; i++) {
          const over = steps[i * 3]!, gap = at(cell + steps[i * 3 + 1]! + over, col + over) - z - steps[i * 3 + 2]!;
          if (gap > 0.05 && gap < 1.6) { diffuse *= 0.35; break; }
        }
        // A dark edge where it crosses over itself keeps the coils apart.
        const edge = z + 0.22;
        const behind = at(cell + 1, col + 1) > edge || at(cell - 1, col - 1) > edge || at(cell + cols, col) > edge || at(cell - cols, col) > edge ? 1
          : at(cell + 2, col + 2) > edge || at(cell - 2, col - 2) > edge ? 0.6 : 0;

        let shade = 0.3 + 0.78 * diffuse, part = 0;
        if (k === BODY) {
          const around = w > Math.PI ? w - TAU : w;
          if (Math.cos(around) < -0.5) {
            part = BELLY;
            const band = (s / 0.2) % 1;
            shade = 0.56 + 0.55 * diffuse;
            if (band < 0.24) { shade *= 0.55; if (colored) part = SCALE; }
          } else {
            // Rows of scales, each one's round edge lying over the next.
            const row = s / 0.2, line = Math.floor(row), v1 = row - line;
            const count = 10, across = (around / TAU) * count + (line % 2) / 2, u1 = across - Math.floor(across) - 0.5;
            const rim = Math.hypot(u1 * 1.75, v1 * 0.95);
            if (rim > 0.8) { part = SCALE; shade *= 0.62; }
            else shade *= 1.1 - 0.28 * rim;
          }
          shade *= 1 - 0.5 * smooth(LENGTH * 0.8, LENGTH, s) * 0.3;
        } else if (k === HAIR) {
          part = MANE;
          // Each lock is darker along its edges, so the mane reads as strands.
          shade = (0.4 + 0.72 * diffuse) * (0.72 + 0.38 * s) * (1 - 0.6 * smooth(0.45, 0.95, w));
        } else if (k === SKIN) shade = (0.3 + 0.86 * diffuse) * (0.25 + 0.75 * s);
        else if (k === HORN) { part = HORNS; shade = (0.42 + 0.7 * diffuse) * (0.55 + 0.45 * s); }
        else if (k === MOUTH) { part = FIRE; shade = 0.25 + 0.35 * diffuse + flight.heat * 0.4; }
        else if (k === EYE) {
          part = PEARL;
          const [x, y, z] = shape.gaze[second[a]! > 0 ? 0 : 1];
          shade = (nx * x + ny * y + nz * z) * norm > 0.9 ? 0 : 0.98;
        }

        // The pearl and the fire light up what's near them.
        const warm = Math.sqrt((X - ox) ** 2 + (Y - oy) ** 2 + (z - oz) ** 2);
        shade += 0.4 * smooth(1.9, 0.3, warm) * (0.4 + 0.6 * facing) * (k === EYE ? 0 : 1);
        shade *= (0.72 + 0.28 * smooth(0, 0.45, facing)) * (1 - 0.62 * behind);
        // Far coils lose contrast in the haze.
        const far = smooth(0.1, -1.3, z) * 0.34;
        shade = shade * (1 - far) + (filled ? 0.62 : 0.68) * far;
        // In ink alone it leaves the faintest letters to the clouds.
        sample.light = clamp(filled ? shade : Math.min(0.62, shade * 0.8), 0, 1);
        sample.part = part;
        return true;
      };
    },
  };
}

/*
 * A loong written in your own words. It flies a wide figure of eight around the
 * page after its burning pearl, every part of its body following the exact way
 * its head took. With `interactive` the pearl is your pointer: it races there
 * and coils around it, and breathes fire while you press.
 *   <AsciiLoong interactive color="#1d0a10" background="#0f1b2d" body="#fbf3e2" mane="#d92b2b" horns="#e9b949" pearl="#ffd34d" fire="#ff6a2b" className="h-dvh" />
 */
export function AsciiLoong({
  belly, scales, mane, horns, pearl, fire, cloud, activity = 0.5, clouds = 0.7, breath = true, rows = 104, ...props
}: AsciiLoongProps) {
  const life = clamp(activity, 0, 1), sky = clamp(clouds, 0, 1);
  // It keeps flying from where it is when a setting changes.
  const [state] = React.useState<{ flight?: Flight }>(() => ({}));
  const filled = props.body !== undefined, colored = scales !== undefined, solid = cloud !== undefined;
  const figure = React.useMemo(() => createLoong(state, filled, colored, solid, life, sky, breath), [state, filled, colored, solid, life, sky, breath]);
  return <AsciiFigure {...props} rows={rows} name="ascii-loong" notes={NOTES} angle={0} figure={figure} parts={[belly, scales, mane, horns, pearl, fire, cloud]} />;
}
