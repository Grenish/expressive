"use client";

import * as React from "react";
import { flushSync } from "react-dom";
import { type DateRange, TZDate, dateMatchModifiers, rangeContainsModifiers } from "react-day-picker";
import { Button } from "@/registry/components/button";
import { Calendar, type CalendarProps } from "@/registry/components/calendar";
import { CENTER, RAD, RING, VIEW, at, clamp, color, facePath, handPath, mix, mod, n, shortest, sidesPath, sunPath, useSprings } from "@/registry/lib/dial";
import { Drum, PickerActions, PickerField, type PickerFieldProps, PickerIcon, PickerTitle, Segment, keyboardIcon, nothing, useLocale } from "@/registry/lib/picker";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Date pickers: a field that opens a dialog. <DatePicker> picks one date,
 * <DateRangePicker> a start and end.
 *
 * A calendar needs its grid, because weekdays are what people look for. The
 * rest is the time picker's sibling:
 *   - The day, month and year on top roll as they change, and take typing.
 *   - Months are a lap around the sun. Wind past December and the year goes with
 *     it. Years go around the same way, ten to a lap.
 *   - The face unfolds into the page the days are on: 12 lobes for the months,
 *     10 for the years, then 7 to a side, like the days of the week.
 *   - The picked day has as many sides as its month. It rolls to the day you
 *     pick, or follows your finger. Drag to paint a range, or to move its ends.
 *
 * Forms get ISO dates: "2026-10-20", or "2026-10-20/2026-10-24" for a range.
 */

export type { DateRange };

/* ----------------------------------------------------------------- dates -- */

/** Months as one running number, so they add up across years. */
const monthOf = (date: Date) => date.getFullYear() * 12 + date.getMonth();
const yearOf = (month: number) => Math.floor(month / 12);
const daysIn = (month: number) => new Date(yearOf(month), mod(month, 12) + 1, 0).getDate();
/** A day as a whole number, read in the date's own zone. */
const dayNumber = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
const sameDay = (a: Date | undefined | null, b: Date | undefined | null) => Boolean(a && b && dayNumber(a) === dayNumber(b));
const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** Controlled when `value` isn't undefined (null means "nothing picked"). */
function useControlled<T>(value: T | null | undefined, defaultValue: T | undefined, onChange?: (value: T | undefined) => void) {
  const [inner, setInner] = React.useState<T | undefined>(defaultValue);
  const current = value === undefined ? inner : (value ?? undefined);
  const set = (next: T | undefined) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [current, set] as const;
}

type Part = "day" | "month" | "year";

/** Everything the dialog writes, in the reader's language. Always on the Gregorian calendar, like the grid. */
function dateFormats(locale: string) {
  const make = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { calendar: "gregory", ...options });
  const month = make({ month: "short" });
  const longMonth = make({ month: "long" });
  const caption = make({ month: "long", year: "numeric" });
  const weekday = make({ weekday: "short" });
  const short = make({ month: "short", day: "numeric" });
  const full = make({ dateStyle: "full" });
  const number = new Intl.NumberFormat(locale, { useGrouping: false });
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const days = new Intl.NumberFormat(locale, { style: "unit", unit: "day", unitDisplay: "long" });
  const on = (value: number) => new Date(2000, value, 1);
  return {
    /** The order people write a date in. */
    order: make({ dateStyle: "short" })
      .formatToParts(on(0))
      .map((part) => part.type)
      .filter((type): type is Part => type === "day" || type === "month" || type === "year"),
    number: (value: number) => number.format(value),
    month: (index: number) => month.format(on(index)).replace(/\.$/, ""),
    longMonth: (index: number) => longMonth.format(on(index)),
    caption: (value: number) => caption.format(new Date(yearOf(value), mod(value, 12), 1)),
    weekday: (date: Date) => weekday.format(date),
    short: (date: Date) => short.format(date).replace(/\.$/, ""),
    full: (date: Date) => full.format(date),
    days: (count: number) => days.format(count),
    /** "today", "in 12 days", "3 weeks ago": in the largest unit that still says something. */
    away: (count: number) => {
      const size = Math.abs(count);
      if (size < 14) return relative.format(count, "day");
      if (size < 60) return relative.format(Math.round(count / 7), "week");
      if (size < 731) return relative.format(Math.round(count / 30.44), "month");
      // Whole years, as birthdays are counted.
      return relative.format(Math.trunc(count / 365.2425), "year");
    },
  };
}
type Formats = ReturnType<typeof dateFormats>;

/** What the calendar's own props allow, for the parts of the picker that aren't the grid. */
function useDates(calendarProps: Partial<CalendarProps> | undefined) {
  const { startMonth, endMonth, disabled, hidden, timeZone, today: todayProp } = calendarProps ?? {};
  const make = (month: number, day: number) => (timeZone ? new TZDate(yearOf(month), mod(month, 12), day, timeZone) : new Date(yearOf(month), mod(month, 12), day));
  const [now] = React.useState(() => (timeZone ? TZDate.tz(timeZone) : new Date()));

  const matchers = [disabled, hidden].flat().filter((matcher) => matcher !== undefined);
  let [first, last] = [startMonth ? monthOf(startMonth) : 12, endMonth ? monthOf(endMonth) : 9999 * 12 + 11];
  for (const matcher of matchers) {
    // "Nothing before today" also means no months before this one.
    if (typeof matcher !== "object" || matcher instanceof Date || Array.isArray(matcher)) continue;
    const [before, after] = ["before" in matcher && matcher.before, "after" in matcher && matcher.after];
    if (before && !after) first = Math.max(first, monthOf(before));
    if (after && !before) last = Math.min(last, monthOf(after));
  }
  const open = (date: Date) => monthOf(date) >= first && monthOf(date) <= last && !dateMatchModifiers(date, matchers);
  /** The closest day that can be picked, from `day` of `month`: in that month, or else in the year around it. */
  const closest = (month: number, day: number, stay = false) => {
    const wanted = Math.min(day, daysIn(month));
    for (let i = 0; i <= 366; i++) {
      for (const step of i ? [i, -i] : [0]) {
        const date = make(month, wanted + step);
        if (open(date) && (!stay || monthOf(date) === month)) return date;
      }
      if (stay && i > 31) return undefined;
    }
    return undefined;
  };
  return { first, last, open, closest, matchers, make, today: todayProp ?? now, clampMonth: (month: number) => clamp(month, first, Math.max(first, last)) };
}
type Dates = ReturnType<typeof useDates>;

