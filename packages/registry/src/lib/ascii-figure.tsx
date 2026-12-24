"use client";

import * as React from "react";
import { type SceneryProps, useScenery } from "@/registry/lib/scenery";
import { type ShaderColor, shaderColor } from "@/registry/lib/shader";

/*
 * A 3D figure set in type. The words sit on a fixed character grid. Every
 * frame the figure is traced once per cell, and the shade there picks how the
 * character is set: faint, regular, bold or knocked out of solid ink.
 */

export interface AsciiFigureProps extends SceneryProps {
  /** The words the figure is made of. They repeat to fill it. */
  text?: string;
  /** Ink: theme color role or CSS color. */
  color?: ShaderColor;
  /** Paper behind the ink: theme color role or CSS color. */
  background?: ShaderColor;
  /** Color of the figure itself, under its words. Leave it out to let the paper show through. */
  body?: ShaderColor;
  /** Ink the lit side instead of the shadows, for light ink on a dark background. */
  glow?: boolean;
  /** Character rows in the scene, 28 to 110. */
  rows?: number;
  /** Size of the figure relative to the scene, 0.5 to 1.8. */
  zoom?: number;
  /** Where the figure sits. The sides leave room for a headline. */
  align?: "left" | "center" | "right";
}

export type Vec = readonly [number, number, number];

/** The view from the figure's own space: screen right, screen up, toward the viewer, and the light. */
export interface Camera {
  right: Vec;
  up: Vec;
  toward: Vec;
  light: Vec;
  /** Tilt in radians. Positive looks down on the figure. */
  pitch: number;
  time: number;
  /** Where the pointer is, in figure units from the figure's place on the page, and if it's held down. */
  pointer: readonly [x: number, y: number] | null;
  pressing: boolean;
  /** Distance from that place to the nearest sides of the page. */
  room: readonly [x: number, y: number];
  grid: Grid;
}

/** The character cells: how many, the center of the first one, and the size of each in figure units. */
export interface Grid { cols: number; rows: number; left: number; top: number; width: number; height: number }

/** What one character cell sees. */
export interface Sample {
  /** 0 in full shade, 1 in full light. */
  light: number;
  /** Each one pushes the ink away from its shade, for effects that cross the figure. Emptied before every cell. */
  ripples: number[];
  /** Something beside the figure, such as its shadow. `light` is then the amount of ink. */
  ground: boolean;
  /** Which part of the figure this is: 0 for the body, or 1 and up for a color from `parts`. */
  part: number;
  /** Say it in the figure's other words. */
  aside: boolean;
}

export interface Figure {
  /** Largest scale in scene units, and as a share of the width. */
  unit: number;
  fit: number;
  /** Distance from the center to the scene's edge when aligned to a side. */
  reach: number;
  originY: number;
  /** What to trace: half the width, then top and bottom, in figure units. */
  bounds: Vec;
  /** The turn, in radians, that faces the viewer. */
  front: number;
  /** Resting tilt, and how far to the side and above the light rests. */
  pitch: number;
  /** The tilt that faces the viewer, when that isn't the resting one. */
  level?: number;
  /** Idle turn and tilt in radians per second. Without it the figure only turns, one lap in just under a minute. */
  idle?: readonly [turn: number, pitch: number];
  light: readonly [number, number];
  /** Clockwise rotation on the page, in radians. The figure still turns around its own axis. */
  roll?: number;
  /** Seen from above: with a pointer, its x axis heads there instead of its front turning to face it. */
  heads?: boolean;
  /** It moves around the page by itself: the view stays put, and the pointer only tells it where to go. */
  roams?: boolean;
  /** Pictures per second while it follows a pointer. By itself, and when left out, it's 12. A function is asked before every picture. */
  fps?: number | ((following: boolean) => number);
  /** Prepare a frame. The result fills in the sample at a point, or returns false for empty paper. */
  trace: (camera: Camera) => (x: number, y: number, sample: Sample, cell: number) => boolean;
}

interface View extends Required<Pick<AsciiFigureProps, "rows" | "zoom" | "align" | "glow">> {
  width: number;
  angle: number;
  /** How many parts have a color of their own. */
  parts: number;
  figure: Figure;
}

