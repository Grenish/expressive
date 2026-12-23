"use client";

import * as React from "react";
import { Field } from "@base-ui/react/field";
import { NumberField as BaseNumberField } from "@base-ui/react/number-field";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";

/*
 * A text field for numbers, with buttons to step it. It shares its sizes,
 * surfaces and label placements with TextField, Select and Combobox.
 *
 *   <NumberField label="Quantity" defaultValue={1} min={1} max={20} />
 *   <NumberField label="Guests" controls="split" />
 *   <NumberField label="Price" format={{ style: "currency", currency: "EUR" }} step={0.5} />
 *
 * Base UI owns the parsing, so `format` and `locale` work while typing too.
 * Hold a button to keep stepping. Arrow keys step, Shift steps by `largeStep`,
 * Alt by `smallStep`, and Home and End jump to `min` and `max`.
 */

export interface NumberFieldProps extends Omit<BaseNumberField.Root.Props, "className" | "children" | "render" | "style"> {
  label: string;
  variant?: "filled" | "outlined" | "soft" | "pill" | "underlined";
  size?: "sm" | "md" | "lg";
  labelPlacement?: "inside" | "outside";
  /** Where the buttons go: both at the `end`, `split` around a centered value, or `none`. */
  controls?: "end" | "split" | "none";
  placeholder?: string;
  supportingText?: React.ReactNode;
  /** Replaces supportingText while invalid. */
  errorText?: React.ReactNode;
  invalid?: boolean;
  leadingIcon?: React.ReactNode;
  /** Accessible names of the buttons. Default: "Decrease" and "Increase" with the label. */
  decreaseLabel?: string;
  increaseLabel?: string;
  motion?: MotionProp;
  className?: string;
}

const heights = {
  inside: { sm: "[--ex-control-height:3rem]", md: "[--ex-control-height:3.5rem]", lg: "[--ex-control-height:4rem]" },
  outside: { sm: "[--ex-control-height:2.5rem]", md: "[--ex-control-height:3rem]", lg: "[--ex-control-height:3.5rem]" },
};

const variants = {
  filled: "rounded-t-shape-medium bg-surface-container-highest/80 hover:bg-surface-container-highest",
  outlined: "rounded-shape-medium",
  soft: "rounded-shape-large bg-surface-container-high hover:bg-surface-container-highest",
  pill: "rounded-pill bg-surface-container-high hover:bg-surface-container-highest",
  underlined: "bg-transparent",
};

function StepIcon({ plus }: { plus?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-5">
      <path d={plus ? "M12 5v14M5 12h14" : "M5 12h14"} />
    </svg>
  );
}