/* ---------------------------------------------------------------- labels -- */

export interface DatePickerLabels {
  day: string;
  month: string;
  year: string;
  /** The ends of a range. */
  start: string;
  end: string;
  previous: string;
  next: string;
  today: string;
  /** Button that puts the calendar away and leaves the numbers to type. */
  keyboard: string;
  /** Button that brings the calendar back. */
  calendar: string;
  /** Button that closes the dialog and leaves the field as it was. */
  cancel: string;
  /** Button that puts the date in the field. */
  done: string;
}

const defaultLabels: DatePickerLabels = {
  day: "Day",
  month: "Month",
  year: "Year",
  start: "Start",
  end: "End",
  previous: "Previous",
  next: "Next",
  today: "Today",
  keyboard: "Type the date",
  calendar: "Use the calendar",
  cancel: "Cancel",
  done: "OK",
};

/* ------------------------------------------------------------------ ring -- */

const HUB = 36;
const HAND_START = HUB + 8;

interface RingProps {
  stage: Part;
  month: number;
  dates: Dates;
  format: Formats;
  labels: DatePickerLabels;
  /** Whether the days sit on the face, or on a page of their own each month. */
  page: boolean;
  onWind: (month: number) => void;
  /** Done with this ring. */
  onSettle: () => void;
  onStage: (stage: Part) => void;
  ref: React.RefObject<HTMLDivElement | null>;
  motion?: MotionProp;
}

