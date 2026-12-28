"use client";

import * as React from "react";
import { Loading } from "@/registry/components/loading";
import { getSpring } from "@/registry/tokens/motion";
import { clamp, n, sidesPath } from "@/registry/lib/dial";
import { type SpringState, springSettled, stepSpring } from "@/registry/lib/spring";
import { resolveScheme } from "@/registry/lib/use-fluid";
import { type MotionProp, useMotion } from "@/registry/lib/use-motion";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Where someone is in a checkout, a setup or a long form:
 *   <Stepper label="Checkout" steps={[{ label: "Cart" }, { label: "Address" }, { label: "Payment" }]} value={step} onValueChange={setStep} />
 *
 * One blob marks the step. It has as many sides as the step's number, and to get
 * to another step it runs along the line, stretching as it goes and filling the
 * line behind it. Give the steps `content` and it also shows the right part,
 * keeping what was typed in the ones before. Set `value` to the number of steps
 * when everything is done.
 */

export interface Step {
  label: React.ReactNode;
  description?: React.ReactNode;
  /** Shown instead of the number. */
  icon?: React.ReactNode;
  /** What belongs to this step: below the steps, or under its label in a vertical stepper. */
  content?: React.ReactNode;
  optional?: boolean;
  /** Something here needs fixing. */
  error?: boolean;
  /** Something is being saved or checked. */
  busy?: boolean;
  disabled?: boolean;
}

export interface StepperLabels {
  step: (number: number, total: number) => string;
  completed: string;
  error: string;
  busy: string;
  optional: string;
}

const defaultLabels: StepperLabels = {
  step: (number, total) => `Step ${number} of ${total}`,
  completed: "Completed",
  error: "Needs attention",
  busy: "In progress",
  optional: "Optional",
};

export interface StepperProps extends Omit<React.ComponentProps<"div">, "defaultValue" | "children"> {
  steps: Step[];
  /** The current step, from 0. The number of steps means all done. */
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  orientation?: "horizontal" | "vertical";
  /** Which steps can be pressed: those already seen, all of them, or none. */
  navigation?: "visited" | "all" | "none";
  /** Accessible name of the list, e.g. "Checkout". */
  label: string;
  /** Words for screen readers, for translation. */
  labels?: Partial<StepperLabels>;
  motion?: MotionProp;
}

/** The blob's radius, in a mark 40 wide. */
const RADIUS = 21;
/** A finished stepper ends on a seal with this many sides. */
const SEAL = 12;

