"use client";

import * as React from "react";
import { Slider as BaseSlider } from "@base-ui/react/slider";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";

type Size = "xs" | "sm" | "md" | "lg" | "xl";

/** M3 Expressive slider sizes: track thickness, handle length, track corner and inset icon size (px). */
const sizes: Record<Size, { track: number; handle: number; radius: number; icon: number }> = {
  xs: { track: 16, handle: 44, radius: 8, icon: 0 },
  sm: { track: 24, handle: 44, radius: 8, icon: 0 },
  md: { track: 40, handle: 52, radius: 12, icon: 24 },
  lg: { track: 56, handle: 68, radius: 16, icon: 24 },
  xl: { track: 96, handle: 108, radius: 28, icon: 32 },
};

/** Half the handle's width, and the gap between the handle and each track segment (px). */
const HALF = 2;
const GAP = 6;
const AROUND = HALF + GAP;
/** Radius of track ends that meet the handle (px). */
const INNER = 2;

export interface SliderProps extends Omit<BaseSlider.Root.Props, "className"> {
  className?: string;
  motion?: MotionProp;
  /** Accessible names for the thumbs, e.g. `["Minimum price", "Maximum price"]`. */
  thumbLabels?: string[];
  /** Track thickness: 16, 24, 40, 56 or 96px. */
  size?: Size;
  /**
   * `standard` fills from the start. `centered` fills from the middle of the
   * range (or from 0 when the range spans it), for values that go both ways
   * like balance or exposure. An array `value` makes a range slider.
   */
  variant?: "standard" | "centered";
  /** A dot at every step, for discrete sliders. The far end of the inactive track always has one. */
  stops?: boolean;
  /** Show the value above the handle while it's dragged or focused with the keyboard. */
  valueIndicator?: boolean;
  /** Formats the value indicator. Defaults to the slider's `format` and `locale`. */
  formatValue?: (value: number) => string;
  /** An icon inside the start of the track (sizes `md` and up), e.g. a volume glyph. */
  icon?: React.ReactNode;
}

/*
 * M3 Expressive slider: a track split into active and inactive segments, with
 * a 6px gap on each side of a bar-shaped handle that narrows while dragged.
 * The gaps are real gaps, so the slider sits on any surface. Five sizes,
 * standard, centered and range configurations, optional stop dots, a value
 * indicator, an inset icon, and vertical orientation.
 *
 * The handle and segments share one position formula. While dragging they
 * follow the pointer exactly; track presses and arrow keys glide on the
 * spatial spring.
 */
