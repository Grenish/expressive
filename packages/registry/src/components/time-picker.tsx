"use client";

import * as React from "react";
import { flushSync } from "react-dom";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { Button } from "@/registry/components/button";
import { CENTER, RAD, RING, VIEW, at, clamp, color, facePath, handPath, mix, mod, n, shortest, sidesPath, smooth, sunPath, useSprings } from "@/registry/lib/dial";
import { Drum, PickerActions, PickerField, type PickerFieldProps, PickerIcon, PickerTitle, Segment, keyboardIcon, nothing, useLocale } from "@/registry/lib/picker";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Time pickers. <TimePicker> is a field that opens a clock in a dialog;
 * <TimeDial> is the clock on its own, for a page or a dialog of yours.
 *
 * M3's dial, made of something softer:
 *   - The face has one lobe per choice: 12 for the hours, 60 ripples for the
 *     minutes, 4 when minutes go in quarters. It bulges toward your finger.
 *   - Both hands stay on the clock. The one being set swells into a handle with
 *     as many sides as the number it points at, and bends as it swings.
 *   - The hub is a sun by day and a moon by night, so a wrong AM or PM is easy
 *     to spot. Press it to jump twelve hours.
 *   - The numbers on top roll along with the hands, and take typing directly.
 *
 * Times are 24-hour "HH:MM" strings, as in <input type="time">, so there is no
 * date or time zone to get wrong. The dial is for pointers and hidden from
 * assistive tech: the hour and minute above it are spinbuttons that do it all.
 */

type Stage = "hour" | "minute";
type HourCycle = 12 | 24;

/* ------------------------------------------------------------------ time -- */

const HALF_DAY = 12 * 60;
const DAY = 2 * HALF_DAY;

const pad = (value: number) => String(value).padStart(2, "0");

/** "09:30" → 570 minutes after midnight. Seconds are ignored. */
function parseTime(time: string | null | undefined): number | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(time ?? "");
  const minutes = match ? Number(match[1]) * 60 + Number(match[2]) : DAY;
  return minutes < DAY && Number(match![2]) < 60 ? minutes : null;
}

const formatTime = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/** Every time that can be picked. A `min` after `max` is a window that runs past midnight. */
function pickableTimes(min: string | undefined, max: string | undefined, step: number) {
  const from = parseTime(min) ?? 0;
  const to = parseTime(max) ?? DAY - 1;
  const times: number[] = [];
  for (let time = 0; time < DAY; time++) {
    if ((time % 60) % step !== 0) continue;
    if (from <= to ? time >= from && time <= to : time >= from || time <= to) times.push(time);
  }
  return times;
}

const nearest = (times: number[], target: number) =>
  times.reduce<number | undefined>((best, time) => (best === undefined || Math.abs(time - target) < Math.abs(best - target) ? time : best), undefined);

/** How dark it is: 0 by day, 1 at night, with a touch of dusk around six. Nothing settles halfway, where numbers would be hard to read. */
function darkness(time: number) {
  const hour = Math.floor(time / 60);
  return hour >= 7 && hour < 18 ? 0 : hour === 6 || hour === 18 ? 0.12 : 1;
}

function useTimeFormat(localeProp: string | undefined, hourCycle: HourCycle | undefined) {
  const locale = useLocale(localeProp);
  return React.useMemo(() => {
    const own = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions().hourCycle;
    const cycle: HourCycle = hourCycle ?? (own === "h11" || own === "h12" ? 12 : 24);
    const options = { hour: "numeric", hourCycle: cycle === 12 ? "h12" : "h23" } as const;
    const at = (time: number) => new Date(2000, 0, 1, Math.floor(time / 60), time % 60);
    const hour = new Intl.DateTimeFormat(locale, options);
    const full = new Intl.DateTimeFormat(locale, { ...options, minute: "2-digit" });
    const two = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false });
    const one = new Intl.NumberFormat(locale, { useGrouping: false });
    // Servers and browsers disagree on the space before "AM", so settle on a plain one.
    const plain = (text: string) => text.replace(/\s/g, " ");
    return {
      cycle,
      two: (value: number) => two.format(value),
      one: (value: number) => one.format(value),
      hour: (time: number) => plain(hour.format(at(time))),
      time: (time: number) => plain(full.format(at(time))),
      period: (half: number) => hour.formatToParts(at(half)).find((part) => part.type === "dayPeriod")?.value ?? (half ? "PM" : "AM"),
    };
  }, [locale, hourCycle]);
}

