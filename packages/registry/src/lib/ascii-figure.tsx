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
}

/** What one character cell sees. */
export interface Sample {
  /** 0 in full shade, 1 in full light. */
  light: number;
  /** Each one pushes the ink away from its shade, for effects that cross the figure. Emptied before every cell. */
  ripples: number[];
  /** Something beside the figure, such as its shadow. `light` is then the amount of ink. */
  ground: boolean;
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
  light: readonly [number, number];
  /** Clockwise rotation on the page, in radians. The figure still turns around its own axis. */
  roll?: number;
  /** Prepare a frame. The result fills in the sample at a point, or returns false for empty paper. */
  trace: (camera: Camera) => (x: number, y: number, sample: Sample) => boolean;
}

interface View extends Required<Pick<AsciiFigureProps, "rows" | "zoom" | "align" | "glow">> {
  width: number;
  angle: number;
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
}

const resting = (figure: Figure): Pose => ({ time: 0, turn: 0, pitch: figure.pitch, lightX: figure.light[0], lightY: figure.light[1] });
/** Idle turn in radians per second: one lap in just under a minute. */
const IDLE = 0.11;
/** How fast the figure notices a new goal, then how firmly it is pulled there. Both low, so it hesitates before it follows. */
const NOTICE = 2.4;
const PULL = 1.8;

const TONES = ["faint", "regular", "bold", "knockout"] as const;

interface Line { x: number; text: string }
interface Picture {
  /** One line per row for each tone, trimmed to its own characters. */
  lines: Line[][];
  /** The filled cells behind the knocked-out characters, and every cell of the figure. */
  fill: string;
  body: string;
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
  return { right, up, toward, light: light as unknown as Vec, pitch: pose.pitch, time: pose.time };
}

/** Trace the figure once per character cell and set each character in the matching tone. */
function typeset(words: string[], view: View, pose: Pose): Picture {
  const { width, rows, figure } = view;
  const rowHeight = 600 / rows;
  const cell = rowHeight * 0.6;
  const cols = Math.ceil(width / cell);
  const { unit, originX, originY } = place(view);
  const [reachX, top, bottom] = figure.bounds;
  const trace = figure.trace(look(view, pose));

  const sample: Sample = { light: 0, ripples: [], ground: false };
  const lines: Line[][] = TONES.map(() => []);
  const chars: string[][] = TONES.map(() => new Array<string>(cols));
  let fill = "", body = "";

  for (let row = 0; row < rows; row++) {
    const Y = (originY - (row + 0.5) * rowHeight) / unit;
    const first = [-1, -1, -1, -1], last = [-1, -1, -1, -1];
    let run = -1, solid = -1;
    const offset = Math.floor(row * 0.618034 * words.length);
    if (Y < top && Y > bottom) for (let col = 0; col < cols; col++) {
      const X = ((col + 0.5) * cell - originX) / unit;
      let tone = -1, inside = false;
      if (X > -reachX && X < reachX) {
        sample.ripples.length = 0;
        sample.ground = false;
        if (trace(X, Y, sample)) {
          inside = !sample.ground;
          let ink = sample.ground ? sample.light : view.glow ? sample.light * 1.02 : 1 - sample.light;
          for (const ripple of sample.ripples) ink += (ink < 0.58 ? 1 : -1) * ripple;
          // Uneven pressure, fixed to the page, keeps the edges between tones ragged.
          const press = Math.sin(row * 127.1 + col * 311.7) * 43758.5453;
          ink += (press - Math.floor(press) - 0.5) * 0.09;
          tone = ink < 0.35 ? 0 : ink < 0.53 ? 1 : ink < 0.69 ? 2 : 3;
        }
      }
      for (let i = 0; i < 4; i++) chars[i]![col] = " ";
      if (tone >= 0) {
        const char = words[(offset + col) % words.length]!;
        if (char !== " ") {
          chars[tone]![col] = char;
          if (first[tone]! < 0) first[tone] = col;
          last[tone] = col;
        }
      }
      if (tone === 3 && run < 0) run = col;
      if (run >= 0 && (tone !== 3 || col === cols - 1)) {
        const end = tone === 3 ? cols : col;
        fill += `M${run} ${row}h${end - run}v1.02h${run - end}z`;
        run = -1;
      }
      if (inside && solid < 0) solid = col;
      if (solid >= 0 && (!inside || col === cols - 1)) {
        const end = inside ? cols : col;
        body += `M${solid} ${row}h${end - solid}v1.02h${solid - end}z`;
        solid = -1;
      }
    }
    for (let i = 0; i < 4; i++) {
      const start = first[i]!;
      lines[i]!.push(start < 0 ? { x: 0, text: "" } : { x: start, text: chars[i]!.slice(start, last[i]! + 1).join("") });
    }
  }
  return { lines, fill, body };
}

export interface AsciiFigureOptions extends AsciiFigureProps {
  /** Used for `data-slot`. */
  name: string;
  /** Words to fall back to. */
  notes: string;
  /** Resting direction in degrees. */
  angle: number;
  /** Keep the reference stable between renders: a new one is drawn again. */
  figure: Figure;
}