export function Slider({
  className,
  motion,
  thumbLabels,
  size = "xs",
  variant = "standard",
  stops = false,
  valueIndicator = false,
  formatValue,
  icon,
  value,
  defaultValue,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  orientation = "horizontal",
  disabled,
  format,
  locale,
  style,
  ...props
}: SliderProps) {
  const metrics = sizes[size];
  const vertical = orientation === "vertical";
  // Mirror the value so segments can be drawn in uncontrolled mode too.
  const [inner, setInner] = React.useState<number | readonly number[]>(defaultValue ?? min);
  const current = value ?? inner;
  const values = (Array.isArray(current) ? current : [current]) as number[];
  const range = values.length > 1;
  const span = max - min || 1;
  const fraction = (v: number) => Math.min(1, Math.max(0, (v - min) / span));
  const fractions = values.map(fraction);

  // Track length in px: decides which stop dots the handle covers and where the inset icon fits.
  const track = React.useRef<HTMLDivElement>(null);
  const [length, setLength] = React.useState(0);
  React.useEffect(() => {
    const element = track.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setLength(vertical ? entry!.contentRect.height : entry!.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, [vertical]);

  /** Center of a handle at fraction `f`, as a CSS length from the track's start. */
  const at = (f: number) => `calc(${HALF}px + (100% - ${HALF * 2}px) * ${f})`;
  const px = (f: number) => HALF + (length - HALF * 2) * f;
  const startProp = vertical ? "bottom" : "insetInlineStart";
  const sizeProp = vertical ? "height" : "width";

  const segment = (key: string, from: string, to: string, active: boolean, startRound: boolean, endRound: boolean) => {
    const start = `${startRound ? metrics.radius : INNER}px`;
    const end = `${endRound ? metrics.radius : INNER}px`;
    const radii = vertical
      ? { borderBottomLeftRadius: start, borderBottomRightRadius: start, borderTopLeftRadius: end, borderTopRightRadius: end }
      : { borderStartStartRadius: start, borderEndStartRadius: start, borderStartEndRadius: end, borderEndEndRadius: end };
    return (
      <span
        key={key}
        aria-hidden="true"
        data-active={active ? "" : undefined}
        className={cn(
          "absolute",
          vertical ? "inset-x-0 transition-[bottom,height]" : "inset-y-0 transition-[inset-inline-start,width]",
          "spring-spatial-fast group-data-dragging:transition-none",
          active ? "bg-primary group-data-disabled:bg-on-surface/38" : "bg-secondary-container group-data-disabled:bg-on-surface/12",
        )}
        style={{ [startProp]: from, [sizeProp]: `max(0px, calc(${to} - ${from}))`, ...radii }}
      />
    );
  };

  // Segments: [inactive] active [inactive], split around the handles with a gap on each side.
  const segments: React.ReactNode[] = [];
  if (range) {
    const [a, b] = [Math.min(...fractions), Math.max(...fractions)];
    segments.push(
      segment("before", "0px", `calc(${at(a)} - ${AROUND}px)`, false, true, false),
      segment("active", `calc(${at(a)} + ${AROUND}px)`, `calc(${at(b)} - ${AROUND}px)`, true, false, false),
      segment("after", `calc(${at(b)} + ${AROUND}px)`, "100%", false, false, true),
    );
  } else if (variant === "centered") {
    const f = fractions[0]!;
    const origin = fraction(min < 0 && max > 0 ? 0 : (min + max) / 2);
    const seam = 1;
    if (f >= origin) {
      segments.push(
        segment("before", "0px", `calc(${at(origin)} - ${seam}px)`, false, true, false),
        segment("active", `calc(${at(origin)} + ${seam}px)`, `calc(${at(f)} - ${AROUND}px)`, true, false, false),
        segment("after", `calc(${at(f)} + ${AROUND}px)`, "100%", false, false, true),
      );
    } else {
      segments.push(
        segment("before", "0px", `calc(${at(f)} - ${AROUND}px)`, false, true, false),
        segment("active", `calc(${at(f)} + ${AROUND}px)`, `calc(${at(origin)} - ${seam}px)`, true, false, false),
        segment("after", `calc(${at(origin)} + ${seam}px)`, "100%", false, false, true),
      );
    }
  } else {
    const f = fractions[0]!;
    segments.push(
      segment("active", "0px", `calc(${at(f)} - ${AROUND}px)`, true, true, false),
      segment("after", `calc(${at(f)} + ${AROUND}px)`, "100%", false, false, true),
    );
  }

  /**
   * Is the dot at fraction `f` under a handle or its gap? The end dots are inset
   * from the track's ends, so a handle can also go past one: at 100% the dot
   * would otherwise come out on the other side, on top of the active track.
   */
  const covered = (f: number, point: number) =>
    fractions.some((handle) => {
      if (handle === f) return true;
      if (length === 0) return false; // Not measured yet.
      const ahead = point - px(handle);
      return Math.abs(ahead) < AROUND + 2 || (f >= 1 && ahead < 0) || (f <= 0 && ahead > 0);
    });
  /** Is a point on the active track? */
  const onActive = (f: number) => {
    if (range) return f > Math.min(...fractions) && f < Math.max(...fractions);
    const handle = fractions[0]!;
    if (variant === "centered") {
      const origin = fraction(min < 0 && max > 0 ? 0 : (min + max) / 2);
      return (f > origin && f < handle) || (f < origin && f > handle);
    }
    return f < handle;
  };

  // Stop dots: every step when `stops` is on, else just the far end(s) of the inactive track.
  const endInset = Math.min(metrics.track / 2, 12);
  const dots: { key: string; f: number; position: string; point: number; active: boolean }[] = [];
  const dotAt = (f: number) => (f <= 0 ? `${endInset}px` : f >= 1 ? `calc(100% - ${endInset}px)` : at(f));
  const pointAt = (f: number) => (f <= 0 ? endInset : f >= 1 ? length - endInset : px(f));
  const count = Math.round(span / step);
  if (stops && step > 0 && count <= 100) {
    for (let i = 0; i <= count; i++) {
      const f = i / count;
      dots.push({ key: `stop-${i}`, f, position: dotAt(f), point: pointAt(f), active: onActive(f) });
    }
  } else {
    const ends = range || variant === "centered" ? [0, 1] : [1];
    for (const f of ends) dots.push({ key: `end-${f}`, f, position: dotAt(f), point: pointAt(f), active: false });
  }

  // Inset icon: inside the active track when it fits, else just past the handle on the inactive track.
  let iconSlot: React.ReactNode = null;
  if (icon && metrics.icon && !range && variant === "standard") {
    const pad = Math.min((metrics.track - metrics.icon) / 2, 12);
    const room = length > 0 ? px(fractions[0]!) - AROUND : Infinity;
    const inside = room >= metrics.icon + pad * 2;
    iconSlot = (
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute flex items-center justify-center",
          vertical ? "inset-x-0" : "inset-y-0",
          inside ? "text-on-primary" : "text-on-secondary-container",
          "group-data-disabled:text-on-surface/38",
        )}
        style={{
          [startProp]: inside ? `${pad}px` : `calc(${at(fractions[0]!)} + ${AROUND + pad}px)`,
          [sizeProp]: metrics.icon,
          ["--ex-slider-icon" as string]: `${metrics.icon}px`,
        }}
      >
        <span className="flex [&_svg]:size-(--ex-slider-icon)">{icon}</span>
      </span>
    );
  }

  const label = (v: number) => (formatValue ? formatValue(v) : new Intl.NumberFormat(locale, format).format(v));

  return (
    <BaseSlider.Root
      data-slot="slider"
      data-motion={motion}
      data-size={size}
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next, details) => {
        if (value === undefined) setInner(next);
        onValueChange?.(next, details);
      }}
      min={min}
      max={max}
      step={step}
      orientation={orientation}
      disabled={disabled}
      format={format}
      locale={locale}
      className={cn("group", vertical ? "flex h-48 w-fit justify-center" : "w-full", className)}
      style={style}
      {...props}
    >
      <BaseSlider.Control
        className={cn("flex touch-none items-center justify-center select-none", vertical ? "h-full w-(--ex-slider-handle)" : "h-(--ex-slider-handle) w-full")}
        style={{ "--ex-slider-track": `${metrics.track}px`, "--ex-slider-handle": `${Math.max(metrics.handle, 44)}px` } as React.CSSProperties}
      >
        <BaseSlider.Track ref={track} className={cn("relative", vertical ? "h-full w-(--ex-slider-track)" : "h-(--ex-slider-track) w-full")}>
          {segments}
          {dots.map((dot) => (
            <span
              key={dot.key}
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute size-1 rounded-shape-full transition-opacity spring-effects-fast",
                vertical ? "left-1/2 -translate-x-1/2 translate-y-1/2" : "top-1/2 -translate-y-1/2 ltr:-translate-x-1/2 rtl:translate-x-1/2",
                dot.active ? "bg-on-primary" : "bg-on-secondary-container",
                "group-data-disabled:bg-on-surface/38",
                covered(dot.f, dot.point) && "opacity-0",
              )}
              style={{ [startProp]: dot.position }}
            />
          ))}
          {iconSlot}
          {values.map((v, index) => (
            <BaseSlider.Thumb
              key={index}
              index={index}
              aria-label={thumbLabels?.[index]}
              className={cn(
                "group/thumb cursor-grab rounded-shape-full bg-primary select-none data-dragging:cursor-grabbing",
                vertical
                  ? "h-1 w-(--ex-slider-handle) transition-[bottom,height] data-dragging:h-0.5"
                  : "h-(--ex-slider-handle) w-1 transition-[inset-inline-start,width] data-dragging:w-0.5",
                "spring-spatial-fast group-data-dragging:transition-[width,height]",
                "has-focus-visible:outline-(length:--ex-focus-ring-width) has-focus-visible:outline-offset-(--ex-focus-ring-offset) has-focus-visible:outline-(--ex-focus-ring-color) has-focus-visible:outline-solid",
                "group-data-disabled:bg-on-surface/38",
              )}
              style={{ [startProp]: at(fractions[index]!) }}
            >
              {valueIndicator && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute flex h-11 min-w-12 items-center justify-center rounded-shape-full bg-inverse-surface px-4 text-label-large whitespace-nowrap text-inverse-on-surface",
                    "scale-75 opacity-0 transition-[scale,opacity] spring-spatial-fast",
                    "group-data-dragging/thumb:scale-100 group-data-dragging/thumb:opacity-100 group-has-focus-visible/thumb:scale-100 group-has-focus-visible/thumb:opacity-100",
                    vertical ? "end-full top-1/2 me-3 origin-right -translate-y-1/2" : "bottom-full left-1/2 mb-1.5 origin-bottom -translate-x-1/2",
                  )}
                >
                  {label(v)}
                </span>
              )}
            </BaseSlider.Thumb>
          ))}
        </BaseSlider.Track>
      </BaseSlider.Control>
    </BaseSlider.Root>
  );
}