/** Months or years on a ring around the sun, and the page the days are on. It keeps its own frame loop. */
function Ring({ stage, month, dates, format, labels, page, onWind, onSettle, onStage, ref, motion }: RingProps) {
  /** While dragging: how far the finger is from the number it's on, in degrees. */
  const [pull, setPull] = React.useState<number | null>(null);
  const year = yearOf(month);
  const decade = Math.floor(year / 10) * 10;
  const lean = (pull ?? 0) * 0.35;
  // Months stand where a clock has their number, with December on top. Years by their last digit.
  const turns = { month: 30, year: 36 };
  const spots = { month: mod(month, 12) + 1, year: mod(year, 10) };
  const aims = { month: spots.month * 30 + (stage === "month" ? lean : 0), year: spots.year * 36 + (stage === "year" ? lean : 0) };

  const pose = useSprings(
    ref,
    {
      month: { to: aims.month, period: 360, speed: "fast" },
      monthTail: { to: aims.month, period: 360 },
      year: { to: aims.year, period: 360, speed: "fast" },
      yearTail: { to: aims.year, period: 360 },
      months: { to: stage === "month" ? 1 : 0 },
      years: { to: stage === "year" ? 1 : 0 },
      grip: { to: pull === null ? 0 : 1, speed: "fast" },
    },
    motion,
  );

  const spin = (ring: "month" | "year", steps: number) => {
    const next = dates.clampMonth(month + steps * (ring === "month" ? 1 : 12));
    if (next !== month) onWind(next);
    return next;
  };
  const aim = (event: React.PointerEvent<HTMLDivElement>, first: boolean) => {
    if (stage === "day") return;
    const box = event.currentTarget.getBoundingClientRect();
    const angle = mod(Math.atan2(event.clientX - box.left - box.width / 2, box.top + box.height / 2 - event.clientY) / RAD, 360);
    const [turn, count, spot] = [turns[stage], 360 / turns[stage], spots[stage]];
    // A press goes to the month or year it's on. From there, winding past the top carries over.
    const steps = first ? (stage === "month" ? mod(Math.round(angle / turn) - 1, count) - (spot - 1) : mod(Math.round(angle / turn), count) - spot) : Math.round(shortest(angle - spot * turn, 360) / turn);
    const next = spin(stage, steps);
    const reached = stage === "month" ? (mod(next, 12) + 1) * 30 : mod(yearOf(next), 10) * 36;
    setPull(clamp(shortest(angle - reached, 360), -18, 18));
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (stage === "day") return;
    const lap = stage === "month" ? 12 : 10;
    const spot = stage === "month" ? spots.month - 1 : spots.year;
    const steps = {
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowLeft: -1,
      ArrowDown: -1,
      PageUp: lap,
      PageDown: -lap,
      Home: -spot,
      End: lap - 1 - spot,
    }[event.key];
    if (steps !== undefined) spin(stage, steps);
    else if (event.key === "Enter" || event.key === " ") onSettle();
    else if (event.key === "Escape") {
      // Back to the days first. The next Escape closes the dialog.
      event.stopPropagation();
      onStage("day");
    } else return;
    event.preventDefault();
  };

  const [months, years] = [pose.months, pose.years];
  const rings = clamp(months + years, 0, 1);
  const ink = color("on-primary-container");
  const hands = {
    month: { amount: months, tip: pose.month, tail: pose.monthTail, sides: pose.month / 30, text: format.month(mod(month, 12)) },
    year: { amount: years, tip: pose.year, tail: pose.yearTail, sides: pose.year / 36, text: format.number(year) },
  };
  const numbers = {
    month: Array.from({ length: 12 }, (_, i) => ({ text: format.month(i), angle: (i + 1) * 30, open: year * 12 + i >= dates.first && year * 12 + i <= dates.last })),
    year: Array.from({ length: 10 }, (_, i) => ({ text: format.number(decade + i), angle: i * 36, open: decade + i >= yearOf(dates.first) && decade + i <= yearOf(dates.last) })),
  };
  const sun = mix("tertiary-fixed-dim", "tertiary", 0.15);

  return (
    // Typing goes on in the numbers above while the pointer is here.
    <div inert={stage === "day"} onMouseDown={(event) => event.preventDefault()} className="absolute inset-x-0 top-0 mx-auto size-70">
      <div
        ref={ref}
        role="slider"
        data-slot="date-picker-ring"
        data-stage={stage}
        tabIndex={0}
        aria-label={stage === "year" ? labels.year : labels.month}
        aria-valuemin={stage === "year" ? yearOf(dates.first) : 1}
        aria-valuemax={stage === "year" ? yearOf(dates.last) : 12}
        aria-valuenow={stage === "year" ? year : mod(month, 12) + 1}
        aria-valuetext={stage === "year" ? String(year) : format.caption(month)}
        onKeyDown={onKeyDown}
        className="group/ring size-full cursor-pointer touch-none rounded-full outline-none select-none"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture?.(event.pointerId);
          aim(event, true);
        }}
        onPointerMove={(event) => pull !== null && aim(event, false)}
        onPointerUp={() => {
          if (pull === null) return;
          setPull(null);
          onSettle();
        }}
        onPointerCancel={() => setPull(null)}
      >
        <svg viewBox={`0 0 ${VIEW} ${VIEW}`} aria-hidden="true" className="pointer-events-none block size-full overflow-visible">
          <path
            data-slot="date-picker-face"
            d={facePath(
              [
                [12, months],
                [10, years],
                // Half a wave along, so there's a crest on every corner.
                [28, -(1 - rings)],
              ],
              { page: 1 - months - years, bulge: pose.grip * rings * 8, angle: years > months ? pose.year : pose.month },
            )}
            opacity={page ? undefined : n(rings)}
            className="fill-primary-container group-focus-visible/ring:stroke-primary group-focus-visible/ring:stroke-3"
          />
          {(["month", "year"] as const).map((ring) => {
            const { amount, tip, tail, sides, text } = hands[ring];
            const shown = clamp(amount, 0, 1);
            if (shown < 0.01) return null;
            const handle = (25 + pose.grip * 2.5) * Math.max(0, amount);
            const length = HAND_START + (RING + pose.grip * 3 - HAND_START) * Math.max(0, amount);
            const [x, y] = at(tail, HAND_START);
            const [valueX, valueY] = at(tip, length);
            // Years arrive from the sun, months from outside.
            const radius = RING + (1 - shown) * (ring === "month" ? 18 : -30);
            return (
              <g key={ring} textAnchor="middle" style={{ fill: ink }}>
                <g data-slot={`date-picker-${ring}s`} className="text-title-small">
                  {numbers[ring].map(({ text, angle, open }) => {
                    const [x, y] = at(angle, radius);
                    // The names duck out of the handle's way.
                    const distance = 2 * RING * Math.abs(Math.sin((shortest(angle - tip, 360) / 2) * RAD));
                    const room = clamp((distance - handle) / 14, 0, 1);
                    return (
                      <text key={angle} data-disabled={open ? undefined : ""} dy="0.355em" transform={`translate(${n(x)} ${n(y)}) scale(${n((0.6 + 0.4 * shown) * room)})`} opacity={n(shown * room)} className="data-disabled:[fill-opacity:var(--ex-disabled-content)]">
                        {text}
                      </text>
                    );
                  })}
                </g>
                <g opacity={n(shown)}>
                  <circle cx={n(x)} cy={n(y)} r={3} />
                  <path d={handPath(tip, tail, HAND_START, length, 3, handle)} />
                  <path d={sidesPath([valueX, valueY], handle, sides, { angle: tip, soften: pose.grip * 0.5, stretch: clamp(Math.abs(tip - tail) / 160, 0, 0.16) })} />
                  <text dy="0.355em" transform={`translate(${n(valueX)} ${n(valueY)}) scale(${n(clamp(amount, 0, 1.1))})`} className="fill-primary-container text-label-large-emphasized">
                    {text}
                  </text>
                </g>
              </g>
            );
          })}
          {/* One lap around it is a year, or ten. */}
          <g opacity={n(rings)} style={{ transformOrigin: "center", transform: `scale(${n(0.4 + 0.6 * clamp(months + years, 0, 1.1))})` }}>
            <path data-slot="date-picker-sun" d={sunPath(HUB, 1, months > years ? pose.monthTail : pose.yearTail)} style={{ fill: sun }} />
            {(
              [
                ["title-medium-emphasized", format.number(year), months],
                ["label-large-emphasized", `${format.number(decade)}–${format.number(decade + 9).slice(-2)}`, years],
              ] as const
            ).map(([type, text, amount]) => (
              <text key={type} x={CENTER} y={CENTER} dy="0.355em" textAnchor="middle" opacity={n(clamp(amount * 2 - 1, 0, 1))} className={cn("fill-on-tertiary-fixed", type === "title-medium-emphasized" ? "text-title-medium-emphasized" : "text-label-medium-emphasized")}>
                {text}
              </text>
            ))}
          </g>
        </svg>
      </div>
      {/* The sun switches between months and years. The numbers above do that from the keyboard. */}
      <span className="absolute inset-0 m-auto size-18">
        <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => onStage(stage === "month" ? "year" : "month")} className="state-layer block size-full cursor-pointer rounded-full text-on-tertiary-fixed outline-none" />
      </span>
    </div>
  );
}

/* ---------------------------------------------------------------- browse -- */

/** The page is `primary-container`, so everything on it takes the colors that go with that. */
const onPage = {
  "--ex-color-on-surface": color("on-primary-container"),
  "--ex-color-on-surface-variant": color("on-primary-container"),
  "--ex-color-primary": color("on-primary-container"),
  "--ex-color-on-primary": color("primary-container"),
  "--ex-color-secondary-container": mix("primary-container", "on-primary-container", 0.18),
  "--ex-color-on-secondary-container": color("on-primary-container"),
  "--ex-focus-ring-color": color("on-primary-container"),
} as React.CSSProperties;

interface BrowserProps {
  label: string;
  /** What the choice comes to, e.g. "Tue, in 12 days". */
  summary: string;
  /** The date on top, in parts or as two ends. */
  children: React.ReactNode;
  stage: Part;
  onStage: (stage: Part) => void;
  /** The (first) month on show. */
  month: number;
  /** Shows another month. */
  onMonth: (month: number) => void;
  /** Turns the date itself to another month, if there is one. */
  onWind: (month: number) => void;
  onSettle: () => void;
  onToday?: () => void;
  /** Follows a drag across the days: where it began, where it is, and whether it's over. */
  onDrag: (from: Date, to: Date, over: boolean) => void;
  /** The selection, for the calendar. */
  selection: object;
  dates: Dates;
  format: Formats;
  locale: string;
  labels: DatePickerLabels;
  calendarProps?: Partial<CalendarProps>;
  typing?: boolean;
  /** What's at the bottom start, across from the actions. */
  corner?: React.ReactNode;
  actions: React.ReactNode;
  motion?: MotionProp;
  onKeyDown?: (event: React.KeyboardEvent) => void;
}

