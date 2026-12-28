"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { Shape } from "@/registry/components/shape";
import { clamp, mod, n, RAD, shortest, sidesPath, useSprings } from "@/registry/lib/dial";
import { PickerActions, PickerField, type PickerFieldProps, PickerTitle } from "@/registry/lib/picker";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Pick a color from a soft wheel. ColorPicker is a form field that opens it in
 * a dialog, ColorDial is the wheel itself, for a settings page or a toolbar:
 *   <ColorPicker label="Brand color" value={color} onValueChange={setColor} />
 *   <ColorDial value={seed} onValueChange={(seed) => setTheme(createTheme({ colors: { seed } }))} />
 *
 * Around the wheel is the hue, toward its middle it gets paler, and the bar
 * below is the brightness. Green takes less of the wheel than usual, and orange
 * and purple more. The wheel turns with your finger and swells toward it.
 *
 * Colors are hex: "#3f6ea5", with two more digits when `alpha` is on. The field
 * at the top takes any color CSS knows, like "tomato" or "hsl(200 80% 40%)".
 */

export interface ColorPickerLabels {
  hue: string;
  saturation: string;
  brightness: string;
  opacity: string;
  /** Names the field at the top. */
  code: string;
  eyeDropper: string;
  swatches: string;
  /** Twelve names around the wheel, from red on. */
  hues: string[];
  gray: string;
  cancel: string;
  done: string;
}

const defaultLabels: ColorPickerLabels = {
  hue: "Hue",
  saturation: "Saturation",
  brightness: "Brightness",
  opacity: "Opacity",
  code: "Color code",
  eyeDropper: "Pick a color from the screen",
  swatches: "Swatches",
  hues: ["Red", "Orange", "Yellow", "Lime", "Green", "Mint", "Cyan", "Sky blue", "Blue", "Violet", "Magenta", "Pink"],
  gray: "Gray",
  cancel: "Cancel",
  done: "OK",
};

/* ---------------------------------------------------------------- colors -- */

/** Where red, yellow, green, cyan, blue and magenta are on the wheel. */
const STOPS = [0, 78, 138, 196, 256, 310, 360];

/** From an angle on the wheel to the usual hue, where these are 60 degrees apart, and back. */
function toHue(angle: number) {
  const i = STOPS.filter((stop) => stop <= mod(angle, 360)).length - 1;
  return 60 * (i + (mod(angle, 360) - STOPS[i]!) / (STOPS[i + 1]! - STOPS[i]!));
}
function toAngle(hue: number) {
  const i = Math.floor(mod(hue, 360) / 60);
  return STOPS[i]! + (mod(hue, 360) / 60 - i) * (STOPS[i + 1]! - STOPS[i]!);
}

/** HSV with the hue as an angle on the wheel, the rest from 0 to 1. Keeps the hue of a gray, which a hex code can't. */
interface Color {
  h: number;
  s: number;
  v: number;
  a: number;
}

function toRgb({ h, s, v }: Color) {
  const hue = toHue(h) / 60;
  return [5, 3, 1].map((offset) => {
    const k = mod(offset + hue, 6);
    return v - v * s * clamp(Math.min(k, 4 - k), 0, 1);
  }) as [number, number, number];
}

const two = (value: number) => Math.round(value * 255).toString(16).padStart(2, "0");
const toHex = (color: Color, alpha?: boolean) => `#${toRgb(color).map(two).join("")}${alpha ? two(color.a) : ""}`;

function fromHex(hex: string): Color | undefined {
  const digits = /^#?([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.exec(hex.trim())?.[1];
  if (!digits) return;
  const long = digits.length < 6 ? [...digits].map((digit) => digit + digit).join("") : digits;
  const [r, g, b, a = 1] = long.match(/../g)!.map((pair) => parseInt(pair, 16) / 255) as [number, number, number, number?];
  const v = Math.max(r, g, b);
  const span = v - Math.min(r, g, b);
  const hue = !span ? 0 : v === r ? (g - b) / span : v === g ? 2 + (b - r) / span : 4 + (r - g) / span;
  return { h: toAngle(hue * 60), s: v ? span / v : 0, v, a };
}

/** Hex codes, and through the browser anything else CSS can read. */
function parse(text: string): Color | undefined {
  const hex = fromHex(text);
  if (hex || !text.trim() || typeof CSS === "undefined" || !CSS.supports?.("color", text)) return hex;
  const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!pen) return;
  pen.fillStyle = text;
  pen.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
  return fromHex(`#${[r!, g!, b!, a!].map((value) => two(value / 255)).join("")}`);
}