/** Controlled when `value` isn't undefined (null means "nothing picked"). */
function useTime(value: string | null | undefined, defaultValue: string | undefined, onChange?: (time: string | undefined) => void) {
  const [inner, setInner] = React.useState(defaultValue);
  const time = parseTime(value === undefined ? inner : value);
  const setTime = (next: number | null) => {
    if (next === time) return;
    const text = next === null ? undefined : formatTime(next);
    if (value === undefined) setInner(text);
    onChange?.(text);
  };
  return [time, setTime] as const;
}

const HUB = 22;
/** The hands float around the hub instead of touching it. */
const HAND_START = HUB + 9;

/** Four-pointed stars around the hub: angle, distance, size. */
const stars = [
  [24, 62, 5],
  [83, 74, 3.5],
  [137, 58, 4],
  [196, 72, 5],
  [251, 56, 3],
  [312, 70, 4.5],
] as const;

/* ----------------------------------------------------------------- clock -- */

interface Choice {
  value: number;
  label: string;
  /** Written on the face. The rest are ripples between the numbers. */
  shown: boolean;
  disabled: boolean;
}

interface ClockProps {
  time: number | null;
  stage: Stage;
  /** The two rings of choices, evenly spaced from the top. */
  choices: Record<Stage, Choice[]>;
  /** The number in the handle. */
  number: string;
  sky: boolean;
  intro: boolean;
  disabled?: boolean;
  onGrab: () => void;
  onPick: (value: number) => void;
  onRelease: () => void;
  onFlip?: () => void;
  motion?: MotionProp;
}