export function Stepper({
  steps,
  value: valueProp,
  defaultValue = 0,
  onValueChange,
  orientation = "horizontal",
  navigation = valueProp !== undefined && !onValueChange ? "none" : "visited",
  label,
  labels: labelsProp,
  motion,
  className,
  ...props
}: StepperProps) {
  const id = React.useId();
  const labels = { ...defaultLabels, ...labelsProp };
  const [inner, setInner] = React.useState(defaultValue);
  const value = clamp(valueProp ?? inner, 0, steps.length);
  const complete = value === steps.length;
  /** Where the blob is. After the last step it stays there. */
  const current = Math.min(value, steps.length - 1);
  const vertical = orientation === "vertical";

  // The furthest it has been, and which way it went last.
  const [trip, setTrip] = React.useState({ value, seen: value, back: false });
  if (trip.value !== value) setTrip({ value, seen: Math.max(trip.seen, value), back: value < trip.value });

  const go = (index: number) => {
    if (index === value) return;
    if (valueProp === undefined) setInner(index);
    onValueChange?.(index);
  };

  const list = useRunner(current, complete ? SEAL : current + 1, motion);
  const hasContent = steps.some((step) => step.content !== undefined);

  const mark = (step: Step, index: number) => {
    const done = index < value;
    const here = index === current;
    return (
      <span data-mark="" className="relative grid size-10 shrink-0 place-items-center">
        <span
          className={cn(
            "absolute inset-0 rounded-shape-full transition-[background-color,scale] spring-spatial-fast",
            here ? "scale-50 bg-transparent" : step.error ? "bg-error-container" : done ? "bg-primary-container" : "bg-surface-container-highest group-hover/step:bg-secondary-container",
          )}
        />
        {here && (
          <svg data-runner="" viewBox="-30 -30 60 60" className={cn("pointer-events-none absolute -inset-2.5 size-15 overflow-visible transition-colors spring-effects-default", step.error ? "text-error" : "text-primary")}>
            <path fill="currentColor" d={sidesPath([0, 0], RADIUS, complete ? SEAL : index + 1)} />
          </svg>
        )}
        <span
          className={cn(
            "relative grid size-full place-items-center text-title-medium tabular-nums transition-colors spring-effects-default [&_svg]:size-5",
            here ? (step.error ? "text-on-error" : "text-on-primary") : step.error ? "text-on-error-container" : done ? "text-on-primary-container" : "text-on-surface-variant",
          )}
        >
          {step.busy && here ? (
            <Loading variant="morph" size={22} role="presentation" aria-hidden="true" className="[&_[data-slot=shape]]:text-on-primary" />
          ) : (
            <>
              <span className={cn("col-start-1 row-start-1 transition-[scale,opacity] spring-spatial-fast", done && !step.error && "scale-50 opacity-0")}>{step.error ? "!" : (step.icon ?? index + 1)}</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="col-start-1 row-start-1">
                {/* Draws itself. */}
                <path d="m5.5 12.5 4.5 4.5L18.5 8" pathLength={1} strokeDasharray="1 2" className="transition-[stroke-dashoffset,opacity] spring-spatial-slow" style={done && !step.error ? { strokeDashoffset: 0 } : { strokeDashoffset: 1, opacity: 0 }} />
              </svg>
            </>
          )}
        </span>
      </span>
    );
  };

  const texts = (step: Step, index: number) => (
    <span className={cn("flex min-w-0 flex-col", vertical ? "pt-2" : "items-center text-center @max-lg/stepper:sr-only")}>
      <span id={`${id}-${index}`} className={cn("text-title-small text-balance transition-colors spring-effects-default", step.error ? "text-error" : index === value || index < value ? "text-on-surface" : "text-on-surface-variant")}>
        {step.label}
      </span>
      {(step.description ?? step.optional) && (
        <span className="text-body-small text-on-surface-variant">{step.description ?? labels.optional}</span>
      )}
      <span className="sr-only">
        {`, ${[labels.step(index + 1, steps.length), step.error ? labels.error : step.busy && index === current ? labels.busy : index < value && labels.completed].filter(Boolean).join(", ")}`}
      </span>
    </span>
  );

  return (
    <div data-slot="stepper" data-orientation={orientation} data-motion={motion} data-complete={complete ? "" : undefined} className={cn("@container/stepper w-full text-on-surface", className)} {...props}>
      <ol ref={list} aria-label={label} className={cn("flex", vertical && "flex-col")}>
        {steps.map((step, index) => {
          const open = !step.disabled && index !== value && (navigation === "all" || (navigation === "visited" && index <= trip.seen));
          const shell = cn("group/step relative flex rounded-shape-large p-2 outline-none", vertical ? "w-full items-start gap-4 text-start" : "min-w-0 max-w-full flex-col items-center gap-2");
          const inside = (
            <>
              {mark(step, index)}
              {texts(step, index)}
            </>
          );
          return (
            <li
              key={index}
              data-slot="stepper-step"
              data-state={index === value ? "current" : index < value ? "done" : "upcoming"}
              data-error={step.error ? "" : undefined}
              className={cn("relative", !vertical && "flex flex-1 basis-0 flex-col items-center", step.disabled && "opacity-(--ex-disabled-content)")}
            >
              {index < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute flex overflow-hidden rounded-shape-full bg-outline-variant",
                    vertical ? "start-[26px] top-14 bottom-[-0.125rem] w-1 flex-col" : "start-[calc(50%+1.75rem)] end-[calc(-50%+1.75rem)] top-[26px] h-1",
                  )}
                >
                  <span
                    data-line=""
                    className="rounded-shape-full bg-primary"
                    style={{ "--ex-step-fill": index < current ? 1 : 0, [vertical ? "height" : "width"]: "calc(var(--ex-step-fill) * 100%)" } as React.CSSProperties}
                  />
                </span>
              )}
              {open ? (
                <button type="button" onClick={() => go(index)} className={cn(shell, "focus-ring cursor-pointer")}>
                  {inside}
                </button>
              ) : (
                <div aria-current={index === value ? "step" : undefined} className={shell}>
                  {inside}
                </div>
              )}
              {vertical && hasContent && (
                <div
                  inert={index !== value}
                  className={cn("grid transition-[grid-template-rows,opacity] spring-spatial-default", index === value ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0")}
                >
                  <div role="group" aria-labelledby={`${id}-${index}`} className="min-h-0 overflow-hidden ps-15">
                    {index <= trip.seen && step.content !== undefined && <div className="px-1 pt-2 pb-5">{step.content}</div>}
                  </div>
                </div>
              )}
              {vertical && index < steps.length - 1 && <div className="h-3" />}
            </li>
          );
        })}
      </ol>
      {!vertical && (
        <p aria-hidden="true" className="mt-1 text-center @lg/stepper:hidden">
          <span key={current} className="block animate-fade-in">
            <span className="block text-title-small">{steps[current]?.label}</span>
            <span className="block text-body-small text-on-surface-variant">{complete ? labels.completed : labels.step(current + 1, steps.length)}</span>
          </span>
        </p>
      )}
      {!vertical && hasContent && <Panels id={id} steps={steps} value={value} seen={trip.seen} back={trip.back} motion={motion} />}
    </div>
  );
}