/** Whether black reads better on it than white. */
function isLight(color: Color) {
  const [r, g, b] = toRgb(color).map((value) => value ** 2.2) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 || color.a < 0.5;
}

const nameOf = ({ h, s, v }: Color, labels: ColorPickerLabels) => (s < 0.08 || v < 0.1 ? labels.gray : hueName(h, labels));
const hueName = (angle: number, labels: ColorPickerLabels) => labels.hues[Math.round(toHue(angle) / 30) % 12]!;

const checks = "repeating-conic-gradient(var(--ex-color-outline-variant) 0 25%, var(--ex-color-surface) 0 50%) 50% / 12px 12px";
const START = "#6750a4";

function useColor(value: string | undefined, defaultValue: string | undefined, alpha: boolean | undefined, onChange?: (value: string) => void) {
  const [color, setColor] = React.useState<Color>(() => fromHex(value ?? defaultValue ?? START) ?? fromHex(START)!);
  // A new value from outside. Ours comes back as the same code, and keeps the hue it had.
  const given = value === undefined ? undefined : fromHex(value);
  let shown = color;
  if (given && toHex(given, alpha) !== toHex(color, alpha)) {
    shown = given;
    setColor(given);
  }
  const change = (part: Partial<Color>) => {
    const next = { ...shown, ...part };
    setColor(next);
    onChange?.(toHex(next, alpha));
    return toHex(next, alpha);
  };
  return [shown, change] as const;
}

/* ----------------------------------------------------------------- wheel -- */

const SIZE = 280;
const MIDDLE = SIZE / 2;
/** Where colors are at their fullest, a little inside the edge. */
const REACH = 118;
const LOBES = 10;

/** The wheel's edge: soft lobes that turn with the hue, and a swell where the finger is. */
function wheelPath(turn: number, swell: number) {
  const points = Array.from({ length: 240 }, (_, i) => {
    const angle = i * 1.5;
    const r = 130 + 4.2 * Math.cos(LOBES * (angle - turn) * RAD) + swell * Math.exp(-((shortest(angle - turn, 360) / 17) ** 2));
    return `${n(MIDDLE + r * Math.sin(angle * RAD))} ${n(MIDDLE - r * Math.cos(angle * RAD))}`;
  });
  return `M${points.join("L")}Z`;
}

/** Every color at full brightness: the hues around, white in the middle. */
const rainbow = `radial-gradient(circle, white, transparent ${REACH}px), conic-gradient(${["red", "yellow", "lime", "cyan", "blue", "magenta", "red"].map((name, i) => `${name} ${STOPS[i]}deg`).join(", ")})`;