/** Everything that moves. */
interface Pose {
  time: number;
  /** Radians turned from the resting angle, and the tilt toward the viewer. */
  turn: number;
  pitch: number;
  /** Where the light comes from, to the side and above. */
  lightX: number;
  lightY: number;
  pointer: Camera["pointer"];
  pressing: boolean;
}

const resting = (figure: Figure): Pose => ({ pointer: null, pressing: false, time: 0, turn: 0, pitch: figure.pitch, lightX: figure.light[0], lightY: figure.light[1] });
const IDLE = [0.11, 0] as const;
const LAP = Math.PI * 2;
/** The same direction as `angle`, in the lap closest to `now`. */
const nearest = (angle: number, now: number) => angle + Math.round((now - angle) / LAP) * LAP;
/** How fast the figure notices a new goal, then how firmly it is pulled there. Both low, so it hesitates before it follows. */
const NOTICE = 2.4;
const PULL = 1.8;

const TONES = ["faint", "regular", "bold", "knockout"] as const;

interface Line { x: number; text: string }
interface Picture {
  /** One line per row for each tone, trimmed to its own characters. */
  lines: Line[][];
  /** The filled cells behind the knocked-out characters, every cell of the figure, and those of each part. */
  fill: string;
  body: string;
  parts: string[];
}

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Scene layout shared by the drawing and the pointer: the figure's scale and center. */
function place({ width, zoom, align, figure }: View) {
  const unit = Math.min(figure.unit, width * figure.fit) * zoom;
  const side = Math.max(width / 2, width - unit * figure.reach);
  return { unit, originX: align === "right" ? side : align === "left" ? width - side : width / 2, originY: figure.originY };
}

function measure(view: View): Pick<Camera, "grid" | "room"> {
  const { width, rows } = view, { unit, originX, originY } = place(view);
  const row = 600 / rows, col = row * 0.6;
  return {
    room: [Math.min(originX, width - originX) / unit, Math.min(originY, 600 - originY) / unit],
    grid: { cols: Math.ceil(width / col), rows, left: (col / 2 - originX) / unit, top: (originY - row / 2) / unit, width: col / unit, height: row / unit },
  };
}

function look(view: View, pose: Pose): Camera {
  const yaw = (view.angle * Math.PI) / 180 + pose.turn;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pose.pitch), sp = Math.sin(pose.pitch);
  const roll = view.figure.roll ?? 0, cr = Math.cos(roll), sr = Math.sin(roll);
  // Turn around the figure's own axis, lean that axis over, then look at it from above or below.
  const right: Vec = [cy * cr, sr, sy * cr];
  const up: Vec = [sy * sp - cy * sr * cp, cr * cp, -cy * sp - sy * sr * cp];
  const toward: Vec = [-sy * cp - cy * sr * sp, cr * sp, cy * cp - sy * sr * sp];
  const norm = 1 / Math.hypot(pose.lightX, pose.lightY, 0.72);
  const light = [0, 1, 2].map((i) => (right[i]! * pose.lightX + up[i]! * pose.lightY + toward[i]! * 0.72) * norm);
  return { right, up, toward, light: light as unknown as Vec, pitch: pose.pitch, time: pose.time, pointer: pose.pointer, pressing: pose.pressing, ...measure(view) };
}

/** Tone of a cell with nothing in it. */
const BLANK = TONES.length;
/** Added to the tone of a cell that uses the figure's other words. */
const ASIDE = 8;

/** What every character cell shows, row by row. */
interface Cells {
  cols: number;
  /** Its tone, with ASIDE for the other words, or BLANK. */
  tones: Uint8Array;
  /** 0 off the figure, 1 on its body, and from 2 on the parts. */
  parts: Uint8Array;
}

/** Uneven pressure, fixed to the page, keeps the edges between tones ragged. */
let grain = { cols: 0, press: new Float64Array() };
function pressure(cols: number, rows: number) {
  if (grain.cols !== cols || grain.press.length !== cols * rows) {
    grain = { cols, press: Float64Array.from({ length: cols * rows }, (_, at) => {
      const press = Math.sin(Math.floor(at / cols) * 127.1 + (at % cols) * 311.7) * 43758.5453;
      return (press - Math.floor(press) - 0.5) * 0.09;
    }) };
  }
  return grain.press;
}