/** The dialog's contents: the date on top, a month to go through, and the days or a ring. */
function Browser({ label, summary, children, stage, onStage, month, onMonth, onWind, onSettle, onToday, onDrag, selection, dates, format, locale, labels, calendarProps, typing = false, corner, actions, motion, onKeyDown }: BrowserProps) {
  const ring = React.useRef<HTMLDivElement>(null);
  const caption = React.useRef<HTMLButtonElement>(null);
  const months = calendarProps?.numberOfMonths ?? 1;
  const year = yearOf(month);
  const decade = Math.floor(year / 10) * 10;

  const step = stage === "day" ? (calendarProps?.pagedNavigation ? months : 1) : stage === "month" ? 12 : 120;
  const page = (direction: number) => {
    const next = dates.clampMonth(month + direction * step);
    if (stage === "day") onMonth(next);
    else onWind(next);
  };

  /** From the keyboard, back to the button that opened the ring. It can't keep focus once it's put away. */
  const leaveRing = () => {
    if (ring.current?.contains(document.activeElement)) caption.current?.focus({ preventScroll: true });
  };

  /** The arrows keep focus when they run into the first or last month. */
  const arrow = { size: "icon", variant: "standard", motion, focusableWhenDisabled: true, className: "data-disabled:text-on-surface/(--ex-disabled-content)" } as const;

  /* Dragging across the days. */
  const drag = React.useRef<{ from: Date; at: Date; moved: boolean } | null>(null);
  const dayAt = (x: number, y: number) => {
    const cell = document.elementFromPoint?.(x, y)?.closest<HTMLElement>("[data-day]");
    if (!cell?.querySelector("button") || !cell.closest("[data-slot=date-picker-days]")) return undefined;
    const [y4, m2, d2] = cell.dataset.day!.split("-").map(Number) as [number, number, number];
    const date = dates.make(y4 * 12 + m2 - 1, d2);
    return dates.open(date) ? date : undefined;
  };
  // The press that ends a drag on the day it's over isn't another pick.
  const dragged = React.useRef(false);

  const localized = !calendarProps?.locale && !locale.startsWith("en");
  const own = localized ? gridLocale(locale) : undefined;

  return (
    <div
      data-slot="date-picker-panel"
      data-mode={typing ? "input" : "dial"}
      onKeyDown={onKeyDown}
      className="relative flex w-fit min-w-70 flex-col gap-4 [@media(max-height:30rem)_and_(min-width:40rem)]:data-[mode=dial]:flex-row [@media(max-height:30rem)_and_(min-width:40rem)]:data-[mode=dial]:gap-6"
    >
      <div className="flex min-w-70 flex-col gap-4 [@media(max-height:30rem)_and_(min-width:40rem)]:w-70">
        <div className="flex items-baseline justify-between gap-4">
          <PickerTitle>{label}</PickerTitle>
          <span aria-live="polite" className="text-label-large text-primary first-letter:uppercase">
            {summary}
          </span>
        </div>
        {children}
        {!typing && (
          <div className="flex items-center justify-between">
            <button
              ref={caption}
              type="button"
              aria-expanded={stage !== "day"}
              onClick={() => {
                flushSync(() => onStage(stage === "day" ? "month" : "day"));
                if (stage === "day") ring.current?.focus({ preventScroll: true });
              }}
              className="state-layer focus-ring -ms-3 inline-flex h-10 min-w-0 cursor-pointer items-center gap-1 rounded-shape-full ps-3 pe-2 text-title-small text-on-surface-variant"
            >
              <span key={stage === "year" ? decade : month} className="animate-fade-in truncate">
                {stage === "year" ? `${format.number(decade)} – ${format.number(decade + 9)}` : format.caption(month)}
              </span>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className={cn("size-5 shrink-0 transition-transform spring-spatial-fast", stage !== "day" && "rotate-180")}>
                <path d="m12 15-5-5 1.4-1.4 3.6 3.6 3.6-3.6L17 10Z" />
              </svg>
            </button>
            <div className="-me-2 flex shrink-0">
              <Button {...arrow} aria-label={labels.previous} disabled={month <= dates.first} onClick={() => page(-1)}>
                <PickerIcon d="m14.5 6-6 6 6 6" className="rtl:-scale-x-100" />
              </Button>
              <Button size="icon" variant="standard" motion={motion} aria-label={labels.today} title={labels.today} disabled={!onToday} onClick={onToday}>
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d={sidesPath([12, 12], 8, dates.today.getMonth() + 1)} />
                  <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
                </svg>
              </Button>
              <Button {...arrow} aria-label={labels.next} disabled={month >= dates.last} onClick={() => page(1)}>
                <PickerIcon d="m9.5 6 6 6-6 6" className="rtl:-scale-x-100" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <div
        className={cn(
          "relative min-w-70 transition-[height] spring-spatial-default",
          typing ? "h-10" : months > 1 ? "pb-14" : "h-86 [@media(max-height:30rem)_and_(min-width:40rem)]:h-70",
        )}
      >
        <div inert={typing} className={cn("relative origin-top transition-[scale,opacity] spring-spatial-default", typing && "scale-75 opacity-0")}>
          <Ring
            ref={ring}
            stage={stage}
            month={month}
            dates={dates}
            format={format}
            labels={labels}
            page={months === 1}
            onWind={onWind}
            onSettle={() => {
              if (stage === "month") leaveRing();
              onSettle();
            }}
            onStage={(next) => {
              if (next === "day") leaveRing();
              onStage(next);
            }}
            motion={motion}
          />
          <div
            data-slot="date-picker-days"
            inert={stage !== "day"}
            className={cn("relative w-fit touch-none transition-[scale,opacity] select-none spring-spatial-default", stage !== "day" && "scale-75 opacity-0")}
            style={onPage}
            onPointerDown={(event) => {
              dragged.current = false;
              const day = event.button === 0 ? dayAt(event.clientX, event.clientY) : undefined;
              drag.current = day ? { from: day, at: day, moved: false } : null;
            }}
            onPointerMove={(event) => {
              const now = drag.current;
              const day = now && event.buttons ? dayAt(event.clientX, event.clientY) : undefined;
              if (!now || !day || sameDay(day, now.at)) return;
              // Keep following outside the calendar. This also keeps the days from taking the end of a drag for a click.
              if (!now.moved) event.currentTarget.setPointerCapture?.(event.pointerId);
              Object.assign(now, { at: day, moved: true });
              onDrag(now.from, day, false);
            }}
            onPointerUp={() => {
              if (drag.current?.moved) {
                dragged.current = true;
                onDrag(drag.current.from, drag.current.at, true);
              }
              drag.current = null;
            }}
            onPointerCancel={() => (drag.current = null)}
            onClickCapture={(event) => {
              if (dragged.current) event.stopPropagation();
              dragged.current = false;
            }}
          >
            <Calendar
              autoFocus
              fixedWeeks
              // Side by side, the days around a month would be there twice.
              showOutsideDays={months === 1}
              {...(own as object)}
              {...(calendarProps as object)}
              {...(selection as { mode: "single" })}
              yearPicker={false}
              hideNavigation
              month={dates.make(month, 1)}
              onMonthChange={(next) => onMonth(monthOf(next))}
              classNames={{
                // The month's name is above, unless there are several.
                month_caption: months > 1 || calendarProps?.captionLayout ? "flex h-10 items-center justify-center" : "hidden",
                // Dragging picks days, so a phone couldn't scroll past the first month. It shows one at a time.
                month: cn("flex flex-col", months > 1 && "isolate rounded-shape-extra-large bg-primary-container p-2 max-sm:not-first:hidden"),
                ...calendarProps?.classNames,
              }}
            />
          </div>
        </div>
      </div>
      <div className="pointer-events-none absolute start-0 bottom-0 flex w-full items-center justify-between [&>*]:pointer-events-auto [@media(max-height:30rem)_and_(min-width:40rem)]:w-70">
        {corner ?? <span />}
        <div className="flex gap-2">{actions}</div>
      </div>
    </div>
  );
}

/** Weekday initials, the first day of the week and spoken dates in the reader's language, without a date-fns locale. */
function gridLocale(locale: string): Partial<CalendarProps> {
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
  const long = new Intl.DateTimeFormat(locale, { weekday: "long" });
  const full = new Intl.DateTimeFormat(locale, { calendar: "gregory", dateStyle: "full" });
  const number = new Intl.NumberFormat(locale);
  const info = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
  const firstDay = (info.getWeekInfo?.() ?? info.weekInfo)?.firstDay;
  return {
    formatters: { formatWeekdayName: (date) => weekday.format(date), formatDay: (date) => number.format(date.getDate()) },
    labels: { labelDayButton: (date) => full.format(date), labelWeekday: (date) => long.format(date) },
    ...(firstDay !== undefined && { weekStartsOn: (firstDay % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6 }),
  };
}

interface PanelProps<T> {
  label: string;
  value: T | undefined;
  onSave: (value: T | undefined) => void;
  onCancel: () => void;
  locale: string;
  calendarProps?: Partial<CalendarProps>;
  labels: DatePickerLabels;
  motion?: MotionProp;
}

/** A value that events later in the same press can already read. */
function useLatest<T extends object>(initial: () => T) {
  const [value, setValue] = React.useState(initial);
  const now = React.useRef(value);
  const update = (patch: Partial<T>) => {
    now.current = { ...now.current, ...patch };
    setValue(now.current);
  };
  return [value, now, update] as const;
}

const startMonthOf = (date: Date | undefined, dates: Dates, calendarProps: Partial<CalendarProps> | undefined) =>
  dates.clampMonth(monthOf(date ?? calendarProps?.month ?? calendarProps?.defaultMonth ?? dates.today));

/* ------------------------------------------------------------ one date -- */

function DatePanel({ label, value, onSave, onCancel, locale, calendarProps, labels, motion }: PanelProps<Date>) {
  const format = React.useMemo(() => dateFormats(locale), [locale]);
  const dates = useDates(calendarProps);
  const [{ date, month }, now, update] = useLatest<{ date: Date | undefined; month: number }>(() => ({ date: value, month: startMonthOf(value, dates, calendarProps) }));
  const [stage, setStage] = React.useState<Part>("day");
  const [typing, setTyping] = React.useState(false);
  const [typed, setTypedState] = React.useState<string | null>(null);
  // `typed` as of right now: moving focus blurs the old part before the next render.
  const typedNow = React.useRef<string | null>(null);
  const setTyped = (next: string | null) => {
    typedNow.current = next;
    setTypedState(next);
  };
  /** The day of the month that was asked for, so going through February doesn't turn the 31st into the 28th for good. */
  const wanted = React.useRef(value?.getDate() ?? 1);

  const inputs = { day: React.useRef<HTMLInputElement>(null), month: React.useRef<HTMLInputElement>(null), year: React.useRef<HTMLInputElement>(null) };
  /** The month the numbers on top are about, which paging through the calendar leaves alone. */
  const ownMonth = () => (now.current.date ? monthOf(now.current.date) : now.current.month);
  const show = (part: Part) => {
    setStage(part);
    update({ month: ownMonth() });
  };
  const focus = (part: Part) => {
    show(part);
    inputs[part].current?.focus({ preventScroll: true });
  };

  /** On from the ring. If the numbers have focus, it goes along to the next one. */
  const go = (part: Part) => (Object.values(inputs).some((input) => input.current === document.activeElement) ? focus(part) : setStage(part));

  const pick = (next: Date | undefined, follow = true) => {
    if (next) wanted.current = next.getDate();
    update({ date: next, ...(next && follow && { month: monthOf(next) }) });
  };
  /** Take the date along to another month. */
  const wind = (next: number) => {
    const target = dates.clampMonth(next);
    const moved = now.current.date && dates.closest(target, wanted.current, true);
    update({ month: target, ...(moved && { date: moved }) });
  };
  const pickDay = (day: number) => {
    const next = dates.closest(ownMonth(), Math.max(1, day));
    if (!next) return;
    pick(next);
    wanted.current = Math.max(1, day);
  };

  const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase(locale);
  const monthsLike = (text: string) =>
    Array.from({ length: 12 }, (_, i) => i).filter((i) => [format.month(i), format.longMonth(i)].some((name) => plain(name).startsWith(plain(text))));

  /** Take what has been typed so far. */
  const commit = (part: Part = stage) => {
    const entry = typedNow.current;
    setTyped(null);
    if (!entry) return;
    const number = Number(entry);
    if (part === "day") pickDay(number);
    else if (part === "month") {
      const index = Number.isNaN(number) ? monthsLike(entry)[0]! : clamp(number, 1, 12) - 1;
      wind(yearOf(ownMonth()) * 12 + index);
    } else {
      // "26" is this century, "87" the last one.
      const century = Math.floor(dates.today.getFullYear() / 100) * 100;
      const year = entry.length > 2 ? number : number + century - (number + century > dates.today.getFullYear() + 25 ? 100 : 0);
      wind(year * 12 + mod(ownMonth(), 12));
    }
  };
  const type = (part: Part, text: string) => {
    const entry = part === "month" && /\p{L}/u.test(text) ? text.replace(/[^\p{L}\p{M}]/gu, "") : text.replace(/\D/g, "");
    if (!entry) {
      // Backspace on a whole number clears the date; on a half-typed one it only drops what was typed.
      if (typedNow.current === null) pick(undefined);
      return setTyped(null);
    }
    const letters = part === "month" && /\p{L}/u.test(entry);
    const matches = letters ? monthsLike(entry) : [];
    if (letters && !matches.length) return setTyped(typedNow.current);
    setTyped(entry);
    // Move on once nothing more can belong to this part.
    const full = letters ? matches.length === 1 : part === "year" ? entry.length >= 4 : entry.length > 1 || Number(entry) > (part === "day" ? 3 : 1);
    if (!full) return show(part);
    commit(part);
    const next = format.order[format.order.indexOf(part) + 1];
    if (next) focus(next);
    else show("day");
  };

  const save = () => onSave(now.current.date);
  const nudge = (part: Part, event: React.KeyboardEvent<HTMLInputElement>) => {
    const { key } = event;
    const own = ownMonth();
    const around = (step: number) => {
      const target = format.order[format.order.indexOf(part) + step];
      if (target) focus(target);
    };
    if (key === "ArrowUp" || key === "ArrowDown") {
      const step = key === "ArrowUp" ? 1 : -1;
      if (part !== "day") wind(own + step * (part === "year" ? 12 : 1));
      else if (!now.current.date) pickDay(own === monthOf(dates.today) ? dates.today.getDate() : 1);
      else {
        // Days carry over into the next month, and skip the ones that can't be picked.
        const [m, d] = [own, now.current.date.getDate()];
        for (let i = 1; i <= 366; i++) {
          const next = dates.make(m, d + i * step);
          if (dates.open(next)) {
            pick(next);
            break;
          }
        }
      }
    } else if (key === "Home" || key === "End") {
      if (part === "day") pickDay(key === "Home" ? 1 : daysIn(own));
      else if (part === "month") wind(yearOf(own) * 12 + (key === "Home" ? 0 : 11));
      else return;
    } else if (key === "ArrowLeft" || key === "ArrowRight") around((key === "ArrowLeft") === (getComputedStyle(event.currentTarget).direction === "rtl") ? 1 : -1);
    else if (key.length === 1 && " /.-".includes(key)) around(1);
    else if (key === "Enter") {
      commit(part);
      save();
    } else {
      // Escape closes the dialog and moves focus, which shouldn't take a half-typed number along.
      if (key === "Escape") setTyped(null);
      return;
    }
    event.preventDefault();
  };

  const shownMonth = date ? monthOf(date) : month;
  const parts: Record<Part, { value: number | null; text: string; spoken?: string; min: number; max: number; drum: React.ReactNode; box: string }> = {
    day: {
      value: date ? date.getDate() : null,
      text: date ? String(date.getDate()) : "",
      spoken: date && format.full(date),
      min: 1,
      max: daysIn(shownMonth),
      drum: date ? <Drum value={date.getDate() - 1} count={daysIn(shownMonth)} format={(v) => format.number(v + 1)} motion={motion} /> : nothing,
      box: "flex-1 data-active:flex-[1.3]",
    },
    month: {
      value: mod(shownMonth, 12) + 1,
      text: format.month(mod(shownMonth, 12)),
      spoken: format.longMonth(mod(shownMonth, 12)),
      min: 1,
      max: 12,
      drum: <Drum value={mod(shownMonth, 12)} count={12} format={format.month} motion={motion} />,
      box: "flex-[1.25] data-active:flex-[1.55]",
    },
    year: {
      value: yearOf(shownMonth),
      text: String(yearOf(shownMonth)),
      min: yearOf(dates.first),
      max: yearOf(dates.last),
      drum: <Drum value={yearOf(shownMonth)} count={10_000} format={format.number} motion={motion} />,
      box: "flex-[1.4] data-active:flex-[1.7]",
    },
  };

  return (
    <Browser
      label={label}
      summary={date ? `${format.weekday(date)}, ${format.away(dayNumber(date) - dayNumber(dates.today))}` : ""}
      stage={stage}
      onStage={go}
      month={month}
      onMonth={(next) => update({ month: next })}
      onWind={wind}
      // Year, then month, then day.
      onSettle={() => go(stage === "year" ? "month" : "day")}
      onToday={dates.open(dates.today) ? () => (pick(dates.today), setStage("day")) : undefined}
      // The month stays put under the finger, even on a day that belongs to the next one.
      onDrag={(_, to, over) => pick(to, over)}
      selection={{
        mode: "single",
        selected: date,
        // Picking the picked day again is OK.
        onSelect: (_: unknown, picked: Date) => (sameDay(picked, now.current.date) ? save() : pick(picked)),
      }}
      dates={dates}
      format={format}
      locale={locale}
      labels={labels}
      calendarProps={calendarProps}
      typing={typing}
      motion={motion}
      onKeyDown={(event) => {
        // Start typing anywhere, and it goes where a date starts.
        if (/^\d$/.test(event.key) && !(event.target instanceof HTMLInputElement) && !event.metaKey && !event.ctrlKey && !event.altKey) focus(format.order[0]!);
      }}
      corner={
        <Button
          size="icon"
          variant="standard"
          motion={motion}
          aria-label={typing ? labels.calendar : labels.keyboard}
          onClick={() => {
            flushSync(() => setTyping(!typing));
            // Within the same press, so touch devices show their keyboard.
            if (typing) show("day");
            else focus(format.order[0]!);
          }}
        >
          <PickerIcon d={typing ? "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM8 3v4M16 3v4M3 11h18" : keyboardIcon} />
        </Button>
      }
      actions={<PickerActions cancel={labels.cancel} done={labels.done} onCancel={onCancel} onDone={save} motion={motion} />}
    >
      <div role="group" aria-label={label} className="flex h-16 gap-1.5">
        {format.order.map((part) => {
          const { value, text, spoken, min, max, drum, box } = parts[part];
          return (
            <Segment
              key={part}
              ref={inputs[part]}
              active={stage === part}
              typed={stage === part ? typed : null}
              text={text}
              accepts={part === "month" ? /[\d\p{L}]/u : undefined}
              onType={(next) => type(part, next)}
              onFocus={(event) => {
                show(part);
                event.currentTarget.select();
              }}
              // It can have focus while another part shows, after the last number was typed.
              onClick={(event) => {
                show(part);
                event.currentTarget.select();
              }}
              onBlur={() => commit(part)}
              onKeyDown={(event) => nudge(part, event)}
              // By the calendar, a tap on a number shouldn't bring up the on-screen keyboard. Other keyboards still type.
              inputMode={typing ? "numeric" : "none"}
              aria-label={labels[part]}
              aria-valuemin={min}
              aria-valuemax={max}
              aria-valuenow={value ?? undefined}
              aria-valuetext={spoken}
              boxClassName={cn("text-headline-large-emphasized [--ex-control-height:4rem]", box)}
            >
              {drum}
            </Segment>
          );
        })}
      </div>
    </Browser>
  );
}

/* -------------------------------------------------------------- a range -- */

type End = "from" | "to";

function RangePanel({ label, value, onSave, onCancel, locale, calendarProps, labels, motion }: PanelProps<DateRange>) {
  const format = React.useMemo(() => dateFormats(locale), [locale]);
  const dates = useDates(calendarProps);
  const [{ range, month, end }, now, update] = useLatest<{ range: Partial<DateRange>; month: number; end: End }>(() => ({
    range: value ?? {},
    month: startMonthOf(value?.from, dates, calendarProps),
    /** The end that the next pick sets. */
    end: value?.from && !value.to ? "to" : "from",
  }));
  const [stage, setStage] = React.useState<Part>("day");
  const { min = 0, max = 0, excludeDisabled } = (calendarProps ?? {}) as { min?: number; max?: number; excludeDisabled?: boolean };

  const allowed = ({ from, to }: { from: Date; to: Date }) => {
    const length = dayNumber(to) - dayNumber(from);
    return !(max > 0 && length > max) && !(min > 1 && length < min) && !(excludeDisabled && dates.matchers.length && rangeContainsModifiers({ from, to }, dates.matchers));
  };
  const between = (a: Date, b: Date) => (dayNumber(a) <= dayNumber(b) ? { from: a, to: b } : { from: b, to: a });

  const pick = (picked: Date) => {
    const { range, end } = now.current;
    const other = end === "from" ? range.to : range.from;
    // Moving the start past the end begins a new range. Picking the end before the start turns them around.
    const next = other && (end === "to" || dayNumber(picked) <= dayNumber(other)) ? between(picked, other) : undefined;
    if (next && allowed(next)) update({ range: next, end: end === "from" ? "to" : "from" });
    else update({ range: { from: picked, to: undefined }, end: "to" });
  };

  /** The end that stays while a drag moves the other one. */
  const anchor = React.useRef<Date | null>(null);
  const onDrag = (began: Date, to: Date, over: boolean) => {
    const { from: start, to: last } = now.current.range;
    anchor.current ??= last && sameDay(began, start) ? last : start && last && sameDay(began, last) ? start : began;
    const next = between(anchor.current, to);
    if (sameDay(next.from, next.to)) update({ range: { from: next.from, to: undefined }, end: "to" });
    else if (allowed(next)) update({ range: next, end: "from" });
    if (over) anchor.current = null;
  };

  const { from, to } = range;
  const length = from ? dayNumber(to ?? from) - dayNumber(from) : 0;
  const complete = from && (to || min <= 1);

  return (
    <Browser
      label={label}
      summary={from ? format.days(length + 1) : ""}
      stage={stage}
      onStage={setStage}
      month={month}
      onMonth={(next) => update({ month: next })}
      onWind={(next) => update({ month: dates.clampMonth(next) })}
      onSettle={() => setStage(stage === "year" ? "month" : "day")}
      onToday={() => (update({ month: dates.clampMonth(monthOf(dates.today)) }), setStage("day"))}
      onDrag={onDrag}
      selection={{ mode: "range", selected: from ? { from, to } : undefined, onSelect: (_: unknown, picked: Date) => pick(picked) }}
      dates={dates}
      format={format}
      locale={locale}
      labels={labels}
      calendarProps={calendarProps}
      motion={motion}
      actions={<PickerActions cancel={labels.cancel} done={labels.done} disabled={Boolean(from) && !complete} onCancel={onCancel} onDone={() => onSave(from && { from, to: to ?? from })} motion={motion} />}
    >
      <div role="group" aria-label={label} className="flex h-16 gap-0.5">
        {(["from", "to"] as const).map((name) => {
          const date = range[name];
          const title = name === "from" ? labels.start : labels.end;
          return (
            <button
              key={name}
              type="button"
              data-slot="date-picker-end"
              aria-pressed={end === name}
              aria-label={date ? `${title}: ${format.full(date)}` : title}
              onClick={() => {
                update({ end: name, ...(date && { month: dates.clampMonth(monthOf(date)) }) });
                setStage("day");
              }}
              className={cn(
                "state-layer focus-ring flex min-w-0 flex-1 basis-0 cursor-pointer flex-col items-center justify-center rounded-shape-small px-2 [--ex-control-height:4rem] first:rounded-s-shape-large last:rounded-e-shape-large",
                "bg-surface-container-highest text-on-surface transition-[flex-grow,border-radius,background-color,color] spring-spatial-fast",
                "aria-pressed:flex-[1.25] aria-pressed:rounded-pill aria-pressed:bg-primary-container aria-pressed:text-on-primary-container",
              )}
            >
              <span className="text-label-medium opacity-80">{date ? format.weekday(date) : title}</span>
              <span key={date && iso(date)} className="max-w-full animate-fade-in truncate text-title-large-emphasized tabular-nums">
                {date ? format.short(date) : nothing}
              </span>
            </button>
          );
        })}
      </div>
    </Browser>
  );
}

/* --------------------------------------------------------------- fields -- */

/** The field's icon: a calendar that shows the day, or the days, that were picked. */
function DateIcon({ from, to, format }: { from?: Date; to?: Date; format: (value: number) => string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-on-surface-variant group-data-invalid/picker:text-error">
      <path strokeLinejoin="round" d="M7 5h10a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4ZM8 3v3M16 3v3" />
      {!from ? (
        <path d="M8 11h.01M12 11h.01M16 11h.01M8 15.5h.01M12 15.5h.01" strokeWidth="2.4" />
      ) : to && !sameDay(from, to) ? (
        <path d="M8 13.5h8" strokeWidth="5" />
      ) : (
        <text key={from.getDate()} x="12" y="13.7" dy="0.355em" textAnchor="middle" stroke="none" fill="currentColor" className="animate-fade-in text-[10px] font-bold">
          {format(from.getDate())}
        </text>
      )}
    </svg>
  );
}

interface DateFieldProps extends PickerFieldProps {
  /** Locale for the field and the dialog. Defaults to the reader's own. */
  locale?: string;
  /** Extra props for the calendar: `disabled` dates, `startMonth`, `endMonth`, `locale`, `numberOfMonths`… */
  calendarProps?: Partial<CalendarProps>;
  /** Text and accessible names, for translation. */
  labels?: Partial<DatePickerLabels>;
}

export interface DatePickerProps extends DateFieldProps {
  value?: Date | null;
  defaultValue?: Date;
  /** Called with the new date on OK. */
  onValueChange?: (date: Date | undefined) => void;
  /** Formats the date in the field. Defaults to the locale's medium date style ("Oct 20, 2026"). */
  format?: (date: Date) => string;
}

/** What both fields need: the locale, all labels, and a fresh dialog each time it opens. */
function useDateField({ locale: localeProp, calendarProps, labels, onOpenChange }: DateFieldProps) {
  const locale = useLocale(localeProp ?? calendarProps?.locale?.code);
  const [opened, setOpened] = React.useState(0);
  return {
    locale,
    medium: React.useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: "medium" }), [locale]),
    number: (value: number) => new Intl.NumberFormat(locale).format(value),
    panel: { key: opened, props: { locale, calendarProps, labels: { ...defaultLabels, ...labels } } },
    onOpenChange: (open: boolean) => {
      if (open) setOpened(opened + 1);
      onOpenChange?.(open);
    },
  };
}