/** The parts below a horizontal stepper. Those already seen stay, hidden, with everything typed in them. */
function Panels({ id, steps, value, seen, back, motion }: { id: string; steps: Step[]; value: number; seen: number; back: boolean; motion?: MotionProp }) {
  const box = React.useRef<HTMLDivElement>(null);
  const { animate } = useMotion(motion);
  /** How tall it was last, also halfway through growing. */
  const height = React.useRef(0);
  React.useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => (height.current = box.current?.offsetHeight ?? 0));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);
  React.useLayoutEffect(() => {
    const element = box.current!;
    const [from, to] = [height.current, element.offsetHeight];
    if (!from || from === to) return;
    element.style.overflow = "clip";
    const growing = animate(element, { height: [`${from}px`, `${to}px`] });
    const done = () => {
      element.style.height = "";
      element.style.overflow = "";
    };
    void growing.finished.then(done, () => {});
    return () => {
      growing.cancel();
      done();
    };
  }, [value, animate]);

  return (
    <div ref={box} className="mt-4">
      {steps.map((step, index) =>
        index <= seen && step.content !== undefined ? (
          <div
            key={index}
            role="group"
            aria-labelledby={`${id}-${index}`}
            hidden={index !== value}
            className={cn(
              "transition-[translate,opacity] spring-spatial-default starting:opacity-0 [&[hidden]]:hidden",
              back ? "starting:-translate-x-8 rtl:starting:translate-x-8" : "starting:translate-x-8 rtl:starting:-translate-x-8",
            )}
          >
            {step.content}
          </div>
        ) : null,
      )}
    </div>
  );
}

/** Runs the blob from mark to mark, and the line after it. Returns a ref for the list. */
function useRunner(index: number, sides: number, motion?: MotionProp) {
  const list = React.useRef<HTMLOListElement>(null);
  const reducedMotion = useReducedMotion();
  /** Where the blob is, counted in steps, and how many sides it has. Survives a change of plan on the way. */
  const at = React.useRef<Record<"place" | "sides", SpringState>>({ place: { value: index, velocity: 0 }, sides: { value: sides, velocity: 0 } });

  React.useLayoutEffect(() => {
    const element = list.current!;
    const { place, sides: shape } = at.current;
    const marks = [...element.querySelectorAll<HTMLElement>("[data-mark]")];
    const lines = [...element.querySelectorAll<HTMLElement>("[data-line]")];
    const blob = marks[index]?.querySelector<SVGSVGElement>("[data-runner]");
    if (!blob) return;

    const rest = () => {
      Object.assign(place, { value: index, velocity: 0 });
      Object.assign(shape, { value: sides, velocity: 0 });
      blob.style.transform = "";
      blob.firstElementChild!.setAttribute("d", sidesPath([0, 0], RADIUS, sides));
      lines.forEach((line, i) => line.style.setProperty("--ex-step-fill", i < index ? "1" : "0"));
    };
    const scheme = resolveScheme(element, motion);
    if (reducedMotion || scheme === "none" || (place.value === index && shape.value === sides)) return rest();

    const spring = getSpring(scheme, "spatial", "default", element);
    /** Lines from here on are ahead of it, also when it swings a little too far. */
    const ahead = Math.max(index, Math.ceil(place.value));
    const draw = () => {
      // Measured as it goes: in a vertical stepper the marks move, too.
      const centers = marks.map((mark) => {
        const { x, y, width, height } = mark.getBoundingClientRect();
        return [x + width / 2, y + height / 2] as const;
      });
      const low = clamp(Math.floor(place.value), 0, Math.max(marks.length - 2, 0));
      const [from, to, home] = [centers[low]!, centers[low + 1] ?? centers[low]!, centers[index]!];
      const part = place.value - low;
      const [x, y] = [from[0] + (to[0] - from[0]) * part - home[0], from[1] + (to[1] - from[1]) * part - home[1]];
      // The faster, the longer.
      const along = 1 + clamp((Math.abs(place.velocity) * Math.hypot(to[0] - from[0], to[1] - from[1])) / 4200, 0, 0.55);
      const wide = Math.abs(to[0] - from[0]) > Math.abs(to[1] - from[1]);
      blob.style.transform = `translate(${n(x)}px, ${n(y)}px) scale(${n(wide ? along : 1 / along)}, ${n(wide ? 1 / along : along)})`;
      blob.firstElementChild!.setAttribute("d", sidesPath([0, 0], RADIUS, Math.max(shape.value, 1)));
      lines.forEach((line, i) => line.style.setProperty("--ex-step-fill", i < ahead ? clamp(place.value - i, 0, 1).toFixed(4) : "0"));
    };
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      const dt = clamp((now - (last || now)) / 1000, 0, 0.064);
      last = now;
      stepSpring(place, index, spring, dt);
      stepSpring(shape, sides, spring, dt);
      if (springSettled(place, index, 0.5) && springSettled(shape, sides, 1)) return rest();
      draw();
      frame = requestAnimationFrame(tick);
    };
    draw();
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [index, sides, motion, reducedMotion]);

  return list;
}
