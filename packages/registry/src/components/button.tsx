"use client";

import * as React from "react";
import { Button as BaseButton } from "@base-ui/react/button";
import { Toggle as BaseToggle } from "@base-ui/react/toggle";
import { type VariantProps, cva } from "class-variance-authority";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";
import { type Spring, type SpringState, springSettled, stepSpring } from "@/registry/lib/spring";
import { useComposedRef, useFluidPress } from "@/registry/lib/use-fluid";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { Ripple } from "@/registry/components/ripple";

/*
 * M3 Expressive button, with and without a label. Shape morphs on press
 * (corners spring toward square) and between round/square as a toggle.
 *
 * Icon buttons are the same component with an icon size, the shadcn way:
 *
 *   <Button>Save</Button>
 *   <Button size="icon" variant="standard" aria-label="Menu"><MenuIcon /></Button>
 *   <Button size="icon-md" variant="tonal" width="wide" aria-label="Edit"><EditIcon /></Button>
 *
 * `icon` is the default 40px icon button; `icon-xs` to `icon-xl` follow the
 * same 32–136px scale as the labeled sizes.
 *
 * `status` follows a press through its work. A morphing shape takes the icon's
 * place, then settles into a check mark or an error mark:
 *
 *   <Button loading={saving}>Save</Button>
 *   <Button status={status} statusText={{ loading: "Sending", success: "Sent", error: "Try again" }}>Send</Button>
 */

const sm = ["xs", "sm", "icon-xs", "icon-sm", "icon"] as const;
const md = ["md", "icon-md"] as const;
const lg = ["lg", "xl", "icon-lg", "icon-xl"] as const;