export function DatePicker({ value, defaultValue, onValueChange, format, locale, calendarProps, labels, onOpenChange, ...field }: DatePickerProps) {
  const [date, setDate] = useControlled(value, defaultValue, onValueChange);
  const { medium, number, panel, ...shared } = useDateField({ label: field.label, locale, calendarProps, labels, onOpenChange });
  return (
    <PickerField
      {...field}
      slot="date-picker"
      text={date && (format ? format(date) : medium.format(date))}
      formValue={date ? iso(date) : ""}
      icon={<DateIcon from={date} format={number} />}
      onOpenChange={shared.onOpenChange}
    >
      {(close) => (
        <DatePanel
          key={panel.key}
          {...panel.props}
          label={field.label}
          value={date}
          onSave={(next) => {
            if (!sameDay(next, date) && (next || date)) setDate(next);
            close();
          }}
          onCancel={close}
          motion={field.motion}
        />
      )}
    </PickerField>
  );
}

export interface DateRangePickerProps extends DateFieldProps {
  value?: DateRange | null;
  defaultValue?: DateRange;
  /** Called with both ends on OK. One day on its own is a range that starts and ends on it. */
  onValueChange?: (range: DateRange | undefined) => void;
  /** Formats the range in the field. Defaults to the locale's range format ("Oct 20 – 24, 2026"). */
  format?: (range: DateRange) => string;
}

export function DateRangePicker({ value, defaultValue, onValueChange, format, locale, calendarProps, labels, onOpenChange, ...field }: DateRangePickerProps) {
  const [range, setRange] = useControlled(value, defaultValue, onValueChange);
  const { medium, number, panel, ...shared } = useDateField({ label: field.label, locale, calendarProps, labels, onOpenChange });
  let text: string | undefined;
  if (range?.from) text = format ? format(range) : range.to ? medium.formatRange(range.from, range.to) : `${medium.format(range.from)} –`;
  return (
    <PickerField
      {...field}
      slot="date-range-picker"
      text={text}
      formValue={range?.from && range.to ? `${iso(range.from)}/${iso(range.to)}` : ""}
      icon={<DateIcon from={range?.from} to={range?.to} format={number} />}
      onOpenChange={shared.onOpenChange}
    >
      {(close) => (
        <RangePanel
          key={panel.key}
          {...panel.props}
          label={field.label}
          value={range}
          onSave={(next) => {
            if (!(sameDay(next?.from, range?.from) && sameDay(next?.to, range?.to)) && (next || range)) setRange(next);
            close();
          }}
          onCancel={close}
          motion={field.motion}
        />
      )}
    </PickerField>
  );
}
