"use client";

import * as React from "react";
import { getSpring } from "@/registry/tokens/motion";
import { type SpringState, springSettled, stepSpring } from "@/registry/lib/spring";
import { resolveScheme, useComposedRef } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";

/*
 * A number that rolls to its next value, digit by digit, like the counter on an
 * old odometer. It takes its size and color from the text around it:
 *   <p className="text-display-small"><RollingNumber value={price} format={{ style: "currency", currency: "USD" }} /></p>
 *
 * Every place has a spring of its own, a little heavier the bigger the place, so
 * the digits land one after another. Change the value halfway and they keep
 * their speed. Places that appear or disappear (999 to 1,000) open and close.
 * Screen readers get the plain number, and at rest so does everyone else.
 */

export interface RollingNumberProps extends Omit<React.ComponentProps<"span">, "children"> {
  value: number;
  /** How to print it: currency, percent, units, decimals. Takes the options of `Intl.NumberFormat`. */
  format?: Intl.NumberFormatOptions;
  /** Defaults to the reader's own locale. */
  locale?: string;
  /** Which way the digits roll. `auto` rolls up when the number grows and down when it shrinks. */
  trend?: "auto" | "up" | "down";
  /** Rolls up from here the first time it scrolls into view. */
  startFrom?: number;
  motion?: MotionProp;
}

interface Cell {
  /** The place it stands for, so a digit keeps its column when the number grows. */
  key: string;
  text: string;
  /** 0–9 for digits, which roll. Everything else opens and closes. */
  digit?: number;
  /** How far from the right a digit is. Bigger places are heavier. */
  weight: number;
  leaving?: boolean;
}

/** Before the number, the number, and after it. Only the middle always reads left to right. */
type Scene = Record<"before" | "number" | "after", Cell[]>;
const sides = ["before", "number", "after"] as const;

/** Splits a formatted number into places. */
function layOut(formatter: Intl.NumberFormat, digits: string[], value: number): Scene {
  const scene: Scene = { before: [], number: [], after: [] };
  const parts = formatter.formatToParts(value);
  const places = parts.reduce((sum, part) => sum + (part.type === "integer" ? [...part.value].length : 0), 0);
  const decimals = parts.reduce((sum, part) => sum + (part.type === "fraction" ? [...part.value].length : 0), 0);
  let place = places;
  let decimal = 0;
  for (const { type, value: text } of parts) {
    if (type === "integer" || type === "fraction") {
      for (const char of text) {
        const whole = type === "integer";
        const power = whole ? --place : -++decimal;
        scene.number.push({ key: `digit${power}`, text: char, digit: Math.max(digits.indexOf(char), 0), weight: whole ? power + decimals : decimals + power });
      }
    } else if (type === "group" || type === "decimal") {
      scene.number.push({ key: `${type}${type === "group" ? place : ""}`, text, weight: 0 });
    } else if (type === "minusSign" || type === "plusSign") {
      (place === places ? scene.number : scene.after).push({ key: "sign", text, weight: 0 });
    } else {
      const side = place === places && type !== "nan" && type !== "infinity" ? "before" : "after";
      const same = scene[side].filter((cell) => cell.text === text).length;
      scene[side].push({ key: `${type}:${text}:${same}`, text, weight: 0 });
    }
  }
  return scene;
}

/** The next number, with the places that are on their way out still in it. */
function merge(from: Cell[], to: Cell[]): Cell[] {
  const merged = [...to];
  from.forEach((cell, i) => {
    if (to.some(({ key }) => key === cell.key)) return;
    // Next to the neighbor it had.
    const before = from.slice(0, i).reverse().find(({ key }) => merged.some((other) => other.key === key));
    const index = before ? merged.findIndex(({ key }) => key === before.key) + 1 : 0;
    merged.splice(index, 0, { ...cell, digit: cell.digit === undefined ? undefined : 0, leaving: true });
  });
  return merged;
}

interface Live {
  /** Where the column stands: 3.5 is halfway between 3 and 4, and 13.5 is the same a turn later. */
  turn: SpringState & { goal: number };
  /** 0 is closed, 1 open. */
  width: SpringState & { goal: number };
}

const mod10 = (value: number) => ((value % 10) + 10) % 10;
const still = (value: number) => ({ value, velocity: 0, goal: value });

