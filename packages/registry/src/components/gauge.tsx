"use client";

import * as React from "react";
import { Meter as BaseMeter } from "@base-ui/react/meter";
import { Shape } from "@/registry/components/shape";
import type { MaterialShapeName } from "@/registry/tokens/material-shapes";
import { getSpring } from "@/registry/tokens/motion";
import { type SpringState, springSettled, stepSpring } from "@/registry/lib/spring";
import { resolveScheme } from "@/registry/lib/use-fluid";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * A dial for one reading on a known scale: speed, charge, temperature, load,
 * a daily goal. It borrows the M3 Expressive slider's anatomy and bends it
 * into an arc: a thick track that parts around a bar-shaped needle. The needle
 * turns the Material shape behind the number, and the tick marks shrink out of
 * its way as it passes.
 *
 * The needle runs on one spring that keeps its speed between readings, so a
 * value that updates many times a second still moves in a single sweep.
 */

export type GaugeColor = "primary" | "secondary" | "tertiary" | "error";
export type GaugeSize = "sm" | "md" | "lg";

export interface GaugeZone {
  /** Where the zone starts. It runs to the next zone, or to the end of the scale. */
  from: number;
  color: GaugeColor;
  /** What the zone means, e.g. "Low". Shown under the label and read out with the value. */
  label?: string;
}

export interface GaugeProps extends Omit<BaseMeter.Root.Props, "className" | "style" | "children" | "render"> {
  /** The reading. Outside `min`–`max` the needle stops at the end of the scale and the number stays true. */
  value: number;
  /** What is measured. Also the accessible name; without it, pass `aria-label`. */
  label?: React.ReactNode;
  /** Shown under the number and read out after it, e.g. "Mbps", "%" or "°C". */
  unit?: string;
  size?: GaugeSize;
  color?: GaugeColor;
  /** Parts of the scale with their own color, in ascending order. */
  zones?: readonly GaugeZone[];
  /** Degrees the scale spans, 90 to 300. 270 is a full dial, 180 a half one. */
  sweep?: number;
  /** Major steps on the scale. 0 hides the tick marks. */
  divisions?: number;
  /** Minor steps inside each major one. */
  subdivisions?: number;
  /** The Material shape behind the number. */
  shape?: MaterialShapeName;
  /** The reading isn't final yet: a wave runs along the arc, then settles. */
  active?: boolean;
  motion?: MotionProp;
  className?: string;
  style?: React.CSSProperties;
}

/* Every length below is in units of the 240-wide viewBox, so the dial scales as one. */
const VIEW = 240;
const CENTER = VIEW / 2;
const HUB = 57;
const TICKS = 88;
const RING = 103;
const STROKE = 14;
const NEEDLE = { from: 67, to: 116, width: 6 };
/** Clear space on each side of the needle. */
const GAP = 5;
const WAVE = { length: 34, height: 3.5 };

const RAD = Math.PI / 180;
/** From the needle's center line to the center of the track's round cap, in degrees. */
const PART = (NEEDLE.width / 2 + GAP + STROKE / 2) / RING / RAD;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
// Rounded, so server and browser print the same path.
const n = (value: number) => Math.round(value * 100) / 100;
/** A point `radius` from the center; 0° is straight up, clockwise. */
const at = (angle: number, radius: number) =>
  `${n(CENTER + radius * Math.sin(angle * RAD))} ${n(CENTER - radius * Math.cos(angle * RAD))}`;

function arc(from: number, to: number) {
  return `M ${at(from, RING)} A ${RING} ${RING} 0 ${to - from > 180 ? 1 : 0} 1 ${at(to, RING)}`;
}

/** The same arc with a sine wave on it, calm at both ends so the caps stay on the ring. */
function wavyArc(from: number, to: number, height: number, phase: number) {
  if (Math.abs(height) < 0.05) return arc(from, to);
  const steps = Math.max(1, Math.ceil(to - from));
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / steps;
    const along = (angle - from) * RAD * RING;
    const left = (to - angle) * RAD * RING;
    const ends = Math.min(1, along / WAVE.length, left / WAVE.length);
    return at(angle, RING + height * ends * Math.sin((along / WAVE.length) * 2 * Math.PI - phase));
  });
  return `M ${points.join(" L ")}`;
}

// The track is always secondary-container, as on M3 sliders and progress: it stays apart from every one of these in light and dark.
const colors: Record<GaugeColor, { ink: string; hub: string; text: string }> = {
  primary: { ink: "stroke-primary", hub: "text-primary-container", text: "text-on-primary-container" },
  secondary: { ink: "stroke-secondary", hub: "text-secondary-container", text: "text-on-secondary-container" },
  tertiary: { ink: "stroke-tertiary", hub: "text-tertiary-container", text: "text-on-tertiary-container" },
  error: { ink: "stroke-error", hub: "text-error-container", text: "text-on-error-container" },
};