/** Trace the figure once per character cell. Pass the cells of an old picture to use them again. */
function shade(view: View, pose: Pose, spare?: Cells): Cells {
  const { width, rows, figure } = view;
  const rowHeight = 600 / rows;
  const cell = rowHeight * 0.6;
  const cols = Math.ceil(width / cell);
  const { unit, originX, originY } = place(view);
  const [reachX, top, bottom] = figure.bounds;
  const trace = figure.trace(look(view, pose));

  const sample: Sample = { light: 0, ripples: [], ground: false, part: 0, aside: false };
  const { tones, parts } = spare?.cols === cols && spare.tones.length === cols * rows ? spare : { tones: new Uint8Array(cols * rows), parts: new Uint8Array(cols * rows) };
  tones.fill(BLANK);
  parts.fill(0);
  const press = pressure(cols, rows);
  for (let row = 0; row < rows; row++) {
    const Y = (originY - (row + 0.5) * rowHeight) / unit;
    if (Y >= top || Y <= bottom) continue;
    for (let col = 0; col < cols; col++) {
      const X = ((col + 0.5) * cell - originX) / unit, at = row * cols + col;
      if (X <= -reachX || X >= reachX) continue;
      sample.ripples.length = 0;
      sample.ground = false;
      sample.part = 0;
      sample.aside = false;
      if (!trace(X, Y, sample, at)) continue;
      let ink = sample.ground ? sample.light : view.glow ? sample.light * 1.02 : 1 - sample.light;
      for (const ripple of sample.ripples) ink += (ink < 0.58 ? 1 : -1) * ripple;
      ink += press[at]!;
      tones[at] = (ink < 0.35 ? 0 : ink < 0.53 ? 1 : ink < 0.69 ? 2 : 3) + (sample.aside ? ASIDE : 0);
      if (!sample.ground) parts[at] = sample.part <= view.parts ? sample.part + 1 : 1;
    }
  }
  return { cols, tones, parts };
}

const letters = (text: string) => Array.from(text.trim().replace(/\s*\n\s*/g, "  ").replace(/\t/g, " ") + "  ");

/** The words as they run along each row. They never move: only the tone of a character changes. */
const manuscript = (words: string[], cols: number, rows: number) => Array.from({ length: rows }, (_, row) => {
  const offset = Math.floor(row * 0.618034 * words.length);
  return Array.from({ length: cols }, (_, col) => words[(offset + col) % words.length]!);
});

/** The figure's words, and its other words, on every row. */
type Scripts = readonly [string[][], string[][]];

/** The end of a path over `width` cells, back to where it started. */
const spans: string[] = [];
const span = (width: number) => (spans[width] ??= `h${width}v1.02h${-width}z`);

/** What one row looks like: the lines of each tone, then the filled cells behind the knocked-out characters, the figure, and each of its parts. */
function set(script: string[], other: string[], { cols, tones, parts }: Cells, row: number, count: number, gap: number) {
  const lines: Line[][] = [[], [], [], []], ends = [0, 0, 0, 0], paths = new Array<string>(count + 2).fill("");
  const start = row * cols;
  for (let from = 0, to; from < cols; from = to) {
    const cell = tones[start + from]!, tone = cell % ASIDE, words = cell < ASIDE ? script : other;
    for (to = from + 1; to < cols && tones[start + to] === cell; ) to++;
    if (tone === BLANK) continue;
    if (tone === 3) paths[0] += `M${from} ${row}${span(to - from)}`;
    let first = from, last = to;
    while (first < last && words[first] === " ") first++;
    while (last > first && words[last - 1] === " ") last--;
    if (first === last) continue;
    const found = lines[tone]!, line = found[found.length - 1], empty = first - ends[tone]!;
    let text = "";
    for (let col = first; col < last; col++) text += words[col]!;
    if (line && empty < gap) line.text += empty ? " ".repeat(empty) + text : text;
    else found.push({ x: first, text });
    ends[tone] = last;
  }
  for (let from = 0, body = 0, to; from < cols; from = to) {
    const part = parts[start + from]!;
    for (to = from + 1; to < cols && parts[start + to] === part; ) to++;
    if (part > 1) paths[part] += `M${from} ${row}${span(to - from)}`;
    if (!part) body = to;
    else if (to === cols || !parts[start + to]) paths[1] += `M${body} ${row}${span(to - body)}`;
  }
  return { lines, paths };
}