/** The scene, its text and its motion: a slow idle turn, and an unhurried follow with `interactive`. */
export function AsciiFigure({
  name, notes, angle, figure, text = notes, color = "on-primary-fixed", background = "primary-fixed", body, glow = false,
  rows: density = 72, zoom = 1, align = "center", children, ...props
}: AsciiFigureOptions) {
  const art = React.useRef<SVGGElement>(null);
  const fill = React.useRef<SVGPathElement>(null);
  const solid = React.useRef<SVGPathElement>(null);
  const pose = React.useRef(resting(figure));
  const aim = React.useRef(resting(figure));
  const velocity = React.useRef({ turn: 0, pitch: 0, lightX: 0, lightY: 0 });
  const drawn = React.useRef<Picture | null>(null);
  const speed = props.speed ?? 1;
  const { width, root } = useScenery(name, props, ({ time, delta, pointing, x, y }) => {
    const now = pose.current, going = velocity.current, toward = aim.current;
    now.time = time;
    let goal: Omit<Pose, "time"> = resting(figure);
    if (pointing) {
      // Face the pointer from a little behind the page, going the short way around.
      const { unit, originX, originY } = place(view);
      const px = (x - originX) / unit, py = (y - originY) / unit;
      // Across the figure's axis, which leans with it. The tilt covers what is left.
      const cr = Math.cos(figure.roll ?? 0), sr = Math.sin(figure.roll ?? 0);
      const turn = figure.front + Math.atan2(px * cr + py * sr, 0.75) - (angle * Math.PI) / 180;
      const lap = Math.PI * 2;
      goal = {
        turn: turn + Math.round((now.turn - turn) / lap) * lap,
        pitch: figure.pitch - 0.04 + Math.atan2(clamp(py, -0.9, 0.9) * Math.abs(cr), 1.7),
        lightX: clamp(px, -1.3, 1.3) * 0.7,
        lightY: 0.3 - clamp(py, -1.3, 1.3) * 0.6,
      };
    }
    let settling = false;
    for (const key of ["turn", "pitch", "lightX", "lightY"] as const) {
      if (key === "turn" && !pointing && speed > 0) {
        // Ease back into the idle turn from wherever the pointer left it.
        going.turn += (IDLE * speed - going.turn) * (1 - Math.exp(-delta * PULL));
        toward.turn = now.turn;
      } else {
        // A critically damped spring: no overshoot, and no jump in speed when the goal moves.
        toward[key] += (goal[key] - toward[key]) * (1 - Math.exp(-delta * NOTICE));
        going[key] += (PULL * PULL * (toward[key] - now[key]) - 2 * PULL * going[key]) * delta;
        settling ||= Math.abs(goal[key] - now[key]) + Math.abs(going[key]) > 0.004;
      }
      now[key] += going[key] * delta;
    }
    paint();
    return settling;
  }, 12);

  const rows = Math.round(clamp(density, 28, 110));
  const words = React.useMemo(
    () => Array.from((text.trim() || notes).replace(/\s*\n\s*/g, "  ").replace(/\t/g, " ") + "  "), [text, notes]);
  const view = React.useMemo(
    () => ({ width, rows, zoom: clamp(zoom, 0.5, 1.8), align, angle, glow, figure }), [width, rows, zoom, align, angle, glow, figure]);
  // What the server sends and what stays on the page when motion is off.
  const still = React.useMemo(() => typeset(words, view, resting(view.figure)), [words, view]);

  function paint() {
    const picture = typeset(words, view, pose.current);
    const before = drawn.current;
    drawn.current = picture;
    if (picture.fill !== before?.fill) fill.current?.setAttribute("d", picture.fill);
    if (picture.body !== before?.body) solid.current?.setAttribute("d", picture.body);
    picture.lines.forEach((lines, tone) => {
      const nodes = art.current?.children[tone]?.children;
      lines.forEach((line, row) => {
        const old = before?.lines[tone]?.[row];
        const node = nodes?.[row];
        if (!node || (old?.text === line.text && old.x === line.x)) return;
        node.textContent = line.text;
        node.setAttribute("x", String(line.x));
        node.setAttribute("textLength", String(Math.max(1, line.text.length)));
      });
    });
  }

  // React only knows the still picture. After it commits a new one, put the current frame back.
  const filled = body !== undefined;
  React.useLayoutEffect(() => {
    drawn.current = null;
    if (pose.current.time || pose.current.turn) paint();
    // `still` changes whenever anything paint() reads does.
  }, [still, filled]);

  const cell = (600 / rows) * 0.6;
  const ink = shaderColor(color);
  const paper = shaderColor(background);
  return (
    <div {...root}>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 select-none" style={{ backgroundColor: paper }}>
        <svg aria-hidden viewBox={`0 0 ${width} 600`} preserveAspectRatio="none" className="size-full font-mono">
          <g transform={`scale(${cell} ${600 / rows})`}>
            {body !== undefined && <path ref={solid} d={still.body} style={{ fill: shaderColor(body) }} />}
            <path ref={fill} d={still.fill} style={{ fill: ink }} />
          </g>
          <g ref={art} transform={`scale(${cell})`} fontSize="1.62" style={{ fill: ink }} textRendering="geometricPrecision">
            {TONES.map((tone, i) => (
              <g key={tone} fontWeight={i < 2 ? 400 : 700} opacity={[0.42, 0.85, 1, 0.74][i]}
                style={i === 3 ? { fill: body === undefined ? paper : shaderColor(body) } : undefined}>
                {still.lines[i]!.map((line, row) => (
                  <text key={row} x={line.x} y={((row + 0.77) / 0.6).toFixed(3)} textLength={Math.max(1, line.text.length)}
                    lengthAdjust="spacingAndGlyphs" style={{ whiteSpace: "pre" }}>{line.text}</text>
                ))}
              </g>
            ))}
          </g>
        </svg>
      </div>
      {children}
    </div>
  );
}