export const buttonVariants = cva(
  [
    "state-layer focus-ring relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center whitespace-nowrap",
    "transition-[border-radius,background-color,color,box-shadow,width] spring-spatial-fast",
    "disabled:cursor-default disabled:bg-on-surface/(--ex-disabled-container) disabled:text-on-surface/(--ex-disabled-content) disabled:shadow-none",
    "data-disabled:cursor-default",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        filled: "bg-primary text-on-primary",
        tonal: "bg-secondary-container text-on-secondary-container",
        outlined: "border border-outline-variant text-on-surface-variant disabled:border-on-surface/(--ex-disabled-container) disabled:bg-transparent",
        text: "text-primary disabled:bg-transparent",
        elevated: "bg-surface-container-low text-primary shadow-elevation-1 hover:shadow-elevation-2",
        /** No container, on-surface-variant: M3's standard icon button (also works with a label). */
        standard: "text-on-surface-variant disabled:bg-transparent",
      },
      size: {
        xs: "h-(--ex-control-height) [--ex-control-height:2rem] gap-1 px-3 text-label-large [&_svg]:size-5",
        sm: "h-(--ex-control-height) [--ex-control-height:2.5rem] gap-2 px-4 text-label-large [&_svg]:size-5",
        md: "h-(--ex-control-height) [--ex-control-height:3.5rem] gap-2 px-6 text-title-medium [&_svg]:size-6",
        lg: "h-(--ex-control-height) [--ex-control-height:6rem] gap-3 px-12 text-headline-small [&_svg]:size-8",
        xl: "h-(--ex-control-height) [--ex-control-height:8.5rem] gap-4 px-16 text-headline-large [&_svg]:size-10",
        "icon-xs": "h-(--ex-control-height) [--ex-control-height:2rem] [&_svg]:size-5",
        "icon-sm": "h-(--ex-control-height) [--ex-control-height:2.5rem] [&_svg]:size-6",
        icon: "h-(--ex-control-height) [--ex-control-height:2.5rem] [&_svg]:size-6",
        "icon-md": "h-(--ex-control-height) [--ex-control-height:3.5rem] [&_svg]:size-6",
        "icon-lg": "h-(--ex-control-height) [--ex-control-height:6rem] [&_svg]:size-8",
        "icon-xl": "h-(--ex-control-height) [--ex-control-height:8.5rem] [&_svg]:size-10",
      },
      /** Icon buttons only: M3's narrow, default and wide icon button widths. */
      width: {
        narrow: "",
        default: "",
        wide: "",
      },
      shape: {
        round: "rounded-pill",
        square: "",
      },
      toggle: {
        true: "",
        false: "",
      },
      status: {
        idle: "",
        loading: "",
        success: "",
        error: "",
      },
    },
    compoundVariants: [
      // Loading steps back: a quieter container, with the shape standing out where there is none.
      { status: "loading", variant: "filled", className: "bg-primary-container text-on-primary-container" },
      {
        status: "loading",
        variant: ["outlined", "text", "elevated", "standard"],
        className: "text-on-surface-variant [&_[data-slot=button-status]]:text-primary",
      },
      // Success comes back in the button's own colors, and errors in the matching error roles.
      { status: "success", variant: ["outlined", "standard"], className: "text-primary" },
      { status: "error", variant: "filled", className: "bg-error text-on-error" },
      { status: "error", variant: "tonal", className: "bg-error-container text-on-error-container" },
      { status: "error", variant: ["outlined", "text", "elevated", "standard"], className: "text-error" },
      { status: "error", variant: "outlined", className: "border-error" },
      // Icon button widths per size.
      { size: "icon-xs", width: "narrow", className: "w-7" },
      { size: "icon-xs", width: "default", className: "w-8" },
      { size: "icon-xs", width: "wide", className: "w-10" },
      { size: ["icon-sm", "icon"], width: "narrow", className: "w-8" },
      { size: ["icon-sm", "icon"], width: "default", className: "w-10" },
      { size: ["icon-sm", "icon"], width: "wide", className: "w-13" },
      { size: "icon-md", width: "narrow", className: "w-12" },
      { size: "icon-md", width: "default", className: "w-14" },
      { size: "icon-md", width: "wide", className: "w-18" },
      { size: "icon-lg", width: "narrow", className: "w-16" },
      { size: "icon-lg", width: "default", className: "w-24" },
      { size: "icon-lg", width: "wide", className: "w-32" },
      { size: "icon-xl", width: "narrow", className: "w-26" },
      { size: "icon-xl", width: "default", className: "w-34" },
      { size: "icon-xl", width: "wide", className: "w-46" },
      // Resting square corners.
      { shape: "square", size: [...sm], className: "rounded-shape-medium" },
      { shape: "square", size: [...md], className: "rounded-shape-large" },
      { shape: "square", size: [...lg], className: "rounded-shape-extra-large" },
      // Pressed corners (both shapes morph toward the same pressed radius).
      { status: ["idle", "success", "error"], size: [...sm], className: "active:rounded-shape-small" },
      { status: ["idle", "success", "error"], size: [...md], className: "active:rounded-shape-medium" },
      { status: ["idle", "success", "error"], size: [...lg], className: "active:rounded-shape-large" },
      // Selected toggles swap round ↔ square.
      { toggle: true, shape: "round", size: [...sm], className: "data-pressed:rounded-shape-medium" },
      { toggle: true, shape: "round", size: [...md], className: "data-pressed:rounded-shape-large" },
      { toggle: true, shape: "round", size: [...lg], className: "data-pressed:rounded-shape-extra-large" },
      { toggle: true, shape: "square", className: "data-pressed:rounded-pill" },
      // Toggle colors: unselected → selected.
      { toggle: true, variant: "filled", className: "bg-surface-container text-on-surface-variant data-pressed:bg-primary data-pressed:text-on-primary" },
      { toggle: true, variant: "tonal", className: "data-pressed:bg-secondary data-pressed:text-on-secondary" },
      { toggle: true, variant: "outlined", className: "data-pressed:border-transparent data-pressed:bg-inverse-surface data-pressed:text-inverse-on-surface" },
      { toggle: true, variant: "elevated", className: "data-pressed:bg-primary data-pressed:text-on-primary" },
      { toggle: true, variant: "standard", className: "data-pressed:text-primary" },
    ],
    defaultVariants: { variant: "filled", size: "sm", width: "default", shape: "round", toggle: false, status: "idle" },
  },
);