/** The picture as a whole. */
function typeset([script, other]: Scripts, view: View, pose: Pose): Picture {
  const cells = shade(view, pose), rows = script.map((words, row) => set(words, other[row]!, cells, row, view.parts, Infinity));
  const [fill, body, ...parts] = Array.from({ length: view.parts + 2 }, (_, i) => rows.map(({ paths }) => paths[i]).join(""));
  return { lines: TONES.map((_, tone) => rows.map(({ lines }) => lines[tone]![0] ?? { x: 0, text: "" })), fill: fill!, body: body!, parts };
}

/** The picture on the page while it moves. A frame only touches what changed. */
interface Drawn {
  cells: Cells;
  /** The cells of the picture before, to draw the next one in. */
  spare?: Cells;
  /** Width of a character as the font has it, or 0 to set each line to its length instead. */
  advance: number;
  /** The paths of each row. */
  paths: string[][];
  /** The text elements of each row and tone, and what they say. */
  nodes: Element[][];
  lines: Line[][];
  ruler?: SVGTextElement;
}
/** Cells to leave out of the text. Laying out this many spaces takes as long as starting another line. */
const GAP = 50;
const NOTHING: Line[] = [{ x: 0, text: "" }];
/** Measured to find the width of a character. */
const RULER = "0".repeat(20);
/** Letters that fill one cell each in any monospaced font. */
const PLAIN = /^[\x20-\x7e\xa1-\xff\u2013\u2014\u2018\u2019\u201c\u201d\u2026]*$/;

function differs(a: Uint8Array, b: Uint8Array, from: number, to: number) {
  for (let i = from; i < to; i++) if (a[i] !== b[i]) return true;
  return false;
}

export interface AsciiFigureOptions extends AsciiFigureProps {
  /** Used for `data-slot`. */
  name: string;
  /** Words to fall back to. */
  notes: string;
  /** Other words, for the cells that ask for them. */
  asides?: string;
  /** Resting direction in degrees. */
  angle: number;
  /** Keep the reference stable between renders: a new one is drawn again. */
  figure: Figure;
  /** Colors for the parts a sample can name, drawn over the body. Leave one out to let the body show through. */
  parts?: ReadonlyArray<ShaderColor | undefined>;
}

const NO_PARTS: ReadonlyArray<ShaderColor | undefined> = [];

