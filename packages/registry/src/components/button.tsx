"use client";

import * as React from "react";
import { Button as BaseButton } from "@base-ui/react/button";
import { Toggle as BaseToggle } from "@base-ui/react/toggle";
import { type VariantProps, cva } from "class-variance-authority";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";
import { useComposedRef, useFluidPress } from "@/registry/lib/use-fluid";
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
    },
    compoundVariants: [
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
      { size: [...sm], className: "active:rounded-shape-small" },
      { size: [...md], className: "active:rounded-shape-medium" },
      { size: [...lg], className: "active:rounded-shape-large" },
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
    defaultVariants: { variant: "filled", size: "sm", width: "default", shape: "round", toggle: false },
  },
);

type Variants = Omit<VariantProps<typeof buttonVariants>, "toggle" | "size">;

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

export type ButtonProps = ButtonOwnProps & Sizing & Omit<BaseButton.Props, "className"> & { className?: string };
export type ToggleButtonProps = ButtonOwnProps & Sizing & Omit<BaseToggle.Props, "className"> & { className?: string };

function slots(variant: string | null | undefined, size: string | null | undefined) {
  return {
    "data-slot": "button",
    "data-variant": variant ?? "filled",
    "data-size": size ?? "sm",
    "data-icon": isIconSize(size) ? "" : undefined,
  };
}

export function Button({ className, variant, size, width, shape, motion, icon, children, disabled, ref, ...props }: ButtonProps) {
  const local = React.useRef<HTMLElement>(null);
  useFluidPress(local, motion, !disabled);
  return (
    <BaseButton
      ref={useComposedRef(local, ref)}
      {...slots(variant, size)}
      data-motion={motion}
      disabled={disabled}
      className={cn(buttonVariants({ variant, size, width, shape }), className)}
      {...props}
    >
      {icon}
      {children}
      <Ripple motion={motion} disabled={disabled} />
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