export function RollingNumber({ value, format, locale: localeProp, trend = "auto", startFrom, motion, className, ref, ...props }: RollingNumberProps) {
  const root = React.useRef<HTMLSpanElement>(null);
  const reducedMotion = useReducedMotion();

  // The same first render on the server and in the browser, then the reader's own locale.
  const ownLocale = React.useSyncExternalStore(
    () => () => {},
    () => new Intl.NumberFormat().resolvedOptions().locale,
    () => "en-US",
  );
  const locale = localeProp ?? ownLocale;
  const formatKey = JSON.stringify(format);
  const { formatter, digits } = React.useMemo(() => {
    const formatter = new Intl.NumberFormat(locale, format);
    // Some locales write other digits: ٠ to ٩, ० to ९.
    const { numberingSystem } = formatter.resolvedOptions();
    const one = new Intl.NumberFormat(locale, { numberingSystem, useGrouping: false });
    return { formatter, digits: Array.from({ length: 10 }, (_, i) => one.format(i)) };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- an inline `format` is a new object every render
  }, [locale, formatKey]);

  /** False until it scrolls into view, while `startFrom` holds it back. */
  const [seen, setSeen] = React.useState(startFrom === undefined);
  React.useEffect(() => {
    if (seen) return;
    if (reducedMotion || typeof IntersectionObserver === "undefined") return setSeen(true);
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && setSeen(true), { threshold: 0.5 });
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, [seen, reducedMotion]);

  const shown = seen ? value : startFrom!;
  const [state, setState] = React.useState(() => ({ shown, formatter, scene: layOut(formatter, digits, shown), way: 0, grew: false }));
  if (!Object.is(state.shown, shown) || state.formatter !== formatter) {
    const next = layOut(formatter, digits, shown);
    // Another currency or locale is another number: nothing to roll through.
    const rolls = state.formatter === formatter;
    // -5 to -3 grows, but its digit shrinks.
    const digitsGrow = Math.sign(shown) * Math.sign(state.shown) < 0 ? shown > state.shown : Math.abs(shown) >= Math.abs(state.shown);
    setState({
      shown,
      formatter,
      scene: rolls ? { before: merge(state.scene.before, next.before), number: merge(state.scene.number, next.number), after: merge(state.scene.after, next.after) } : next,
      way: !rolls ? 0 : (trend === "auto" ? digitsGrow : trend === "up") ? 1 : -1,
      grew: shown > state.shown,
    });
  }
  const { scene, way, grew } = state;

  const live = React.useRef(new Map<string, Live>());
  const time = React.useRef(0);
  React.useLayoutEffect(() => {
    const element = root.current!;
    const cells = sides.flatMap((side) => scene[side]);
    const boxes = new Map([...element.querySelectorAll<HTMLElement>("[data-cell]")].map((box) => [box.dataset.cell!, box]));

    for (const key of live.current.keys()) if (!cells.some((cell) => cell.key === key)) live.current.delete(key);
    for (const cell of cells) {
      let column = live.current.get(cell.key);
      if (!column || !way) {
        // New places come in from zero, except when the whole number is new.
        column = way ? { turn: still(0), width: still(0) } : { turn: still(cell.digit ?? 0), width: still(1) };
        live.current.set(cell.key, column);
      }
      if (cell.digit !== undefined) column.turn.goal += way < 0 ? -mod10(column.turn.goal - cell.digit) : mod10(cell.digit - column.turn.goal);
      column.width.goal = cell.leaving ? 0 : 1;
    }
    if (!way) return;

    const draw = () => {
      for (const { key, digit } of cells) {
        const { turn, width } = live.current.get(key)!;
        const box = boxes.get(key)!;
        const open = Math.min(Math.max(width.value, 0), 1);
        box.style.gridTemplateColumns = `${open.toFixed(4)}fr`;
        box.style.opacity = String(open);
        if (digit !== undefined) (box.lastElementChild!.firstElementChild as HTMLElement).style.transform = `translateY(${(-mod10(turn.value) / 0.11).toFixed(3)}%)`;
      }
    };
    /** Everything has landed: plain text again, without the places that left. */
    const rest = () => {
      time.current = 0;
      for (const { key } of cells) {
        const column = live.current.get(key)!;
        for (const spring of [column.turn, column.width]) Object.assign(spring, { value: spring.goal, velocity: 0 });
        boxes.get(key)!.removeAttribute("style");
      }
      const stay = (list: Cell[]) => list.filter((cell) => !cell.leaving);
      setState((now) => (now.scene === scene ? { ...now, way: 0, scene: { before: stay(scene.before), number: stay(scene.number), after: stay(scene.after) } } : now));
    };

    const scheme = resolveScheme(element, motion);
    if (reducedMotion || scheme === "none") return rest();

    const spring = getSpring(scheme, "spatial", "slow", element);
    let frame = 0;
    const tick = (now: number) => {
      // `time` outlives the effect, so a value that keeps changing doesn't drop frames.
      const dt = Math.min(Math.max((now - (time.current || now)) / 1000, 0), 0.064);
      time.current = now;
      let moving = false;
      for (const { key, weight } of cells) {
        const { turn, width } = live.current.get(key)!;
        stepSpring(turn, turn.goal, { ...spring, stiffness: spring.stiffness * Math.max(0.88 ** weight, 0.4) }, dt);
        stepSpring(width, width.goal, spring, dt);
        moving ||= !springSettled(turn, turn.goal, 2) || !springSettled(width, width.goal, 1);
      }
      if (!moving) return rest();
      draw();
      frame = requestAnimationFrame(tick);
    };
    draw();
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [scene, way, motion, reducedMotion]);

  const cell = ({ key, text, digit, leaving }: Cell) => (
    <span key={key} data-cell={key} data-leaving={leaving ? "" : undefined} className="relative inline-grid grid-cols-[1fr] whitespace-pre">
      <span className={cn("min-w-0 overflow-x-clip", way !== 0 && digit !== undefined && "opacity-0")}>{text}</span>
      {way !== 0 && digit !== undefined && (
        <span className="absolute inset-0 overflow-hidden [mask-image:linear-gradient(transparent,black_14%,black_86%,transparent)]">
          <span className="absolute inset-x-0 top-0 will-change-transform">
            {[...digits, digits[0]].map((char, i) => (
              <span key={i} className="flex justify-center">
                {char}
              </span>
            ))}
          </span>
        </span>
      )}
    </span>
  );

  return (
    <span
      ref={useComposedRef(root, ref)}
      data-slot="rolling-number"
      data-motion={motion}
      data-rolling={way === 0 ? undefined : grew ? "up" : "down"}
      className={cn("relative inline-flex items-baseline whitespace-nowrap tabular-nums", className)}
      {...props}
    >
      <span className="sr-only select-none">{formatter.format(value)}</span>
      <span aria-hidden="true" className="inline-flex items-baseline">
        {scene.before.map(cell)}
        <span dir="ltr" className="inline-flex items-baseline">
          {scene.number.map(cell)}
        </span>
        {scene.after.map(cell)}
      </span>
    </span>
  );
}