type Variants = Omit<VariantProps<typeof buttonVariants>, "toggle" | "size" | "status">;

export type ButtonSize = "xs" | "sm" | "md" | "lg" | "xl";
export type ButtonStatus = "idle" | "loading" | "success" | "error";
export type IconButtonSize = "icon" | "icon-xs" | "icon-sm" | "icon-md" | "icon-lg" | "icon-xl";

/** Whether a size is an icon button size. */
export const isIconSize = (size: string | null | undefined): size is IconButtonSize => Boolean(size?.startsWith("icon"));

/**
 * Labeled sizes take a label; icon sizes have no visible text, so they need
 * an accessible name (`aria-label` or `aria-labelledby`).
 */
type Sizing =
  | { size?: ButtonSize | null }
  | ({ size: IconButtonSize } & ({ "aria-label": string } | { "aria-labelledby": string }));

interface ButtonOwnProps extends Variants {
  /** Motion scheme for this button's transitions and ripple. */
  motion?: MotionProp;
  /** Leading icon (labeled sizes). For icon buttons, pass the icon as the child. */
  icon?: React.ReactNode;
}

export type ButtonProps = ButtonOwnProps &
  Sizing &
  Omit<BaseButton.Props, "className"> & {
    className?: string;
    /**
     * How the work this button started is going. `loading` shows a morphing shape and ignores presses, but keeps
     * keyboard focus. `success` and `error` show a mark until you change the status, and can be pressed again.
     */
    status?: ButtonStatus;
    /** Labels to show instead of the button's own, per status. Without them the button never changes size. */
    statusText?: Partial<Record<Exclude<ButtonStatus, "idle">, React.ReactNode>>;
    /** Shorthand for `status="loading"`. Wins over `status` while it's on. */
    loading?: boolean;
  };
export type ToggleButtonProps = ButtonOwnProps & Sizing & Omit<BaseToggle.Props, "className"> & { className?: string };

function slots(variant: string | null | undefined, size: string | null | undefined) {
  return {
    "data-slot": "button",
    "data-variant": variant ?? "filled",
    "data-size": size ?? "sm",
    "data-icon": isIconSize(size) ? "" : undefined,
  };
}

/** The outlines the status shape morphs through, as [lobes, depth]: cookie, pentagon, sunny, clover, oval. */
const statusShapes = [[9, 0.06], [5, 0.045], [8, 0.1], [4, 0.1], [2, 0.16]] as const;
/** The one each status starts from or settles on, and the mark cut out of it. */
const restingShape = { loading: 0, success: 0, error: 2 };
const marks = { success: "M7.3 12.5 10.6 15.7 16.7 8.8", error: "M12 7v6.2M12 16.8v.01" };

/** M3's loading indicator timing. */
const morphEvery = 650;
const morphSpring: Spring = { dampingRatio: 0.6, stiffness: 200 };
const shakeSpring: Spring = { dampingRatio: 0.25, stiffness: 900 };

/** The outline for a blend of those shapes, given how much of each to use. */
function statusOutline(amounts: readonly number[]) {
  const reach = 11 / statusShapes.reduce((sum, [, depth], i) => sum + depth * amounts[i]!, 1);
  const points: string[] = [];
  for (let step = 0; step < 90; step++) {
    const angle = (step / 90) * Math.PI * 2;
    const r = reach * statusShapes.reduce((sum, [lobes, depth], i) => sum + depth * amounts[i]! * Math.cos(lobes * angle), 1);
    points.push(`${(12 + r * Math.cos(angle)).toFixed(2)} ${(12 + r * Math.sin(angle)).toFixed(2)}`);
  }
  return `M${points.join("L")}Z`;
}

