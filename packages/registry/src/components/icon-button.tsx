"use client";

import { type ButtonProps, Button, type ToggleButtonProps, ToggleButton, buttonVariants } from "@/registry/components/button";

/*
 * Icon buttons are part of Button now, the shadcn way:
 *
 *   <Button size="icon" variant="standard" aria-label="Menu"><MenuIcon /></Button>
 *
 * This file keeps the old `IconButton` API working (size `xs`–`xl`, default
 * variant `standard`) by rendering that Button. New code should use Button.
 */

type LegacySize = "xs" | "sm" | "md" | "lg" | "xl";
type LegacyVariant = "standard" | "filled" | "tonal" | "outlined";
type AccessibleName = { "aria-label": string } | { "aria-labelledby": string };

type Legacy<P> = Omit<P, "size" | "variant" | "icon"> & { size?: LegacySize | null; variant?: LegacyVariant | null } & AccessibleName;

const iconSize = (size: LegacySize | null | undefined) => `icon-${size ?? "sm"}` as const;

/** @deprecated Use `<Button size="icon">` (see button.tsx). */
export type IconButtonProps = Legacy<ButtonProps>;
/** @deprecated Use `<ToggleButton size="icon">` (see button.tsx). */
export type ToggleIconButtonProps = Legacy<ToggleButtonProps>;

/** @deprecated Use `<Button size="icon">`. */
export function IconButton({ size, variant, ...props }: IconButtonProps) {
  // The accessible name was checked by IconButtonProps; pass everything through as Button props.
  return <Button {...({ ...props, size: iconSize(size), variant: variant ?? "standard" } as ButtonProps)} />;
}

/** @deprecated Use `<ToggleButton size="icon">`. */
export function ToggleIconButton({ size, variant, ...props }: ToggleIconButtonProps) {
  return <ToggleButton {...({ ...props, size: iconSize(size), variant: variant ?? "standard" } as ToggleButtonProps)} />;
}

/** @deprecated Use `buttonVariants({ size: "icon" })`. */
export const iconButtonVariants = ({
  size,
  variant,
  ...rest
}: { size?: LegacySize | null; variant?: LegacyVariant | null; width?: "narrow" | "default" | "wide" | null; shape?: "round" | "square" | null; toggle?: boolean | null } = {}) =>
  buttonVariants({ ...rest, size: iconSize(size), variant: variant ?? "standard" });
