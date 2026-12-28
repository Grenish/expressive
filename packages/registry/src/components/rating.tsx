"use client";

import * as React from "react";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { type MaterialShapeName, shapePaths } from "@/registry/tokens/material-shapes";
import { clamp, n, smooth, useSprings } from "@/registry/lib/dial";
import { type Point, align, lerpPoints, samplePath, smoothPath } from "@/registry/lib/shape-morph";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Rate something with stars, hearts or any Material shape. Empty marks are
 * dots; each one grows and turns into the shape as the rating sweeps past it.
 *
 *   <Rating label="Rate this recipe" value={stars} onValueChange={setStars} />
 *   <Rating label="Average rating" value={4.3} readOnly />
 *
 * Press a mark or drag across them. Underneath it's a radio group, so arrow
 * keys, forms and screen readers work as they do for any other choice. Material
 * 3 has no rating of its own; the shapes, colors and springs are Material's.
 */

export type RatingShape = "star" | MaterialShapeName;

export interface RatingProps {
  /** Accessible name, e.g. "Rate this recipe". */
  label: string;
  /** From 0, for not rated, to `max`. With `readOnly` it can be any fraction, like 4.3. */
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  max?: number;
  /** The smallest difference people can choose. */
  step?: 1 | 0.5;
  /** What a full mark looks like. */
  shape?: RatingShape;
  /** What an empty mark looks like. A small dot, unless the rating is read-only. */
  emptyShape?: RatingShape;
  color?: "primary" | "secondary" | "tertiary" | "error";
  size?: "sm" | "md" | "lg";
  /** A word for each whole mark, lowest first, shown beside the rating: "Poor", "Fine", "Great". */
  labels?: readonly string[];
  /** What screen readers hear for a value. Default: "4 out of 5". */
  formatValue?: (value: number, max: number) => string;
  /** Pressing the current rating again, or Backspace, takes it back to 0. */
  clearable?: boolean;
  /** Show a rating instead of asking for one. */
  readOnly?: boolean;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  motion?: MotionProp;
  className?: string;
}

/** Five points with soft tips, in the same 100×100 box as Material's shapes, which have no star. */
const star =
  "M45.3 7.7Q50 -1.2 54.7 7.7L64.5 26.2Q67.1 31.2 72.6 32.1L93.2 35.7Q103.1 37.4 96.1 44.6L81.5 59.6Q77.6 63.6 78.4 69.1L81.4 89.9Q82.8 99.8 73.8 95.4L55 86.1Q50 83.7 45 86.1L26.2 95.4Q17.2 99.8 18.6 89.9L21.6 69.1Q22.4 63.6 18.5 59.6L3.9 44.6Q-3.1 37.4 6.8 35.7L27.4 32.1Q32.9 31.2 35.5 26.2Z";
const pathOf = (shape: RatingShape) => (shape === "star" ? star : shapePaths[shape]);

const outlines = new Map<string, [Point[], Point[]] | null>();

/** The outline part of the way from one shape to another. */
function between(from: RatingShape, to: RatingShape, amount: number) {
  if (amount <= 0) return pathOf(from);
  if (amount >= 1 || from === to) return pathOf(to);
  const key = `${from} ${to}`;
  if (!outlines.has(key)) {
    const [a, b] = [samplePath(pathOf(from)), samplePath(pathOf(to))];
    outlines.set(key, a && b && [a, align(a, b)]);
  }
  const pair = outlines.get(key);
  return pair ? smoothPath(lerpPoints(pair[0], pair[1], amount)) : pathOf(to);
}

const sizes = { sm: "size-5", md: "size-8", lg: "size-12" };
const colors = { primary: "text-primary", secondary: "text-secondary", tertiary: "text-tertiary", error: "text-error" };

/** How large an empty dot is, next to a full mark. */
const DOT = 0.5;