const only = (index: number) => statusShapes.map((_, i) => Number(i === index));

/**
 * M3's loading indicator at icon size, which settles into a mark when the work
 * ends: success pops, an error shakes. The outlines are plain waves, not the
 * Material shape set `Loading` uses, so a button doesn't ship that data.
 */
function StatusShape({ status }: { status: Exclude<ButtonStatus, "idle"> }) {
  const body = React.useRef<SVGGElement>(null);
  const path = React.useRef<SVGPathElement>(null);
  const mask = React.useId();
  const reducedMotion = useReducedMotion();
  const [initial] = React.useState(() => only(restingShape[status]));
  // Kept across statuses, so the shape that was loading is the one that turns into the mark.
  const live = React.useRef<Record<"pop" | "shake" | "turn", SpringState> & { amounts: SpringState[]; turns: number }>(null);

  React.useEffect(() => {
    live.current ??= {
      amounts: initial.map((value) => ({ value, velocity: 0 })),
      pop: { value: 1, velocity: 0 },
      shake: { value: 0, velocity: 0 },
      turn: { value: 0, velocity: 0 },
      turns: 0,
    };
    const { amounts, pop, shake, turn } = live.current;
    let shape = restingShape[status];
    if (reducedMotion) {
      path.current?.setAttribute("d", statusOutline(only(shape)));
      return;
    }
    if (status === "success") pop.velocity = 4;
    if (status === "error") shake.velocity = 110;

    let last = performance.now();
    let morphed = last - morphEvery;
    let frame = requestAnimationFrame(function tick(now) {
      const dt = Math.min(Math.max(now - last, 0) / 1000, 0.064);
      last = now;
      if (status === "loading" && now - morphed >= morphEvery) {
        morphed = now;
        shape = (shape + 1) % statusShapes.length;
        live.current!.turns++;
      }
      const target = live.current!.turns * 90;
      amounts.forEach((amount, i) => stepSpring(amount, Number(i === shape), morphSpring, dt));
      stepSpring(pop, 1, morphSpring, dt);
      stepSpring(shake, 0, shakeSpring, dt);
      stepSpring(turn, target, morphSpring, dt);
      path.current?.setAttribute("d", statusOutline(amounts.map((amount) => amount.value)));
      // A quarter turn with every morph, on top of the steady spin.
      path.current?.setAttribute("transform", `rotate(${(turn.value % 360).toFixed(1)} 12 12)`);
      body.current?.setAttribute(
        "transform",
        `translate(${(12 + shake.value).toFixed(2)} 12) scale(${pop.value.toFixed(3)}) translate(-12 -12)`,
      );
      const settled =
        status !== "loading" &&
        amounts.every((amount, i) => springSettled(amount, Number(i === shape), 1)) &&
        springSettled(pop, 1, 1) &&
        springSettled(shake, 0, 1) &&
        springSettled(turn, target, 90);
      if (!settled) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [status, reducedMotion, initial]);

  const loading = status === "loading";
  return (
    <svg
      data-slot="button-status"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cn("overflow-visible transition-[scale] spring-spatial-fast starting:scale-50", loading && "motion-reduce:animate-pulse")}
    >
      <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <path fill="white" d="M0 0h24v24H0z" />
        {!loading && (
          <path
            key={status}
            d={marks[status]}
            pathLength={1}
            strokeDasharray="1 2"
            fill="none"
            stroke="black"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="transition-[stroke-dashoffset] spring-effects-slow [stroke-dashoffset:0] starting:[stroke-dashoffset:1.2]"
          />
        )}
      </mask>
      <g ref={body} mask={`url(#${mask})`}>
        <g
          className="origin-center [transform-box:view-box] motion-safe:[animation:ex-progress-spin_4.6s_linear_infinite]"
          // Paused, not removed: the shape stops where it is instead of jumping upright.
          style={loading ? undefined : { animationPlayState: "paused" }}
        >
          <path ref={path} fill="currentColor" d={statusOutline(initial)} />
        </g>
      </g>
    </svg>
  );
}

/** One of the labels that trade places: its width springs open or shut. */
function LabelSwap({ show, children }: { show: boolean; children: React.ReactNode }) {
  return (
    <span
      aria-hidden={show ? undefined : true}
      className={cn("grid transition-[grid-template-columns,opacity] spring-spatial-fast", show ? "grid-cols-[1fr]" : "grid-cols-[0fr] opacity-0")}
    >
      <span className="overflow-hidden">{children}</span>
    </span>
  );
}

export function Button({
  className,
  variant,
  size,
  width,
  shape,
  motion,
  icon,
  children,
  disabled,
  status,
  statusText,
  loading,
  focusableWhenDisabled,
  ref,
  ...props
}: ButtonProps) {
  const local = React.useRef<HTMLElement>(null);
  const current = loading ? "loading" : (status ?? "idle");
  const busy = current === "loading";
  const inert = Boolean(disabled) || busy;
  useFluidPress(local, motion, !inert);

  // Success swaps round ↔ square, like a selected toggle.
  const corners = current === "success" ? (shape === "square" ? "round" : "square") : shape;
  const mark = current === "idle" ? null : <StatusShape status={current} />;
  const swaps = statusText !== undefined && !isIconSize(size);
  const label = current !== "idle" && statusText?.[current] != null ? current : "idle";
  // With no icon to stand in for, the shape covers the content, which stays to hold the width and the name.
  const covers = !swaps && (!icon || isIconSize(size)) && (loading !== undefined || status !== undefined);

  return (
    <BaseButton
      ref={useComposedRef(local, ref)}
      {...slots(variant, size)}
      data-motion={motion}
      data-status={mark ? current : undefined}
      aria-busy={busy || undefined}
      disabled={inert}
      // Loading must not drop keyboard focus, which a native `disabled` would.
      focusableWhenDisabled={focusableWhenDisabled ?? (busy && !disabled)}
      className={cn(buttonVariants({ variant, size, width, shape: corners, status: current }), className)}
      {...props}
    >
      {covers ? (
        <>
          <span className={cn("inline-flex items-center justify-center gap-[inherit] transition-opacity spring-effects-fast", mark && "opacity-0")}>
            {icon}
            {children}
          </span>
          {mark && <span className="absolute inset-0 flex items-center justify-center">{mark}</span>}
        </>
      ) : (
        <>
          {mark ?? icon}
          {swaps ? (
            <span className="inline-flex">
              <LabelSwap show={label === "idle"}>{children}</LabelSwap>
              {(["loading", "success", "error"] as const).map(
                (name) => statusText[name] != null && <LabelSwap key={name} show={label === name}>{statusText[name]}</LabelSwap>,
              )}
            </span>
          ) : (
            children
          )}
        </>
      )}
      <Ripple motion={motion} disabled={inert} />
    </BaseButton>
  );
}

/** A button with a selected state (`aria-pressed`). Use `pressed`/`onPressedChange` or `defaultPressed`. Takes icon sizes too. */
export function ToggleButton({ className, variant, size, width, shape, motion, icon, children, disabled, ref, ...props }: ToggleButtonProps) {
  const local = React.useRef<HTMLElement>(null);
  useFluidPress(local, motion, !disabled);
  return (
    <BaseToggle
      ref={useComposedRef(local, ref)}
      {...slots(variant, size)}
      data-motion={motion}
      disabled={disabled}
      className={cn(buttonVariants({ variant, size, width, shape, toggle: true }), className)}
      {...props}
    >
      {icon}
      {children}
      <Ripple motion={motion} disabled={disabled} />
    </BaseToggle>
  );
}