export function NumberField({
  label,
  variant = "filled",
  size = "md",
  labelPlacement = "inside",
  controls = "end",
  placeholder,
  supportingText,
  errorText,
  invalid,
  leadingIcon,
  decreaseLabel = `Decrease ${label}`,
  increaseLabel = `Increase ${label}`,
  disabled,
  readOnly,
  required,
  motion,
  className,
  ...root
}: NumberFieldProps) {
  const inside = labelPlacement === "inside";
  const outlined = variant === "outlined";
  const underline = variant === "underlined" || variant === "filled";
  const stepper = !readOnly && controls !== "none";
  const split = stepper && controls === "split";

  // Pressing squares the button's corners, like Button.
  const button = cn(
    "state-layer relative z-10 flex h-(--ex-control-height) w-(--ex-control-height) shrink-0 cursor-pointer select-none items-center justify-center rounded-pill text-on-surface-variant",
    "transition-[border-radius,color,opacity] spring-spatial-fast hover:text-on-surface active:rounded-shape-small",
    // Reaches past the visible circle to a comfortable touch target.
    "after:absolute after:-inset-1",
    "data-disabled:cursor-default data-disabled:rounded-pill data-disabled:text-on-surface-variant data-disabled:opacity-(--ex-disabled-content) group-data-disabled/number:opacity-100",
    size === "sm" || (size === "md" && !inside) ? "[--ex-control-height:2rem]" : "[--ex-control-height:2.5rem]",
  );
  const decrement = (
    <BaseNumberField.Decrement data-slot="number-field-decrement" aria-label={decreaseLabel} className={button}>
      <StepIcon />
    </BaseNumberField.Decrement>
  );

  const labelContent = (
    <>
      {label}
      {required && <span aria-hidden="true" className="ms-0.5 text-error">*</span>}
    </>
  );

  return (
    <Field.Root
      data-slot="number-field"
      data-variant={variant}
      data-size={size}
      data-label-placement={labelPlacement}
      data-controls={controls}
      data-motion={motion}
      invalid={invalid}
      disabled={disabled}
      className={cn(
        "group/number flex w-full min-w-0 flex-col gap-1.5 data-disabled:opacity-(--ex-disabled-content)",
        invalid ? "[--number-accent:var(--ex-color-error)]" : "[--number-accent:var(--ex-color-primary)]",
        className,
      )}
    >
      {!inside && (
        <Field.Label data-slot="number-field-label" className="w-fit text-label-large text-on-surface group-data-invalid/number:text-error">
          {labelContent}
        </Field.Label>
      )}
      <BaseNumberField.Root {...root} disabled={disabled} readOnly={readOnly} required={required}>
        <BaseNumberField.Group
          data-slot="number-field-container"
          className={cn(
            "group/box relative flex h-(--ex-control-height) min-w-0 items-center",
            "transition-[background-color,box-shadow] spring-effects-fast group-data-disabled/number:pointer-events-none",
            variant === "underlined" ? "[--number-pad:0rem]" : variant === "pill" || size === "lg" ? "[--number-pad:1.25rem]" : "[--number-pad:1rem]",
            // The buttons sit as far from the ends as from the top and bottom.
            size === "lg" ? "[--number-edge:0.75rem]" : "[--number-edge:0.5rem]",
            leadingIcon && !split ? "[--number-start:calc(var(--number-pad)+2.25rem)]" : "[--number-start:var(--number-pad)]",
            variants[variant],
            outlined && !inside && "bg-surface-container-lowest/80",
            readOnly && "bg-transparent hover:bg-transparent",
            underline && [
              "before:pointer-events-none before:absolute before:inset-x-0 before:bottom-0 before:h-px before:bg-outline",
              "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:scale-x-0 after:bg-(--number-accent) after:transition-transform after:spring-spatial-fast",
              "has-[input:focus]:after:scale-x-100 group-data-invalid/number:after:scale-x-100",
            ],
            !underline && !outlined && [
              "ring-1 ring-outline-variant/60 ring-inset group-data-invalid/number:ring-error",
              "has-[input:focus]:ring-2 has-[input:focus]:ring-(--number-accent)",
            ],
            heights[labelPlacement][size],
          )}
        >
          {leadingIcon && !split && (
            <span
              data-slot="number-field-leading"
              aria-hidden="true"
              className="pointer-events-none absolute start-(--number-pad) flex size-6 items-center justify-center text-on-surface-variant [&_svg]:size-5"
            >
              {leadingIcon}
            </span>
          )}
          {split && <span className="flex shrink-0 ps-(--number-edge)">{decrement}</span>}
          <BaseNumberField.Input
            data-slot="number-field-input"
            // A blank placeholder keeps :placeholder-shown meaningful for the floating label.
            placeholder={placeholder || " "}
            className={cn(
              "h-full min-w-0 flex-1 bg-transparent text-on-surface tabular-nums caret-(--number-accent) outline-none placeholder:text-on-surface-variant",
              size === "sm" ? "text-body-medium" : "text-body-large",
              split ? "px-1 text-center" : "ps-(--number-start) pe-2",
              inside && "placeholder:opacity-0 focus:placeholder:opacity-100",
              inside && !outlined && (size === "lg" ? "pt-5" : "pt-4"),
              // The value leans the way it is being stepped.
              "transition-[translate] spring-spatial-fast",
              "group-has-[[data-slot=number-field-increment]:active]/box:-translate-y-0.5 group-has-[[data-slot=number-field-decrement]:active]/box:translate-y-0.5",
            )}
          />
          {stepper && (
            <span className="flex shrink-0 gap-1 pe-(--number-edge)">
              {!split && decrement}
              <BaseNumberField.Increment data-slot="number-field-increment" aria-label={increaseLabel} className={button}>
                <StepIcon plus />
              </BaseNumberField.Increment>
            </span>
          )}
          {outlined && (
            <fieldset
              aria-hidden="true"
              data-slot="number-field-outline"
              className={cn(
                "pointer-events-none absolute inset-x-0 bottom-0 m-0 min-w-0 rounded-[inherit] border border-outline/80 px-[calc(var(--number-pad)-0.25rem)] transition-colors spring-effects-fast",
                inside ? "-top-1.5" : "top-0",
                readOnly && "border-dashed",
                "group-hover/box:border-on-surface group-has-[input:focus]/box:border-2 group-has-[input:focus]/box:border-(--number-accent) group-data-invalid/number:border-error",
              )}
            >
              {inside && (
                <legend
                  className={cn(
                    "block h-3 max-w-0 overflow-hidden text-body-small whitespace-nowrap opacity-0 transition-[max-width] spring-spatial-fast",
                    "group-has-[:is(input:focus,input:not(:placeholder-shown))]/box:max-w-full",
                    split && "mx-auto",
                  )}
                >
                  <span className="px-1">{labelContent}</span>
                </legend>
              )}
            </fieldset>
          )}
          {inside && (
            <Field.Label
              data-slot="number-field-label"
              className={cn(
                "pointer-events-none absolute top-1/2 -translate-y-1/2 truncate text-on-surface-variant",
                split ? "inset-x-[calc(var(--number-edge)+2.75rem)] text-center" : "start-(--number-start)",
                !split && (stepper ? "end-24" : "end-(--number-pad)"),
                "transition-[top,inset-inline-start,font-size,line-height,color] spring-spatial-fast",
                size === "sm" ? "text-body-medium" : "text-body-large",
                "group-has-[:is(input:focus,input:not(:placeholder-shown))]/box:text-body-small",
                "group-has-[input:focus]/box:text-(--number-accent) group-data-invalid/number:text-error",
                outlined
                  ? "group-has-[:is(input:focus,input:not(:placeholder-shown))]/box:top-0"
                  : "group-has-[:is(input:focus,input:not(:placeholder-shown))]/box:top-[calc(var(--ex-control-height)/2-0.625rem)]",
                outlined && !split && "group-has-[:is(input:focus,input:not(:placeholder-shown))]/box:start-(--number-pad)",
              )}
            >
              {labelContent}
            </Field.Label>
          )}
        </BaseNumberField.Group>
      </BaseNumberField.Root>
      {supportingText && !invalid && <Field.Description className="px-4 text-body-small text-on-surface-variant">{supportingText}</Field.Description>}
      {invalid && errorText && <Field.Error match className="px-4 text-body-small text-error">{errorText}</Field.Error>}
    </Field.Root>
  );
}
