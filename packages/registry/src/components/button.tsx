"use client";

import * as React from "react";
import { Button as BaseButton } from "@base-ui/react/button";
import { Toggle as BaseToggle } from "@base-ui/react/toggle";
import { type VariantProps, cva } from "class-variance-authority";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";
import { type Spring, stepSpring } from "@/registry/lib/spring";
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
 * `loading` puts a morphing shape where the icon was and ignores presses. The
 * button keeps its size and its focus:
 *
 *   <Button icon={<SendIcon />} loading={sending} loadingText="Sending…">Send</Button>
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
      loading: {
        true: "",
        false: "",
      },
    },
    compoundVariants: [
      // Loading: containers keep their own text color, which the shape shares; elsewhere it stands out in primary.
      { loading: true, variant: "filled", className: "bg-primary-container text-on-primary-container" },
      {
        loading: true,
        variant: ["outlined", "text", "elevated", "standard"],
        className: "text-on-surface-variant [&_[data-slot=button-loading]]:text-primary",
      },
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
      { loading: false, size: [...sm], className: "active:rounded-shape-small" },
      { loading: false, size: [...md], className: "active:rounded-shape-medium" },
      { loading: false, size: [...lg], className: "active:rounded-shape-large" },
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
    defaultVariants: { variant: "filled", size: "sm", width: "default", shape: "round", toggle: false, loading: false },
  },
);

type Variants = Omit<VariantProps<typeof buttonVariants>, "toggle" | "size" | "loading">;

export type ButtonSize = "xs" | "sm" | "md" | "lg" | "xl";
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
    /** Work is under way: show a morphing shape and ignore presses. The button keeps keyboard focus. */
    loading?: boolean;
    /** Replaces the label while loading, e.g. "Sending…". Without it the size never changes. */
    loadingText?: React.ReactNode;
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

/** The outlines the loading indicator morphs through, as [lobes, depth]: cookie, pentagon, sunny, clover, oval. */
const loadingShapes = [[9, 0.06], [5, 0.045], [8, 0.1], [4, 0.1], [2, 0.16]] as const;
/** M3's loading indicator timing. */
const morphEvery = 650;
const morphSpring: Spring = { dampingRatio: 0.6, stiffness: 200 };

/** The outline `mix` of the way from shape `index` to the next. A spring can carry it past 1. */
function loadingOutline(index: number, mix: number) {
  const [fromLobes, fromDepth] = loadingShapes[index % loadingShapes.length]!;
  const [toLobes, toDepth] = loadingShapes[(index + 1) % loadingShapes.length]!;
  const reach = 11 / (1 + fromDepth + (toDepth - fromDepth) * mix);
  const points: string[] = [];
  for (let i = 0; i < 90; i++) {
    const angle = (i / 90) * Math.PI * 2;
    const r = reach * (1 + fromDepth * (1 - mix) * Math.cos(fromLobes * angle) + toDepth * mix * Math.cos(toLobes * angle));
    points.push(`${(12 + r * Math.cos(angle)).toFixed(2)} ${(12 + r * Math.sin(angle)).toFixed(2)}`);
  }
  return `M${points.join("L")}Z`;
}

/**
 * M3's loading indicator at icon size. The outlines are plain waves, not the
 * Material shape set `Loading` uses, so a button doesn't ship that data.
 */
function LoadingShape() {
  const path = React.useRef<SVGPathElement>(null);
  const reducedMotion = useReducedMotion();

  React.useEffect(() => {
    if (reducedMotion) return;
    const mix = { value: 0, velocity: 0 };
    let index = 0;
    let started = performance.now();
    let last = started;
    let frame = requestAnimationFrame(function tick(now) {
      stepSpring(mix, 1, morphSpring, Math.min(Math.max(now - last, 0) / 1000, 0.064));
      last = now;
      if (now - started >= morphEvery) {
        started = now;
        index++;
        mix.value = mix.velocity = 0;
      }
      path.current?.setAttribute("d", loadingOutline(index, mix.value));
      // A quarter turn with every morph, on top of the steady spin.
      path.current?.setAttribute("transform", `rotate(${(((index + mix.value) * 90) % 360).toFixed(1)} 12 12)`);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [reducedMotion]);

  return (
    <svg
      data-slot="button-loading"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="currentColor"
      className={cn(
        "transition-[scale] spring-spatial-fast starting:scale-50",
        "motion-safe:[animation:ex-progress-spin_4.6s_linear_infinite] motion-reduce:animate-pulse",
      )}
    >
      <path ref={path} d={loadingOutline(0, 0)} />
    </svg>
  );
}

/** One of two labels that trade places: its width springs open or shut. */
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
  loading = false,
  loadingText,
  focusableWhenDisabled,
  ref,
  ...props
}: ButtonProps) {
  const local = React.useRef<HTMLElement>(null);
  const inert = Boolean(disabled) || loading;
  useFluidPress(local, motion, !inert);

  const swaps = loadingText !== undefined && !isIconSize(size);
  // With no icon to stand in for, the shape covers the content, which stays to hold the width and the name.
  const covers = loading && !swaps && (!icon || isIconSize(size));

  return (
    <BaseButton
      ref={useComposedRef(local, ref)}
      {...slots(variant, size)}
      data-motion={motion}
      data-loading={loading ? "" : undefined}
      aria-busy={loading || undefined}
      disabled={inert}
      // Loading must not drop keyboard focus, which a native `disabled` would.
      focusableWhenDisabled={focusableWhenDisabled ?? (loading && !disabled)}
      className={cn(buttonVariants({ variant, size, width, shape, loading }), className)}
      {...props}
    >
      {covers ? (
        <>
          <span className="inline-flex items-center justify-center gap-[inherit] opacity-0">
            {icon}
            {children}
          </span>
          <span className="absolute inset-0 flex items-center justify-center">
            <LoadingShape />
          </span>
        </>
      ) : (
        <>
          {loading ? <LoadingShape /> : icon}
          {swaps ? (
            <span className="inline-flex">
              <LabelSwap show={!loading}>{children}</LabelSwap>
              <LabelSwap show={loading}>{loadingText}</LabelSwap>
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