export function Rating({
  label,
  value: valueProp,
  defaultValue = 0,
  onValueChange,
  max = 5,
  step = 1,
  shape = "star",
  readOnly = false,
  emptyShape = readOnly ? shape : "circle",
  color = "primary",
  size = "md",
  labels,
  formatValue = (value, top) => `${value} out of ${top}`,
  clearable = true,
  disabled = false,
  required,
  name,
  motion,
  className,
}: RatingProps) {
  const [own, setOwn] = React.useState(defaultValue);
  const value = clamp(valueProp ?? own, 0, max);
  const change = (next: number) => {
    if (next === value) return;
    setOwn(next);
    onValueChange?.(next);
  };

  const marks = React.useRef<HTMLDivElement>(null);
  /** What the pointer is over, before anything is pressed. */
  const [preview, setPreview] = React.useState<number | null>(null);
  const [pressed, setPressed] = React.useState(false);
  /** Focus that came from the pointer gets no focus ring. */
  const [pointed, setPointed] = React.useState(false);
  const press = React.useRef({ before: 0, start: 0, moved: false, cleared: null as number | null });

  const shown = preview ?? value;
  // One spring runs along the whole row, so the marks fill one after another and not all at once.
  const { level, lift, near } = useSprings(
    marks,
    {
      level: { to: shown, speed: "fast" },
      lift: { to: pressed ? 1 : preview === null ? 0 : 0.55, speed: "fast" },
      near: { to: Math.max(shown, 0.5) - 0.5, speed: "fast" },
    },
    motion,
  );

  const valueAt = (event: React.PointerEvent) => {
    const box = marks.current!.getBoundingClientRect();
    const along = (event.clientX - box.left) / (box.width || 1);
    const fraction = getComputedStyle(marks.current!).direction === "rtl" ? 1 - along : along;
    return clamp(Math.ceil((fraction * max) / step) * step, 0, max);
  };
  const interactive = !readOnly && !disabled;
  const pointer: React.ComponentProps<"div"> = interactive
    ? {
        onPointerDown(event) {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture?.(event.pointerId);
          const next = valueAt(event) || step;
          press.current = { before: value, start: next, moved: false, cleared: null };
          setPressed(true);
          setPointed(true);
          setPreview(null);
          change(next);
        },
        onPointerMove(event) {
          const next = valueAt(event);
          if (pressed) {
            if (next !== press.current.start) press.current.moved = true;
            change(next || (clearable ? 0 : step));
          } else if (event.pointerType === "mouse") {
            // A rating that was just cleared shows as cleared until the pointer moves on.
            if (press.current.cleared === next) return;
            press.current.cleared = null;
            setPreview(next || step);
          }
        },
        onPointerUp() {
          if (!pressed) return;
          setPressed(false);
          const { before, start, moved } = press.current;
          if (clearable && !moved && before === start) {
            press.current.cleared = start;
            change(0);
          }
          // So that the arrow keys carry on from here.
          marks.current?.querySelector<HTMLElement>(`[data-value="${start}"]`)?.focus({ preventScroll: true });
        },
        // The page scrolled instead: nothing was meant by it.
        onPointerCancel() {
          setPressed(false);
          change(press.current.before);
        },
        onPointerLeave() {
          press.current.cleared = null;
          setPreview(null);
        },
      }
    : {};

  const row = Array.from({ length: max }, (_, i) => {
    const fill = clamp(level - i, 0, 1);
    // A sliver of a rating is enough to show the whole shape.
    const morph = emptyShape === shape ? 1 : smooth(fill * 2.5);
    const bump = lift * 0.22 * Math.exp(-((i - near) ** 2) / 0.9);
    const path = between(emptyShape, shape, morph);
    const transform = `scale(${n(DOT + (1 - DOT) * morph)}) rotate(${n((1 - morph) * -72)}deg)`;
    const drawing = (
      <svg viewBox="0 0 100 100" fill="currentColor" className="size-full overflow-visible" style={{ transform }}>
        <path d={path} />
      </svg>
    );
    return (
      <span
        key={i}
        aria-hidden="true"
        data-slot="rating-mark"
        data-fill={n(clamp(shown - i, 0, 1))}
        className={cn("pointer-events-none relative block shrink-0", sizes[size])}
        style={{ transform: bump > 0.001 ? `scale(${n(1 + bump)})` : undefined, zIndex: bump > 0.05 ? 1 : undefined }}
      >
        {/* Dots stand out from the page. Behind a part-filled mark the color steps back, so the filled part reads. */}
        <span className="block size-full" style={{ color: `color-mix(in oklab, var(--ex-color-outline-variant) ${n(readOnly ? 100 : morph * 100)}%, var(--ex-color-outline))` }}>
          {drawing}
        </span>
        {fill > 0 && (
          <span
            className={cn(
              "absolute inset-0 [clip-path:inset(-20%_var(--rating-rest)_-20%_-20%)] rtl:[clip-path:inset(-20%_-20%_-20%_var(--rating-rest))]",
              colors[color],
            )}
            style={{ "--rating-rest": fill < 1 ? `${n((1 - fill) * 100)}%` : "-20%" } as React.CSSProperties}
          >
            {drawing}
          </span>
        )}
      </span>
    );
  });

  const word = labels?.[Math.ceil(shown) - 1];
  const words = labels && (
    <span aria-hidden="true" data-slot="rating-label" className={cn("text-on-surface-variant", size === "sm" ? "text-body-small" : "text-label-large")}>
      {/* Remounts for each word, which pops in. */}
      {word && <span key={word} className="inline-block animate-pop">{word}</span>}
    </span>
  );
  const describe = (amount: number) => [formatValue(amount, max), labels?.[Math.ceil(amount) - 1]].filter(Boolean).join(", ");
  const frame = {
    "data-slot": "rating",
    "data-size": size,
    "data-motion": motion,
    className: cn("inline-flex max-w-full flex-wrap items-center gap-x-4 gap-y-1", disabled && "opacity-(--ex-disabled-content)", className),
  };

  if (readOnly) {
    return (
      <div {...frame} role="img" aria-label={`${label}: ${describe(value)}`}>
        <div ref={marks} className={cn("flex", size === "sm" ? "gap-0.5" : "gap-1")}>{row}</div>
        {words}
      </div>
    );
  }

  return (
    <div {...frame}>
      <RadioGroup
        ref={marks}
        aria-label={label}
        // Null, not undefined: no choice yet, and still controlled.
        value={value || null}
        onValueChange={(next) => typeof next === "number" && change(next)}
        disabled={disabled}
        required={required}
        name={name}
        onBlur={() => setPointed(false)}
        onKeyDown={(event) => {
          setPointed(false);
          if (clearable && (event.key === "Backspace" || event.key === "Delete" || event.key === "0")) change(0);
          else if (/^[1-9]$/.test(event.key) && Number(event.key) <= max) change(Number(event.key));
        }}
        {...pointer}
        className={cn(
          // Across is a rating, up and down still scrolls the page.
          "relative flex touch-pan-y rounded-shape-large px-1 py-2 select-none",
          interactive && "cursor-pointer",
          size === "sm" ? "gap-1" : size === "md" ? "gap-1.5" : "gap-2",
          !pointed && "has-focus-visible:[outline:var(--ex-focus-ring-width)_solid_var(--ex-focus-ring-color)]",
        )}
      >
        {row}
        {/* One radio per choice, laid over its part of the row. The pointer is handled above, for dragging. */}
        {Array.from({ length: max / step }, (_, i) => {
          const amount = (i + 1) * step;
          return (
            <Radio.Root
              key={amount}
              value={amount}
              data-value={amount}
              aria-label={describe(amount)}
              className="pointer-events-none absolute inset-y-0 outline-none"
              style={{ insetInlineStart: `${n((i * step * 100) / max)}%`, width: `${n((step * 100) / max)}%` }}
            />
          );
        })}
      </RadioGroup>
      {words}
    </div>
  );
}