const sizes: Record<GaugeSize, { root: string; value: string; unit: string; label: string }> = {
  sm: { root: "w-40", value: "text-headline-small-emphasized", unit: "text-label-small", label: "text-label-large" },
  md: { root: "w-56", value: "text-headline-large-emphasized", unit: "text-label-medium", label: "text-title-medium" },
  lg: { root: "w-76", value: "text-display-medium-emphasized", unit: "text-title-small", label: "text-title-large" },
};

const recolor = "transition-[stroke,color] spring-effects-default";

/** Where the needle and wave are right now, on their way to `position` and `active`. */
function useNeedle(ref: React.RefObject<Element | null>, position: number, active: boolean, motion?: MotionProp) {
  const reducedMotion = useReducedMotion();
  const target = active ? 1 : 0;
  const live = React.useRef<{ needle: SpringState; wave: SpringState; phase: number; time: number }>({
    needle: { value: position, velocity: 0 },
    wave: { value: target, velocity: 0 },
    phase: 0,
    time: 0,
  });
  const [pose, setPose] = React.useState({ position, wave: target, phase: 0 });

  React.useEffect(() => {
    const state = live.current;
    const settled = () => springSettled(state.needle, position, 0.1) && springSettled(state.wave, target, 1);
    const rest = () => {
      state.needle = { value: position, velocity: 0 };
      state.wave = { value: target, velocity: 0 };
      state.time = 0;
    };
    const draw = () => setPose({ position: state.needle.value, wave: state.wave.value, phase: state.phase });

    const scheme = resolveScheme(ref.current, motion);
    if (reducedMotion || scheme === "none") {
      rest();
      draw();
      return;
    }

    const spring = getSpring(scheme, "spatial", "slow", ref.current);
    let frame = 0;
    const tick = (now: number) => {
      // `time` outlives the effect, so frequent readings don't drop the frame in between.
      const dt = clamp((now - (state.time || now)) / 1000, 0, 0.064);
      state.time = now;
      stepSpring(state.needle, position, spring, dt);
      stepSpring(state.wave, target, spring, dt);
      state.phase = (state.phase + dt * 2 * Math.PI) % (2 * Math.PI);
      const done = settled();
      if (done && !active) rest();
      draw();
      if (!done || active) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [ref, position, target, active, motion, reducedMotion]);

  return pose;
}

interface DialProps {
  reading: number;
  min: number;
  max: number;
  format: Intl.NumberFormat;
  unit?: string;
  size: GaugeSize;
  color: GaugeColor;
  tone: GaugeColor;
  zones: readonly GaugeZone[];
  sweep: number;
  height: number;
  divisions: number;
  subdivisions: number;
  shape: MaterialShapeName;
  active: boolean;
  motion?: MotionProp;
}

/** Everything that moves. Kept apart so a sweep re-renders only this. */
function Dial({ reading, min, max, format, unit, size, color, tone, zones, sweep, height, divisions, subdivisions, shape, active, motion }: DialProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const range = max - min || 1;
  const pose = useNeedle(ref, (reading - min) / range, active, motion);

  const start = -sweep / 2;
  const end = sweep / 2;
  const position = clamp(pose.position, 0, 1);
  const needle = start + position * sweep;
  // The spring may swing past its target; the number never shows a reading beyond the scale because of it.
  const shown = clamp(min + pose.position * range, Math.min(min, reading), Math.max(max, reading));

  // Crossing zero, a small negative number rounds to "-0".
  const number = format.format(shown);

  const filled = needle - PART;
  const rest = needle + PART;
  const cap = STROKE / 2 / RING / RAD;
  // Near an end of the scale a segment shrinks to a dot, then to nothing, instead of popping out.
  const thickness = (length: number) => STROKE * clamp(1 + length / cap, 0, 1);

  // One path per color and side of the needle: the base color, then each zone.
  const bands = [{ from: -Infinity, color, zone: false }, ...zones.map((zone) => ({ from: zone.from, color: zone.color, zone: true }))].map(
    (band) => ({ ...band, passed: "", ahead: "" }),
  );
  const marks = divisions * subdivisions;
  for (let i = 0; marks > 0 && i <= marks; i++) {
    const angle = start + (i / marks) * sweep;
    // 0 under the needle, 1 a few degrees away.
    const room = clamp((Math.abs(angle - needle) - 3) / 9, 0, 1);
    if (room === 0) continue;
    const length = (i % subdivisions === 0 ? 11 : 5) * room;
    const mark = `M ${at(angle, TICKS)} L ${at(angle, TICKS - length)} `;
    const value = min + (i / marks) * range;
    const band = bands.filter((b) => value >= b.from).at(-1)!;
    if (angle < needle) band.passed += mark;
    else band.ahead += mark;
  }

  const { ink, hub, text } = colors[tone];

  return (
    <div ref={ref} aria-hidden="true" data-slot="gauge-dial" className="relative w-full">
      <svg viewBox={`0 0 ${VIEW} ${height}`} fill="none" strokeLinecap="round" strokeLinejoin="round" className="block w-full overflow-visible">
        <path data-slot="gauge-track" d={arc(Math.min(rest, end), end)} strokeWidth={n(thickness(end - rest))} className="stroke-secondary-container" />
        <path
          data-slot="gauge-indicator"
          d={wavyArc(start, Math.max(filled, start), WAVE.height * pose.wave, pose.phase)}
          strokeWidth={n(thickness(filled - start))}
          className={cn(ink, recolor)}
        />
        <g strokeWidth={2.5}>
          {bands.map((band, i) => (
            <React.Fragment key={i}>
              {band.ahead && <path d={band.ahead} className={band.zone ? cn(colors[band.color].ink, "opacity-50") : "stroke-outline-variant"} />}
              {band.passed && <path d={band.passed} className={colors[band.color].ink} />}
            </React.Fragment>
          ))}
        </g>
        <path
          data-slot="gauge-needle"
          d={`M ${at(needle, NEEDLE.from)} L ${at(needle, NEEDLE.to)}`}
          strokeWidth={NEEDLE.width}
          className={cn(ink, recolor)}
        />
      </svg>
      <div
        className="absolute inset-x-0 mx-auto grid aspect-square place-items-center"
        style={{ width: `${(HUB * 2 * 100) / VIEW}%`, top: `${((CENTER - HUB) / height) * 100}%` }}
      >
        <Shape name={shape} motion={motion} className={cn("col-start-1 row-start-1 size-full", hub, recolor)} style={{ rotate: `${n(needle)}deg` }} />
        <div className={cn("z-1 col-start-1 row-start-1 flex flex-col items-center", text, recolor)}>
          <span className={cn("whitespace-nowrap tabular-nums", sizes[size].value)}>{number === format.format(-0) ? format.format(0) : number}</span>
          {unit && <span className={cn("whitespace-nowrap", sizes[size].unit)}>{unit}</span>}
        </div>
      </div>
    </div>
  );
}

export function Gauge({
  value,
  min = 0,
  max = 100,
  label,
  unit,
  size = "md",
  color = "primary",
  zones = [],
  sweep: sweepProp = 270,
  divisions = 10,
  subdivisions = 5,
  shape = "cookie-12",
  active = false,
  format,
  locale,
  motion,
  className,
  ...props
}: GaugeProps) {
  const sweep = clamp(sweepProp, 90, 300);
  const reading = Number.isFinite(value) ? value : min;
  const zone = zones.filter((z) => reading >= z.from).at(-1);
  const formatter = new Intl.NumberFormat(locale, format ?? { maximumFractionDigits: 0 });
  const spoken = [[formatter.format(reading), unit].filter(Boolean).join(" "), zone?.label].filter(Boolean).join(", ");

  // Crop below whichever hangs lower, the hub or the ends of the scale, and lift the
  // label into the opening between those ends. Past 270° there's no room for one.
  const hubBottom = CENTER + HUB + 5;
  const height = n(Math.max(hubBottom, CENTER - NEEDLE.to * Math.cos((sweep / 2) * RAD) + NEEDLE.width));
  const opening = sweep > 270 ? 0 : height - hubBottom;

  return (
    <BaseMeter.Root
      data-slot="gauge"
      data-active={active ? "" : undefined}
      aria-busy={active || undefined}
      value={reading}
      min={min}
      max={max}
      getAriaValueText={() => spoken}
      className={cn("inline-flex max-w-full flex-col items-center text-center", sizes[size].root, className)}
      {...props}
    >
      <Dial
        {...{ reading, min, max, unit, size, color, zones, sweep, height, shape, active, motion }}
        format={formatter}
        tone={zone?.color ?? color}
        divisions={Math.max(0, Math.floor(divisions))}
        subdivisions={Math.max(1, Math.floor(subdivisions))}
      />
      {(label || zone?.label) && (
        <div className={cn("flex flex-col", opening > 0 && "max-w-1/2")} style={{ marginTop: `${(-opening / VIEW) * 100}%` }}>
          {label && <BaseMeter.Label className={cn("text-on-surface", sizes[size].label)}>{label}</BaseMeter.Label>}
          {zone?.label && (
            <span aria-hidden="true" className="text-body-small text-on-surface-variant">
              {zone.label}
            </span>
          )}
        </div>
      )}
    </BaseMeter.Root>
  );
}