/** The dial. It keeps its own frame loop, so a swing re-renders only this. */
function Clock({ time, stage, choices, number, sky, intro, disabled, onGrab, onPick, onRelease, onFlip, motion }: ClockProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const mask = React.useId();
  /** While dragging: how far the finger is from the choice it's on, in degrees. */
  const [pull, setPull] = React.useState<number | null>(null);

  const setting = choices[stage];
  const turn = 360 / choices.hour.length;
  const [hour, minute] = time === null ? [0, 0] : [Math.floor(time / 60), time % 60];
  // The hand being set points at its number. The other one keeps clock time, between two numbers.
  const lean = (pull ?? 0) * 0.35;
  const hourAt = stage === "hour" ? mod(hour, choices.hour.length) * turn + lean : (hour % 12) * 30 + minute / 2;
  const minuteAt = minute * 6 + (stage === "minute" ? lean : 0);
  const from = intro ? 0 : undefined;

  const pose = useSprings(
    ref,
    {
      hour: { to: hourAt, from, period: 360, speed: "fast" },
      hourTail: { to: hourAt, from, period: 360 },
      minute: { to: minuteAt, from, period: 360, speed: "fast" },
      minuteTail: { to: minuteAt, from, period: 360 },
      stage: { to: stage === "hour" ? 0 : 1 },
      grip: { to: pull === null ? 0 : 1, speed: "fast" },
      set: { to: time === null ? 0 : 1, from },
      night: { to: time === null ? 0 : darkness(time), speed: "slow" },
    },
    motion,
  );

  const aim = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const angle = mod(Math.atan2(event.clientX - box.left - box.width / 2, box.top + box.height / 2 - event.clientY) / RAD, 360);
    let best: { value: number; off: number } | undefined;
    setting.forEach((choice, i) => {
      const off = shortest(angle - (i / setting.length) * 360, 360);
      if (!choice.disabled && (!best || Math.abs(off) < Math.abs(best.off))) best = { value: choice.value, off };
    });
    if (!best) return;
    setPull(clamp(best.off, -15, 15));
    onPick(best.value);
  };

  const hands = {
    hour: { tip: pose.hour, tail: pose.hourTail, active: 1 - pose.stage, rest: 62, thickness: 3.5, perNumber: turn },
    minute: { tip: pose.minute, tail: pose.minuteTail, active: pose.stage, rest: 82, thickness: 2.5, perNumber: 30 },
  };
  const setHand = hands[stage];
  // Twenty-four numbers sit closer together, so everything on them shrinks a little.
  const size = { hour: choices.hour.length > 12 ? 18 : 24, minute: 24 };

  // The sky fades, but what's drawn on it switches sides quickly, so it never matches the sky for long.
  const night = clamp(pose.night, 0, 1);
  const flip = smooth((night - 0.4) / 0.2);
  const paint = sky
    ? {
        face: `color-mix(in oklab, ${color("primary-container")}, ${mix("on-primary-fixed", "primary-container", 0.2)} ${n(night * 100)}%)`,
        ink: mix("on-primary-container", "primary-fixed", flip),
        hand: mix("on-primary-container", "primary-fixed-dim", flip),
        onHand: mix("primary-container", "on-primary-fixed", flip),
        hub: `color-mix(in oklab, ${mix("tertiary-fixed-dim", "tertiary", 0.25)}, ${color("tertiary-fixed")} ${n(flip * 100)}%)`,
      }
    : { face: color("surface-container-highest"), ink: color("on-surface"), hand: color("primary"), onHand: color("on-primary"), hub: color("primary") };

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-slot="time-dial-clock"
      data-stage={stage}
      className={cn("relative size-70 touch-none select-none rounded-full", disabled ? "pointer-events-none" : "cursor-pointer")}
      // Keep the keyboard in the hour and minute while the pointer is on the dial.
      onMouseDown={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (event.button !== 0 || (event.target as Element).closest("button")) return;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        onGrab();
        aim(event);
      }}
      onPointerMove={(event) => pull !== null && aim(event)}
      onPointerUp={() => {
        if (pull === null) return;
        setPull(null);
        onRelease();
      }}
      onPointerCancel={() => setPull(null)}
    >
      <svg viewBox={`0 0 ${VIEW} ${VIEW}`} className="pointer-events-none block size-full overflow-visible">
        <path
          data-slot="time-dial-face"
          d={facePath(
            [
              [choices.hour.length, 1 - pose.stage],
              [choices.minute.length, pose.stage],
            ],
            { bulge: pose.grip * pose.set * 8, angle: setHand.tip },
          )}
          style={{ fill: paint.face }}
        />
        {sky && night > 0.01 && (
          <g style={{ fill: color("primary-fixed") }} opacity={0.7}>
            {stars.map(([angle, distance, reach], i) => {
              const [x, y] = at(angle, distance);
              const r = reach * smooth(night * 2.4 - 0.4 - 0.2 * i);
              return <path key={angle} transform={`translate(${n(x)} ${n(y)}) scale(${n(r)})`} d="M0-1Q.12-.12 1 0Q.12.12 0 1Q-.12.12-1 0Q-.12-.12 0-1Z" />;
            })}
          </g>
        )}

        {(["hour", "minute"] as const).map((ring) => {
          const amount = clamp(hands[ring].active, 0, 1);
          if (amount < 0.01) return null;
          const handle = size[ring] * clamp(pose.set, 0, 1);
          // Hours leave outward, minutes arrive from the hub.
          const radius = RING + (1 - amount) * (ring === "hour" ? 16 : -22);
          return (
            <g key={ring} data-slot="time-dial-numbers" textAnchor="middle" className={size[ring] < 24 ? "text-label-medium" : "text-title-medium"} style={{ fill: paint.ink }}>
              {choices[ring].map((choice, i) => {
                if (!choice.shown) return null;
                const angle = (i / choices[ring].length) * 360;
                const [x, y] = at(angle, radius);
                // Numbers duck out of the handle's way.
                const distance = 2 * RING * Math.abs(Math.sin((shortest(angle - hands[ring].tip, 360) / 2) * RAD));
                const room = handle > 1 ? clamp((distance - handle + 2) / 12, 0, 1) : 1;
                return (
                  <text
                    key={choice.value}
                    data-disabled={choice.disabled ? "" : undefined}
                    dy="0.355em"
                    transform={`translate(${n(x)} ${n(y)}) scale(${n((0.6 + 0.4 * amount) * room)})`}
                    opacity={n(amount * room)}
                    className="data-disabled:[fill-opacity:var(--ex-disabled-content)]"
                  >
                    {choice.label}
                  </text>
                );
              })}
            </g>
          );
        })}

        {(stage === "hour" ? (["minute", "hour"] as const) : (["hour", "minute"] as const)).map((name) => {
          const { tip, tail, active, rest, thickness, perNumber } = hands[name];
          const swell = Math.max(0, active) * clamp(pose.set, 0, 1.2);
          const length = rest + (RING + pose.grip * 3 - rest) * swell;
          const radius = thickness + (size[name] + pose.grip * 2.5 - thickness) * swell;
          const [x, y] = at(tail, HAND_START);
          return (
            <g key={name} data-slot={`time-dial-${name}-hand`} style={{ fill: paint.hand }} opacity={n(0.3 + 0.7 * clamp(swell * 2, 0, 1))}>
              <circle cx={n(x)} cy={n(y)} r={thickness} />
              <path d={handPath(tip, tail, HAND_START, length, thickness, radius)} />
              <path d={sidesPath(at(tip, length), radius, tip / perNumber, { angle: tip, soften: pose.grip * 0.5, stretch: clamp(Math.abs(tip - tail) / 160, 0, 0.16) })} />
            </g>
          );
        })}
        {time !== null && (
          <text
            data-slot="time-dial-value"
            textAnchor="middle"
            dy="0.355em"
            transform={(([x, y]) => `translate(${n(x)} ${n(y)}) scale(${n(clamp(setHand.active, 0, 1.1))})`)(at(setHand.tip, RING + pose.grip * 3))}
            opacity={n(clamp(setHand.active * pose.set, 0, 1))}
            className={size[stage] < 24 ? "text-label-large-emphasized" : "text-title-medium-emphasized"}
            style={{ fill: paint.onHand }}
          >
            {number}
          </text>
        )}

        {sky ? (
          <>
            <mask id={mask}>
              <rect width={VIEW} height={VIEW} fill="white" />
              {/* The bite that turns the disc into a crescent slides in at dusk. */}
              <circle cx={n(CENTER + 9 + 44 * (1 - night))} cy={n(CENTER - 7 - 26 * (1 - night))} r={HUB - 5} fill="black" />
            </mask>
            <path data-slot="time-dial-hub" mask={`url(#${mask})`} d={sunPath(HUB - 2, 1 - night, pose.hour)} style={{ fill: paint.hub }} />
          </>
        ) : (
          <circle data-slot="time-dial-hub" cx={CENTER} cy={CENTER} r={6} style={{ fill: paint.hub }} />
        )}
      </svg>
      {sky && onFlip && (
        <span className="absolute inset-0 m-auto size-14">
          <button type="button" tabIndex={-1} onClick={onFlip} className="state-layer block size-full cursor-pointer rounded-full text-primary outline-none" />
        </span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------- time dial -- */

export interface TimeDialLabels {
  hour: string;
  minute: string;
  /** Names the AM/PM choice. */
  period: string;
  /** Button that swaps the dial for typing. */
  keyboard: string;
  /** Button that brings the dial back. */
  dial: string;
}

export interface TimePickerLabels extends TimeDialLabels {
  /** Button that closes the dialog and leaves the field as it was. */
  cancel: string;
  /** Button that puts the time in the field. */
  done: string;
}

const defaultLabels: TimePickerLabels = {
  hour: "Hour",
  minute: "Minute",
  period: "AM or PM",
  keyboard: "Type the time",
  dial: "Use the clock",
  cancel: "Cancel",
  done: "OK",
};

interface TimeOptions {
  /** 24-hour "HH:MM", e.g. "09:30" or "17:05". `null` means nothing picked. */
  value?: string | null;
  defaultValue?: string;
  /** Called as the time changes, while dragging too. `undefined` once cleared with Backspace. */
  onValueChange?: (time: string | undefined) => void;
  /** Earliest time, "HH:MM". Later than `max`, the window runs past midnight. */
  min?: string;
  /** Latest time, "HH:MM". */
  max?: string;
  /** Minutes between choices, e.g. 5 or 15. */
  minuteStep?: number;
  /** 12 with AM and PM, or 24. Defaults to what the locale uses. */
  hourCycle?: HourCycle;
  locale?: string;
  /** Start on the clock, or on the hour and minute alone. */
  defaultMode?: "dial" | "input";
  /** Color the dial by time of day, with the sun or moon in the middle. */
  sky?: boolean;
  /** Form field name for the hidden input. */
  name?: string;
  disabled?: boolean;
  /** Names for the parts, for translation. */
  labels?: Partial<TimeDialLabels>;
  motion?: MotionProp;
}

export interface TimeDialProps extends TimeOptions, Omit<React.ComponentProps<"div">, "defaultValue" | "children" | "onChange"> {
  /** Focus the hour when mounting, and swing the hands in from twelve. */
  autoFocus?: boolean;
  /** Called on Enter, for a dial that something can be done with. */
  onDone?: () => void;
  /** Buttons for a row under the clock, next to the one for typing: Cancel and OK in a dialog, say. */
  actions?: React.ReactNode;
}

export function TimeDial({
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  minuteStep = 1,
  hourCycle,
  locale,
  defaultMode = "dial",
  sky = true,
  name,
  disabled,
  labels: labelsProp,
  motion,
  autoFocus = false,
  onDone,
  actions,
  className,
  ...props
}: TimeDialProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const format = useTimeFormat(locale, hourCycle);
  const twelve = format.cycle === 12;
  const [time, setTime] = useTime(value, defaultValue, onValueChange);
  const [stage, setStage] = React.useState<Stage>("hour");
  const [mode, setMode] = React.useState(defaultMode);
  /** The half of the day chosen before there is a time to put it on. */
  const [plannedHalf, setPlannedHalf] = React.useState<number | null>(null);
  const [typed, setTypedState] = React.useState<string | null>(null);
  // `typed` as of right now: moving focus blurs the old segment before the next render.
  const typedNow = React.useRef<string | null>(null);
  const setTyped = (next: string | null) => {
    typedNow.current = next;
    setTypedState(next);
  };

  const inputs = { hour: React.useRef<HTMLInputElement>(null), minute: React.useRef<HTMLInputElement>(null) };
  const focus = (next: Stage) => {
    setStage(next);
    inputs[next].current?.focus({ preventScroll: true });
  };
  React.useEffect(() => {
    if (autoFocus) inputs.hour.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on mount only
  }, []);

  const step = clamp(Math.floor(minuteStep) || 1, 1, 60);
  const times = React.useMemo(() => pickableTimes(min, max, step), [min, max, step]);
  const half = !twelve ? null : time === null ? plannedHalf : time < HALF_DAY ? 0 : HALF_DAY;
  const [hour, minute] = time === null ? [null, null] : [Math.floor(time / 60), time % 60];

  /** Move to the pickable time closest to `target`, staying among the ones that pass `within` if there are any. */
  const go = (target: number, within: (time: number) => boolean) => {
    const next = nearest(times.filter(within), target) ?? nearest(times, target);
    if (next !== undefined) setTime(next);
  };
  const inHour = (h: number) => (t: number) => Math.floor(t / 60) === h;
  const inHalf = (h: number) => (t: number) => (t < HALF_DAY ? 0 : HALF_DAY) === h;
  const setHour = (next: number) => go(next * 60 + (minute ?? 0), inHour(next));
  const setMinute = (next: number) => {
    // Minutes first: put them on nine in the morning or on noon.
    const base = hour ?? Math.floor((nearest(times, plannedHalf === 0 ? 9 * 60 : HALF_DAY) ?? 0) / 60);
    go(base * 60 + next, inHour(base));
  };
  const setHalf = (next: number) => {
    if (time === null) setPlannedHalf(next);
    else go((time % HALF_DAY) + next, inHalf(next));
  };
  const halfOpen = (h: number) => times.some(inHalf(h));
  const otherHalf = time === null ? null : time < HALF_DAY ? HALF_DAY : 0;

  const open = React.useMemo(() => new Set(times.map((t) => Math.floor(t / 60))), [times]);
  /** The 24-hour hour a number on a 12-hour face stands for. */
  const hourFor = (number: number) => {
    if (!twelve) return number;
    if (half !== null) return number + half / 60;
    // Nothing picked yet, so read it as daytime: 7 to 11 in the morning, 12 to 6 in the afternoon.
    const [likely, other] = number >= 7 ? [number, number + 12] : [number + 12, number];
    return open.has(likely) ? likely : other;
  };

  const minutes = Array.from({ length: Math.ceil(60 / step) }, (_, i) => i * step);
  const fives = minutes.filter((m) => m % 5 === 0);
  const choices: Record<Stage, Choice[]> = {
    hour: Array.from({ length: format.cycle }, (_, i) => {
      const value = hourFor(i);
      return { value, label: twelve ? format.one(i || 12) : format.two(i), shown: true, disabled: !open.has(value) };
    }),
    // Spaced as on a clock, so a step that doesn't divide the hour leaves its gap at the end.
    minute: (60 % step === 0 ? minutes : Array.from({ length: 60 }, (_, i) => i)).map((m) => ({
      value: m,
      label: format.two(m),
      shown: (fives.length > 1 ? fives : minutes).includes(m),
      disabled: m % step !== 0 || (hour !== null && !times.includes(hour * 60 + m)),
    })),
  };
  // What the handle says. It can be off the step, like a current time of 09:07 with quarter hours.
  const number = stage === "minute" ? format.two(minute ?? 0) : twelve ? format.one((hour ?? 0) % 12 || 12) : format.two(hour ?? 0);

  /** Take what has been typed so far. */
  const commit = () => {
    const entry = typedNow.current;
    setTyped(null);
    if (!entry) return;
    const number = Number(entry);
    if (stage === "minute") setMinute(Math.min(number, 59));
    // "00" and "13" to "23" only make sense on a 24-hour clock, so take them that way.
    else if (!twelve || number === 0 || number > 12) setHour(Math.min(number, 23));
    else setHour(hourFor(number % 12));
  };
  const type = (text: string) => {
    const digits = text.replace(/\D/g, "");
    if (!digits) {
      // Backspace on a whole number clears the time; on a half-typed one it only drops the digit.
      if (typedNow.current === null) setTime(null);
      return setTyped(null);
    }
    const entry = digits.length > 2 ? digits.slice(2, 4) : digits;
    setTyped(entry);
    // Move on once another digit can't belong to this number.
    const last = stage === "minute" ? 5 : twelve ? 1 : 2;
    if (entry.length === 2 || Number(entry) > last) {
      commit();
      if (stage === "hour") focus("minute");
    }
  };

  const nudge = (event: React.KeyboardEvent<HTMLInputElement>) => {
    const enabled = choices[stage].filter((choice) => !choice.disabled).map((choice) => choice.value);
    const now = stage === "hour" ? hour : minute;
    const pick = stage === "hour" ? setHour : setMinute;
    const key = event.key;
    if (key === "ArrowUp") pick((now === null ? undefined : enabled.find((v) => v > now)) ?? enabled[0]!);
    else if (key === "ArrowDown") pick((now === null ? undefined : enabled.filter((v) => v < now).at(-1)) ?? enabled.at(-1)!);
    else if (key === "Home") pick(enabled[0]!);
    else if (key === "End") pick(enabled.at(-1)!);
    else if (key === "ArrowLeft") focus("hour");
    else if (key === "ArrowRight" || key === ":" || key === ".") focus("minute");
    else if (twelve && /^[ap]$/i.test(key) && !event.metaKey && !event.ctrlKey) setHalf(key.toLowerCase() === "a" ? 0 : HALF_DAY);
    else if (key === "Enter" && onDone) {
      commit();
      onDone();
    } else {
      // Escape closes the dialog and moves focus, which shouldn't take a half-typed number along.
      if (key === "Escape") setTyped(null);
      return;
    }
    event.preventDefault();
  };

  const segment = (name: Stage) => {
    const now = name === "hour" ? hour : minute;
    const shown = now === null ? null : name === "hour" && twelve ? now % 12 || 12 : now;
    return (
      <Segment
        ref={inputs[name]}
        active={stage === name}
        typed={stage === name ? typed : null}
        text={shown === null ? "" : pad(shown)}
        onType={type}
        onFocus={(event) => {
          setStage(name);
          event.currentTarget.select();
        }}
        onBlur={commit}
        onKeyDown={nudge}
        disabled={disabled}
        // On the dial, a tap on the number shouldn't bring up the on-screen keyboard. Other keyboards still type.
        inputMode={mode === "input" ? "numeric" : "none"}
        aria-label={labels[name]}
        aria-valuemin={name === "hour" && twelve ? 1 : 0}
        aria-valuemax={name === "minute" ? 59 : twelve ? 12 : 23}
        aria-valuenow={shown ?? undefined}
        aria-valuetext={time === null ? undefined : name === "hour" ? format.hour(time) : pad(minute!)}
      >
        {now === null ? (
          nothing
        ) : name === "hour" ? (
          <Drum value={twelve ? now % 12 : now} count={format.cycle} format={(v) => format.two(twelve ? v || 12 : v)} motion={motion} />
        ) : (
          <Drum value={now} count={60} format={format.two} motion={motion} />
        )}
      </Segment>
    );
  };

  const typing = mode === "input";
  return (
    <div
      role="group"
      data-slot="time-dial"
      data-mode={mode}
      data-disabled={disabled ? "" : undefined}
      data-motion={motion}
      className={cn(
        "relative flex w-fit flex-col gap-5 data-disabled:opacity-(--ex-disabled-content)",
        // On a phone held sideways, the clock goes beside the numbers and buttons instead of between them.
        actions && !typing && "[@media(max-height:30rem)_and_(min-width:40rem)]:flex-row [@media(max-height:30rem)_and_(min-width:40rem)]:items-center",
        className,
      )}
      {...props}
    >
      <div className="flex h-20 w-70 gap-2">
        {/* Hours come first in right-to-left layouts too. */}
        <div dir="ltr" className="flex min-w-0 flex-1 items-center gap-1.5">
          {segment("hour")}
          <span aria-hidden="true" className="flex flex-col gap-3 text-on-surface-variant [&>*]:size-1.5 [&>*]:rounded-full [&>*]:bg-current">
            <span />
            <span />
          </span>
          {segment("minute")}
        </div>
        {twelve && (
          <ToggleGroup
            aria-label={labels.period}
            orientation="vertical"
            disabled={disabled}
            value={half === null ? [] : [String(half)]}
            // Pressing the selected one again would leave neither, so ignore that.
            onValueChange={([next]) => next !== undefined && setHalf(Number(next))}
            className="flex w-13 shrink-0 flex-col gap-0.5"
          >
            {[0, HALF_DAY].map((option) => (
              <Toggle
                key={option}
                value={String(option)}
                disabled={!halfOpen(option)}
                className={cn(
                  "state-layer focus-ring flex-1 basis-0 cursor-pointer rounded-shape-small bg-surface-container-highest text-title-medium text-on-surface-variant first:rounded-t-shape-large last:rounded-b-shape-large",
                  "transition-[flex-grow,border-radius,background-color,color] spring-spatial-fast",
                  "data-pressed:flex-[1.35] data-pressed:rounded-shape-large-increased data-pressed:bg-tertiary-container data-pressed:text-on-tertiary-container",
                  "data-disabled:cursor-default data-disabled:text-on-surface/(--ex-disabled-content)",
                )}
              >
                {format.period(option)}
              </Toggle>
            ))}
          </ToggleGroup>
        )}
      </div>

      <div
        className={cn(
          "relative w-70 transition-[height] spring-spatial-default",
          typing ? "h-10" : actions ? "h-84 [@media(max-height:30rem)_and_(min-width:40rem)]:h-70" : "h-70",
        )}
      >
        <div className={cn("absolute inset-x-0 top-0 origin-top transition-[scale,opacity] spring-spatial-default", typing && "pointer-events-none scale-75 opacity-0")}>
          <Clock
            time={time}
            stage={stage}
            choices={choices}
            number={number}
            sky={sky}
            intro={autoFocus}
            disabled={disabled}
            onGrab={() => {
              commit();
              focus(stage);
            }}
            onPick={stage === "hour" ? setHour : setMinute}
            onRelease={() => stage === "hour" && focus("minute")}
            onFlip={otherHalf !== null && halfOpen(otherHalf) ? () => setHalf(otherHalf) : undefined}
            motion={motion}
          />
        </div>
      </div>
      {/* In the corner a round clock leaves free, or in a row below it with the actions. */}
      <div className="pointer-events-none absolute start-0 bottom-0 flex w-70 items-center justify-between [&>*]:pointer-events-auto">
        <Button
          size="icon"
          variant="standard"
          disabled={disabled}
          motion={motion}
          aria-label={typing ? labels.dial : labels.keyboard}
          onClick={() => {
            flushSync(() => setMode(typing ? "dial" : "input"));
            // Within the same press, so touch devices show their keyboard.
            focus(stage);
          }}
        >
          {typing ? <PickerIcon d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2" /> : <PickerIcon d={keyboardIcon} />}
        </Button>
        {actions && <div className="flex gap-2">{actions}</div>}
      </div>
      {name && <input type="hidden" name={name} value={time === null ? "" : formatTime(time)} disabled={disabled} />}
    </div>
  );
}

/* ----------------------------------------------------------- time picker -- */

/** The field's icon: a clock that shows the time that was picked. */
function ClockIcon({ time, motion }: { time: number; motion?: MotionProp }) {
  const ref = React.useRef<SVGSVGElement>(null);
  const { hour, minute } = useSprings(ref, { hour: { to: mod(time / 2, 360), period: 360 }, minute: { to: (time % 60) * 6, period: 360 } }, motion);
  return (
    <svg ref={ref} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-on-surface-variant group-data-invalid/picker:text-error">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 12V8.5" transform={`rotate(${n(hour)} 12 12)`} />
      <path d="M12 12V6.5" transform={`rotate(${n(minute)} 12 12)`} strokeWidth="1.5" />
    </svg>
  );
}

export interface TimePickerProps extends TimeOptions, Omit<PickerFieldProps, "name" | "disabled" | "motion"> {
  /** Called with the new time on OK. */
  onValueChange?: (time: string | undefined) => void;
  /** Names for the parts, for translation. */
  labels?: Partial<TimePickerLabels>;
  /** Formats the field text from "HH:MM". Defaults to the locale's short time ("9:30 AM"). */
  format?: (time: string) => string;
}

export function TimePicker({
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  minuteStep,
  hourCycle,
  locale,
  defaultMode,
  sky,
  labels: labelsProp,
  format,
  onOpenChange,
  ...field
}: TimePickerProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const [time, setTime] = useTime(value, defaultValue, onValueChange);
  const formatted = useTimeFormat(locale, hourCycle);
  /** The time in the dialog, which the field takes on OK. `undefined` until it's touched. */
  const [draft, setDraftState] = React.useState<number | null>();
  // `draft` as of right now: Enter takes a half-typed number and saves it in one go.
  const draftNow = React.useRef(draft);
  const setDraft = (next: number | null | undefined) => {
    draftNow.current = next;
    setDraftState(next);
  };
  const shown = draft === undefined ? time : draft;

  return (
    <PickerField
      {...field}
      slot="time-picker"
      text={time === null ? undefined : format ? format(formatTime(time)) : formatted.time(time)}
      formValue={time === null ? "" : formatTime(time)}
      // Ten past ten until there is a time, like the clocks in a shop window.
      icon={<ClockIcon time={time ?? 10 * 60 + 10} motion={field.motion} />}
      onOpenChange={(open) => {
        if (open) setDraft(undefined);
        onOpenChange?.(open);
      }}
      // Not sooner, or a canceled time would swing back while the dialog fades.
      onClosed={() => setDraft(undefined)}
    >
      {(close) => {
        const save = () => {
          if (draftNow.current !== undefined) setTime(draftNow.current);
          close();
        };
        return (
          <>
            <PickerTitle className="[@media(max-height:30rem)_and_(min-width:40rem)]:group-has-data-[mode=dial]/dialog:absolute">{field.label}</PickerTitle>
            <TimeDial
              min={min}
              max={max}
              minuteStep={minuteStep}
              hourCycle={hourCycle}
              locale={locale}
              defaultMode={defaultMode}
              sky={sky}
              labels={labels}
              motion={field.motion}
              autoFocus
              value={shown === null ? null : formatTime(shown)}
              onValueChange={(next) => setDraft(parseTime(next))}
              onDone={save}
              actions={<PickerActions cancel={labels.cancel} done={labels.done} onCancel={close} onDone={save} motion={field.motion} />}
            />
          </>
        );
      }}
    </PickerField>
  );
}