function Wheel({ color, onChange, onDone, labels, disabled, autoFocus, motion }: { color: Color; onChange: (part: Partial<Color>) => void; onDone: () => void; labels: ColorPickerLabels; disabled?: boolean; autoFocus?: boolean; motion?: MotionProp }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const hue = React.useRef<HTMLInputElement>(null);
  const [held, setHeld] = React.useState(false);
  const [focused, setFocused] = React.useState(false);
  React.useEffect(() => {
    if (autoFocus) hue.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  const now = useSprings(
    ref,
    {
      x: { to: MIDDLE + color.s * REACH * Math.sin(color.h * RAD), speed: "fast" },
      y: { to: MIDDLE - color.s * REACH * Math.cos(color.h * RAD), speed: "fast" },
      turn: { to: color.h, period: 360, speed: "fast" },
      swell: { to: color.s ** 4 * (held ? 11 : 5) },
      size: { to: held ? 34 : 21, from: 0 },
      soften: { to: held ? 0 : 1 },
      // Not all the way to black, where there would be nothing left to pick from.
      dim: { to: (1 - color.v) * 0.85 },
    },
    motion,
  );

  const pick = (event: React.PointerEvent) => {
    const box = ref.current!.getBoundingClientRect();
    const [dx, dy] = [event.clientX - box.x - box.width / 2, event.clientY - box.y - box.height / 2];
    const s = clamp(Math.hypot(dx, dy) / ((REACH / SIZE) * box.width), 0, 1);
    // Right in the middle there is no direction: keep the hue.
    onChange(s < 0.02 ? { s: 0 } : { h: mod(Math.atan2(dx, -dy) / RAD, 360), s });
  };

  const range = "sr-only";
  const focus = { onFocus: (event: React.FocusEvent) => setFocused(event.target.matches(":focus-visible")), onBlur: () => setFocused(false) };
  const edge = wheelPath(now.turn, now.swell);
  return (
    <div
      ref={ref}
      data-slot="color-dial-wheel"
      data-held={held ? "" : undefined}
      onPointerDown={(event) => {
        if (disabled || event.button !== 0) return;
        // Keeps the focus from leaving for the page.
        event.preventDefault();
        hue.current?.focus({ preventScroll: true });
        setFocused(false);
        event.currentTarget.setPointerCapture?.(event.pointerId);
        setHeld(true);
        pick(event);
      }}
      onPointerMove={(event) => held && pick(event)}
      onPointerUp={() => {
        setHeld(false);
        if (held) onDone();
      }}
      onPointerCancel={() => setHeld(false)}
      className={cn("relative size-70 shrink-0 touch-none select-none [grid-area:wheel]", !disabled && "cursor-pointer")}
    >
      <div aria-hidden="true" className="absolute inset-0" style={{ background: rainbow, clipPath: `path("${edge}")` }}>
        <div className="absolute inset-0 bg-black" style={{ opacity: n(clamp(now.dim, 0, 1)) }} />
      </div>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full overflow-visible">
        {focused && <path d={edge} fill="none" strokeWidth="3" className="stroke-(--ex-focus-ring-color)" style={{ transform: "scale(1.035)", transformOrigin: "center" }} />}
        <path
          d={sidesPath([now.x, now.y], Math.max(now.size, 0), 9, { angle: now.turn, soften: now.soften })}
          fill={toHex(color)}
          strokeWidth="4"
          className="stroke-surface [filter:drop-shadow(0_1px_3px_rgb(0_0_0/0.35))]"
        />
      </svg>
      <input ref={hue} type="range" className={range} min={0} max={359} value={Math.round(color.h) % 360} disabled={disabled} aria-label={labels.hue} aria-valuetext={`${Math.round(color.h)}°, ${hueName(color.h, labels)}`} onChange={({ target }) => onChange({ h: Number(target.value) })} onKeyUp={onDone} {...focus} />
      <input type="range" className={range} min={0} max={100} value={Math.round(color.s * 100)} disabled={disabled} aria-label={labels.saturation} aria-valuetext={`${Math.round(color.s * 100)}%`} onChange={({ target }) => onChange({ s: Number(target.value) / 100 })} onKeyUp={onDone} {...focus} />
    </div>
  );
}

/** A bar of the colors it picks from. */
function Bar({ label, value, onChange, onDone, colors, handle, disabled }: { label: string; value: number; onChange: (value: number) => void; onDone: () => void; colors: string; handle: string; disabled?: boolean }) {
  return (
    <div className="group/bar relative h-10 w-full" style={{ "--ex-bar-at": value } as React.CSSProperties}>
      <span aria-hidden="true" className="absolute inset-x-0 inset-y-1 rounded-shape-full shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--ex-color-outline)_40%,transparent)] rtl:-scale-x-100" style={{ background: colors }} />
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(value * 100)}
        disabled={disabled}
        aria-label={label}
        aria-valuetext={`${Math.round(value * 100)}%`}
        onChange={({ target }) => onChange(Number(target.value) / 100)}
        onPointerUp={onDone}
        onKeyUp={onDone}
        className="peer absolute inset-0 size-full cursor-pointer appearance-none opacity-0 disabled:cursor-default [&::-moz-range-thumb]:size-8 [&::-webkit-slider-thumb]:size-8 [&::-webkit-slider-thumb]:appearance-none"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute start-[calc(var(--ex-bar-at)*(100%-2rem))] top-0 size-10 -ms-1 rounded-shape-full border-4 border-surface shadow-elevation-2 transition-[scale] spring-spatial-fast peer-focus-visible:outline-(length:--ex-focus-ring-width) peer-focus-visible:outline-offset-2 peer-focus-visible:outline-(--ex-focus-ring-color) peer-active:scale-115"
        style={{ background: handle }}
      />
    </div>
  );
}

/* ------------------------------------------------------------ color dial -- */

interface ColorOptions {
  /** Hex, like "#3f6ea5". */
  value?: string;
  defaultValue?: string;
  /** Adds an opacity bar, and two digits to the value. */
  alpha?: boolean;
  /** Colors to pick with one press. */
  swatches?: string[];
}

export interface ColorDialProps extends ColorOptions, Omit<React.ComponentProps<"div">, "defaultValue" | "onChange"> {
  /** Called with every change, also while dragging. */
  onValueChange?: (value: string) => void;
  /** Called when the pointer or key is let go, for work too heavy to do while dragging. */
  onValueCommitted?: (value: string) => void;
  /** Form field name for the hidden input. */
  name?: string;
  disabled?: boolean;
  /** Starts on the wheel. */
  autoFocus?: boolean;
  /** Names for the parts, for translation. */
  labels?: Partial<ColorPickerLabels>;
  motion?: MotionProp;
}

interface EyeDropper {
  open: () => Promise<{ sRGBHex: string }>;
}

export function ColorDial({ value, defaultValue, onValueChange, onValueCommitted, alpha, swatches, name, disabled, autoFocus, labels: labelsProp, motion, className, ...props }: ColorDialProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  /** Whether there is something to commit: letting go of Tab isn't a change. */
  const changed = React.useRef(false);
  const [color, change] = useColor(value, defaultValue, alpha, (next) => {
    changed.current = true;
    onValueChange?.(next);
  });
  const [typed, setTyped] = React.useState<string>();
  const hex = toHex(color, alpha);
  const solid = toHex({ ...color, a: 1 });
  const commit = (code: string) => {
    if (changed.current) onValueCommitted?.(code);
    changed.current = false;
  };
  const done = () => commit(hex);
  const set = (next: Color) => commit(change(alpha ? next : { ...next, a: 1 }));
  const hasEyeDropper = React.useSyncExternalStore(
    () => () => {},
    () => "EyeDropper" in window,
    () => false,
  );

  const take = () => {
    const next = typed === undefined ? undefined : parse(typed);
    setTyped(undefined);
    if (next) set(next);
  };

  return (
    <div data-slot="color-dial" data-motion={motion} data-disabled={disabled ? "" : undefined} role="group" className={cn(
        "grid w-70 justify-items-center gap-4 text-on-surface [grid-template-areas:'code'_'wheel'_'more'] data-disabled:opacity-(--ex-disabled-content)",
        // On a short screen, the wheel goes beside the rest.
        "in-data-[slot=picker-dialog]:[@media(max-height:46rem)_and_(min-width:40rem)]:w-144 in-data-[slot=picker-dialog]:[@media(max-height:46rem)_and_(min-width:40rem)]:grid-cols-2 in-data-[slot=picker-dialog]:[@media(max-height:46rem)_and_(min-width:40rem)]:grid-rows-[auto_1fr] in-data-[slot=picker-dialog]:[@media(max-height:46rem)_and_(min-width:40rem)]:[grid-template-areas:'wheel_code'_'wheel_more']",
        className,
      )} {...props}>
      {/* The color itself, with its code to read, copy and type over. */}
      <div className="relative isolate flex h-16 w-full items-center [grid-area:code] overflow-hidden rounded-shape-large ps-5 pe-3 has-[input:focus-visible]:outline-(length:--ex-focus-ring-width) has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-(--ex-focus-ring-color)" style={{ color: isLight(color) ? "black" : "white" }}>
        <span aria-hidden="true" className="absolute inset-0 -z-10" style={{ background: `linear-gradient(${hex}, ${hex}), ${checks}` }} />
        <input
          type="text"
          dir="ltr"
          aria-label={labels.code}
          spellCheck={false}
          autoComplete="off"
          disabled={disabled}
          value={typed ?? hex.toUpperCase()}
          onChange={({ target }) => setTyped(target.value)}
          onFocus={(event) => event.target.select()}
          onBlur={take}
          onKeyDown={(event) => {
            if (event.key === "Enter" && typed !== undefined) {
              // Takes the color first. Another Enter is for the form or dialog around it.
              event.preventDefault();
              take();
            }
            if (event.key === "Escape" && typed !== undefined) {
              event.stopPropagation();
              setTyped(undefined);
            }
          }}
          className="min-w-0 flex-1 bg-transparent text-headline-small-emphasized tabular-nums outline-none selection:bg-current/25 rtl:text-right"
        />
        {hasEyeDropper && (
          <Button
            size="icon"
            variant="standard"
            motion={motion}
            disabled={disabled}
            aria-label={labels.eyeDropper}
            className="text-current!"
            onClick={async () => {
              const Dropper = (window as unknown as { EyeDropper: new () => EyeDropper }).EyeDropper;
              const next = await new Dropper().open().then(({ sRGBHex }) => parse(sRGBHex), () => undefined);
              if (next) set(next);
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m12.5 6.5 5 5M14.5 8.5 17 6a2.1 2.1 0 0 1 3 0 2.1 2.1 0 0 1 0 3l-2.5 2.500M13.5 9.500l-8 8L4.5 20l2.5-1 8-8" transform="translate(-.5 0)" />
            </svg>
          </Button>
        )}
      </div>
      <Wheel color={color} onChange={change} onDone={done} labels={labels} disabled={disabled} autoFocus={autoFocus} motion={motion} />
      <div className="flex w-full flex-col gap-4 [grid-area:more]">
        <Bar label={labels.brightness} value={color.v} onChange={(v) => change({ v })} onDone={done} disabled={disabled} handle={solid} colors={`linear-gradient(90deg, black, ${toHex({ ...color, v: 1 })})`} />
        {alpha && <Bar label={labels.opacity} value={color.a} onChange={(a) => change({ a })} onDone={done} disabled={disabled} handle={`linear-gradient(${hex}, ${hex}), ${checks}`} colors={`linear-gradient(90deg, transparent, ${solid}), ${checks}`} />}
        {swatches && (
          <div role="group" aria-label={labels.swatches} className="flex w-full flex-wrap justify-center gap-y-1">
            {swatches.map((swatch) => {
              const own = fromHex(swatch);
              if (!own) return null;
              const picked = toHex(own, alpha) === hex;
              return (
                <button
                  key={swatch}
                  type="button"
                  disabled={disabled}
                  aria-pressed={picked}
                  aria-label={`${nameOf(own, labels)} ${toHex(own)}`}
                  onClick={() => set(own)}
                  className="group/swatch focus-ring relative grid size-10 cursor-pointer place-items-center rounded-shape-full disabled:cursor-default"
                >
                  <Shape name={picked ? "cookie-9" : "circle"} motion={motion} speed="fast" style={{ color: swatch }} className={cn("size-9 transition-[scale] spring-spatial-fast [filter:drop-shadow(0_0_1px_var(--ex-color-outline))]", picked ? "scale-110" : "scale-85 group-hover/swatch:scale-100")} />
                  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" stroke={isLight(own) ? "black" : "white"} className={cn("absolute size-5 transition-[scale,opacity] spring-spatial-fast", !picked && "scale-50 opacity-0")}>
                    <path d="m6 12.5 4 4L18 8.5" />
                  </svg>
                </button>
              );
            })}
          </div>
        )}
      </div>
      {name && <input type="hidden" name={name} value={hex} disabled={disabled} />}
    </div>
  );
}

/* ---------------------------------------------------------- color picker -- */

export interface ColorPickerProps extends ColorOptions, PickerFieldProps {
  /** Called with the new color on OK. */
  onValueChange?: (value: string) => void;
  /** Names for the parts, for translation. */
  labels?: Partial<ColorPickerLabels>;
}

export function ColorPicker({ value: valueProp, defaultValue, onValueChange, alpha, swatches, labels: labelsProp, onOpenChange, ...field }: ColorPickerProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const [inner, setInner] = React.useState(defaultValue);
  const value = valueProp ?? inner;
  /** The color in the dialog, which the field takes on OK. */
  const [draft, setDraft] = React.useState<string>();
  const shown = value && fromHex(value);

  return (
    <PickerField
      {...field}
      slot="color-picker"
      text={value && <bdi dir="ltr">{value.toUpperCase()}</bdi>}
      formValue={value ?? ""}
      icon={
        <span aria-hidden="true" className="grid size-8 place-items-center">
          <Shape name={shown ? "cookie-9" : "circle"} motion={field.motion} style={shown ? { color: value } : undefined} className={cn("size-8! transition-colors spring-effects-default", shown ? "[filter:drop-shadow(0_0_1px_var(--ex-color-outline))]" : "scale-75 text-outline-variant")} />
        </span>
      }
      onOpenChange={(open) => {
        if (open) setDraft(value ?? swatches?.[0] ?? START);
        onOpenChange?.(open);
      }}
    >
      {(close) => (
        <>
          <PickerTitle>{field.label}</PickerTitle>
          <ColorDial value={draft} onValueChange={setDraft} alpha={alpha} swatches={swatches} labels={labels} motion={field.motion} autoFocus />
          <div className="flex justify-end gap-2">
            <PickerActions
              cancel={labels.cancel}
              done={labels.done}
              motion={field.motion}
              onCancel={close}
              onDone={() => {
                if (valueProp === undefined) setInner(draft);
                if (draft) onValueChange?.(draft);
                close();
              }}
            />
          </div>
        </>
      )}
    </PickerField>
  );
}