/** The scene, its text and its motion: a slow idle turn, and an unhurried follow with `interactive`. */
export function AsciiFigure({
  name, notes, asides, angle, figure, text = notes, color = "on-primary-fixed", background = "primary-fixed", body, glow = false,
  rows: density = 72, zoom = 1, align = "center", parts = NO_PARTS, children, ...props
}: AsciiFigureOptions) {
  const art = React.useRef<SVGGElement>(null);
  const fill = React.useRef<SVGPathElement>(null);
  const solid = React.useRef<SVGPathElement>(null);
  const coats = React.useRef<SVGGElement>(null);
  const pose = React.useRef(resting(figure));
  const aim = React.useRef(resting(figure));
  const velocity = React.useRef({ turn: 0, pitch: 0, lightX: 0, lightY: 0 });
  const drawn = React.useRef<Drawn | null>(null);
  const speed = props.speed ?? 1;
  const { width, root } = useScenery(name, props, ({ time, delta, pointing, pressing, x, y }) => {
    const now = pose.current, going = velocity.current, toward = aim.current;
    now.time = time;
    let goal: Omit<Pose, "time" | "pointer" | "pressing"> = resting(figure);
    now.pressing = pressing;
    now.pointer = null;
    if (pointing && figure.roams) {
      const { unit, originX, originY } = place(view);
      now.pointer = [(x - originX) / unit, (originY - y) / unit];
    } else if (pointing) {
      // Face the pointer from a little behind the page, going the short way around.
      const { unit, originX, originY } = place(view);
      const px = (x - originX) / unit, py = (y - originY) / unit;
      // Across the figure's axis, which leans with it. The tilt covers what is left.
      const cr = Math.cos(figure.roll ?? 0), sr = Math.sin(figure.roll ?? 0);
      const turn = figure.front + Math.atan2(px * cr + py * sr, 0.75) - (angle * Math.PI) / 180;
      goal = figure.heads ? {
        ...goal,
        // Right at its center there's no direction to go.
        turn: Math.hypot(px, py) < 0.2 ? now.turn : Math.atan2(-py / Math.sin(figure.pitch), px) - (angle * Math.PI) / 180,
      } : {
        turn,
        pitch: (figure.level ?? figure.pitch) - 0.04 + Math.atan2(clamp(py, -0.9, 0.9) * Math.abs(cr), 1.7),
        lightX: clamp(px, -1.3, 1.3) * 0.7,
        lightY: 0.3 - clamp(py, -1.3, 1.3) * 0.6,
      };
    }
    // Go the short way around, however many laps it has made.
    goal.turn = nearest(goal.turn, now.turn);
    goal.pitch = nearest(goal.pitch, now.pitch);
    const [turning, tilting] = figure.idle ?? IDLE;
    const idle = { turn: turning, pitch: tilting, lightX: 0, lightY: 0 };
    let settling = false;
    for (const key of ["turn", "pitch", "lightX", "lightY"] as const) {
      if (idle[key] && !pointing && speed > 0) {
        // Ease back into the idle motion from wherever the pointer left it.
        going[key] += (idle[key] * speed - going[key]) * (1 - Math.exp(-delta * PULL));
        toward[key] = now[key];
      } else {
        // A critically damped spring: no overshoot, and no jump in speed when the goal moves.
        toward[key] += (goal[key] - toward[key]) * (1 - Math.exp(-delta * NOTICE));
        going[key] += (PULL * PULL * (toward[key] - now[key]) - 2 * PULL * going[key]) * delta;
        settling ||= Math.abs(goal[key] - now[key]) + Math.abs(going[key]) > 0.004;
      }
      now[key] += going[key] * delta;
    }
    paint();
    return settling || (figure.roams === true && pointing);
  }, 12, figure.fps);

  const rows = Math.round(clamp(density, 28, 110));
  const cell = (600 / rows) * 0.6;
  const words = React.useMemo(() => letters(text.trim() || notes), [text, notes]);
  const others = React.useMemo(() => (asides?.trim() ? letters(asides) : words), [asides, words]);
  const view = React.useMemo(
    () => ({ width, rows, zoom: clamp(zoom, 0.5, 1.8), align, angle, glow, figure, parts: parts.length }),
    [width, rows, zoom, align, angle, glow, figure, parts.length]);
  // What the server sends and what stays on the page when motion is off.
  const script = React.useMemo((): Scripts => {
    const cols = Math.ceil(width / cell), own = manuscript(words, cols, rows);
    return [own, others === words ? own : manuscript(others, cols, rows)];
  }, [words, others, width, cell, rows]);
  const still = React.useMemo(() => typeset(script, view, resting(view.figure)), [script, view]);

  /** Take over from the picture React rendered. */
  function begin(groups: HTMLCollection): Drawn {
    for (const group of groups) group.lastElementChild!.replaceChildren();
    const own = groups[0]!.children[0] as SVGTextElement, now: Drawn = { cells: { cols: 0, tones: new Uint8Array(), parts: new Uint8Array() }, advance: 0, paths: [], nodes: [], lines: [] };
    // Stretching every line to its length is slow. With plain letters, stretch them all at once.
    if (PLAIN.test(words.join("") + others.join("")) && typeof own.getComputedTextLength === "function") {
      const ruler = own.cloneNode(false) as SVGTextElement;
      ruler.removeAttribute("textLength");
      ruler.setAttribute("visibility", "hidden");
      ruler.textContent = RULER;
      groups[0]!.lastElementChild!.append(ruler);
      now.advance = ruler.getComputedTextLength() / RULER.length;
      if (now.advance) now.ruler = ruler;
    }
    const wide = cell / (now.advance || 1);
    art.current!.setAttribute("transform", `scale(${wide} ${cell})`);
    for (const group of groups) for (const line of Array.from(group.children).slice(0, rows)) {
      if (now.advance) line.removeAttribute("textLength");
    }
    return now;
  }

  function paint() {
    const groups = art.current?.children;
    if (!groups) return;
    let before = drawn.current;
    const cells = shade(view, pose.current, before?.spare), { cols, tones } = cells;
    // A web font can arrive at any time, and its letters may be wider or narrower.
    const advance = before?.ruler ? before.ruler.getComputedTextLength() / RULER.length : 0;
    if (before && Math.abs(advance - before.advance) > 1e-4) before = null;
    const now: Drawn = before ?? begin(groups);
    const stale = new Array<boolean>(view.parts + 2).fill(!before);
    for (let row = 0; row < rows; row++) {
      const start = row * cols, end = start + cols;
      const moved = !before || differs(before.cells.tones, tones, start, end);
      if (!moved && !differs(before!.cells.parts, cells.parts, start, end)) continue;
      const { lines: all, paths } = set(script[0][row]!, script[1][row]!, cells, row, view.parts, GAP), was = now.paths[row];
      for (let i = 0; i < paths.length; i++) if (paths[i] !== was?.[i]) stale[i] = true;
      now.paths[row] = paths;
      if (moved) for (let tone = 0; tone < BLANK; tone++) {
        const at = row * BLANK + tone, lines = all[tone]!, old = now.lines[at] ?? [];
        // Each row's own text element holds its first line. Others join it when there's a gap to skip.
        const nodes = (now.nodes[at] ??= [groups[tone]!.children[row]!]);
        for (let i = 0; i < Math.max(lines.length, old.length, 1); i++) {
          const line = lines[i], was = old[i];
          if (line ? was?.text === line.text && was.x === line.x : was?.text === "") continue;
          const node = (nodes[i] ??= groups[tone]!.lastElementChild!.appendChild(nodes[0]!.cloneNode(false) as Element)), text = line?.text ?? "";
          if (text !== was?.text) {
            if (node.firstChild) node.firstChild.nodeValue = text;
            else node.textContent = text;
          }
          if (!line) continue;
          node.setAttribute("x", String(now.advance ? +(line.x * now.advance).toFixed(4) : line.x));
          if (!now.advance) node.setAttribute("textLength", String(text.length));
        }
        now.lines[at] = lines.length ? lines : NOTHING;
      }
    }
    now.spare = now.cells;
    now.cells = cells;
    drawn.current = now;
    stale.forEach((changed, i) => {
      if (changed) (i === 0 ? fill.current : i === 1 ? solid.current : coats.current?.children[i - 2])?.setAttribute("d", now.paths.map((row) => row[i]).join(""));
    });
  }

  // React only knows the still picture. After it commits a new one, put the current frame back.
  const filled = body !== undefined;
  React.useLayoutEffect(() => {
    drawn.current = null;
    if (pose.current.time || pose.current.turn) paint();
    // `still` changes whenever anything paint() reads does.
  }, [still, filled]);

  const ink = shaderColor(color);
  const paper = shaderColor(background);
  return (
    <div {...root}>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 select-none" style={{ backgroundColor: paper }}>
        <svg aria-hidden viewBox={`0 0 ${width} 600`} preserveAspectRatio="none" className="size-full font-mono">
          <g transform={`scale(${cell} ${600 / rows})`}>
            {body !== undefined && <path ref={solid} d={still.body} style={{ fill: shaderColor(body) }} />}
            {parts.length > 0 && (
              <g ref={coats}>
                {parts.map((part, i) => <path key={i} d={still.parts[i]} style={{ fill: part === undefined ? "none" : shaderColor(part) }} />)}
              </g>
            )}
            <path ref={fill} d={still.fill} style={{ fill: ink }} />
          </g>
          <g ref={art} transform={`scale(${cell})`} fontSize="1.62" style={{ fill: ink, fontVariantLigatures: "none", fontKerning: "none" }} textRendering="geometricPrecision">
            {TONES.map((tone, i) => (
              // Fading the fill and not the group spares the browser a layer the size of the page.
              <g key={tone} fontWeight={i < 2 ? 400 : 700} fillOpacity={[0.42, 0.85, 1, 0.74][i]}
                style={i === 3 ? { fill: body === undefined ? paper : shaderColor(body) } : undefined}>
                {still.lines[i]!.map((line, row) => (
                  <text key={row} x={line.x} y={((row + 0.77) / 0.6).toFixed(3)} textLength={Math.max(1, line.text.length)}
                    lengthAdjust="spacingAndGlyphs" style={{ whiteSpace: "pre" }}>{line.text}</text>
                ))}
                <g />
              </g>
            ))}
          </g>
        </svg>
      </div>
      {children}
    </div>
  );
}
