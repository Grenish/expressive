"use client";

import * as React from "react";
import { Field } from "@base-ui/react/field";
import { cn } from "@/registry/lib/utils";
import { useAutosize } from "@/registry/lib/use-autosize";
import { useComposedRef } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";

export type TextFieldVariant = "filled" | "outlined" | "soft" | "pill" | "underlined";
export type TextFieldSize = "sm" | "md" | "lg";
export type TextFieldLabelPlacement = "inside" | "outside";

export interface TextFieldProps extends Omit<Field.Control.Props, "className" | "children" | "size" | "prefix"> {
  label: string;
  /** Visual container style. */
  variant?: TextFieldVariant;
  /** Field density. */
  size?: TextFieldSize;
  /** Floating label inside the field, or static label above it. */
  labelPlacement?: TextFieldLabelPlacement;
  supportingText?: React.ReactNode;
  /** Shown instead of `supportingText` when `invalid`. */
  errorText?: React.ReactNode;
  invalid?: boolean;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  /** Static text shown before the value inside the field (e.g. `"$"` or `"https://"`). */
  prefix?: React.ReactNode;
  /** Static text shown after the value inside the field (e.g. `"USD"` or `".dev"`). */
  suffix?: React.ReactNode;
  /** Show a clear button when the field has a value. */
  clearable?: boolean;
  /** Called when the clear button is pressed. */
  onClear?: () => void;
  /** Show a password visibility toggle. Defaults to `true` when `type="password"`. */
  passwordToggle?: boolean;
  /** Show a live character counter aligned opposite the supporting text. Uses `maxLength` when set. */
  showCount?: boolean;
  motion?: MotionProp;
  className?: string;
  /**
   * Kept for backward compatibility; `outlined` now cuts a real transparent notch
   * in its border, so it works on any surface without specifying a background color.
   */
  labelBackground?: string;
  /** Render a <textarea> that grows with its text. */
  multiline?: boolean;
  /** multiline: the lines it shows when empty. */
  rows?: number;
  /** multiline: stop growing after this many lines and scroll instead. */
  maxRows?: number;
}

function stringLength(value: unknown): number {
  if (value == null) return 0;
  return String(value).length;
}

function ClearIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="size-4">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-[18px]">
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-[18px]">
      <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
      <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
      <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
      <path d="m2 2 20 20" />
    </svg>
  );
}

function ErrorIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="mt-0.5 size-3.5 shrink-0">
      <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 15a1.15 1.15 0 1 1 1.15-1.15A1.15 1.15 0 0 1 12 17Zm1-4.5a1 1 0 0 1-2 0v-5a1 1 0 0 1 2 0Z" />
    </svg>
  );
}

/*
 * Modern Material 3 Expressive text fields built on Base UI Field.
 *
 * Variants:
 *   filled      tonal container with generous top corners and a center-blooming spring bar
 *   outlined    crisp rounded border with a true transparent label notch and focus halo
 *   soft        borderless rounded surface that lifts into crisp contrast on focus
 *   pill        capsule field for search, quick capture and auth (gracefully rounds on multiline)
 *   underlined  minimal editorial hairline with a center-blooming spring bar
 *
 * Supports inside floating labels or outside static labels, three densities,
 * prefix/suffix adornments, clearable actions, automatic password reveal toggles,
 * live character counts, and auto-growing multiline textareas.
 */
export function TextField({
  label,
  variant = "filled",
  size = "md",
  labelPlacement = "inside",
  supportingText,
  errorText,
  invalid,
  leadingIcon,
  trailingIcon,
  prefix,
  suffix,
  clearable = false,
  onClear,
  passwordToggle,
  showCount = false,
  motion,
  disabled,
  readOnly,
  required,
  type,
  maxLength,
  className,
  labelBackground,
  multiline = false,
  rows = 3,
  maxRows,
  value,
  defaultValue,
  onChange,
  onValueChange,
  ref,
  ...props
}: TextFieldProps) {
  const inside = labelPlacement === "inside";
  const outlined = variant === "outlined";
  const filled = variant === "filled";
  const soft = variant === "soft";
  const pill = variant === "pill";
  const underlined = variant === "underlined";
  const hasNotch = outlined && inside;
  const hasInnerFloat = inside && !outlined;

  const isPasswordToggleEnabled = !multiline && (passwordToggle ?? type === "password");
  const [revealed, setRevealed] = React.useState(false);
  const effectiveType = type === "password" && isPasswordToggleEnabled && revealed ? "text" : type;

  // Track count / non-empty state only when needed, avoiding typing re-renders otherwise.
  const controlled = value !== undefined;
  const [uncontrolledLength, setUncontrolledLength] = React.useState(() => stringLength(defaultValue));
  const currentLength = controlled ? stringLength(value) : uncontrolledLength;
  const hasValue = currentLength > 0;

  const localRef = React.useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  useAutosize(localRef as React.RefObject<HTMLTextAreaElement | null>, {
    minRows: rows,
    maxRows,
    value,
    enabled: multiline,
  });
  const controlRef = useComposedRef<HTMLElement>(ref as React.Ref<HTMLElement>, localRef as React.Ref<HTMLElement>);

  const handleChange: NonNullable<Field.Control.Props["onChange"]> = (event) => {
    if (!controlled) {
      const nextLen = event.currentTarget.value.length;
      if (showCount) {
        setUncontrolledLength(nextLen);
      } else if (clearable) {
        const nextHas = nextLen > 0;
        setUncontrolledLength((prev) => ((prev > 0) === nextHas ? prev : nextLen));
      }
    }
    onChange?.(event);
  };

  const handleClear = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const el = localRef.current;
    if (el) {
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
      setter?.call(el, "");
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.focus();
    }
    if (!controlled) setUncontrolledLength(0);
    onClear?.();
  };

  const handleContainerMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (disabled) return;
    const target = event.target as HTMLElement;
    if (target.closest("input, textarea, button, a, [role='button']")) return;
    event.preventDefault();
    localRef.current?.focus();
  };

  const showClear = clearable && hasValue && !disabled && !readOnly;
  const showPasswordToggle = isPasswordToggleEnabled && !disabled;
  const hasTrailing = Boolean(showClear || showPasswordToggle || trailingIcon);
  const atLimit = typeof maxLength === "number" && currentLength >= maxLength;
  const showFooter = Boolean((supportingText && !invalid) || (invalid && errorText) || showCount);

  // Height & control-height tokens (rounded-pill reads --ex-control-height).
  const singleHeight = inside
    ? size === "sm"
      ? "h-12 [--ex-control-height:3rem]"
      : size === "lg"
        ? "h-16 [--ex-control-height:4rem]"
        : "h-14 [--ex-control-height:3.5rem]"
    : size === "sm"
      ? "h-10 [--ex-control-height:2.5rem]"
      : size === "lg"
        ? "h-14 [--ex-control-height:3.5rem]"
        : "h-12 [--ex-control-height:3rem]";

  const minMultilineHeight = size === "sm" ? "min-h-12" : size === "lg" ? "min-h-16" : "min-h-14";

  // Horizontal container padding per variant & icon slots.
  const containerPadding = underlined
    ? "px-0"
    : pill
      ? cn(size === "lg" ? "px-6" : "px-5", leadingIcon && (size === "lg" ? "ps-4.5" : "ps-4"), hasTrailing && "pe-3")
      : cn(size === "lg" ? "px-5" : "px-4", leadingIcon && (size === "lg" ? "ps-4" : "ps-3.5"), hasTrailing && "pe-2.5");

  // Horizontal label anchor coordinates for inside floating labels.
  const labelRestStart = underlined
    ? leadingIcon
      ? "start-7.5"
      : "start-0"
    : pill
      ? leadingIcon
        ? size === "lg"
          ? "start-12"
          : "start-11.5"
        : size === "lg"
          ? "start-6"
          : "start-5"
      : leadingIcon
        ? size === "lg"
          ? "start-11.5"
          : "start-11"
        : size === "lg"
          ? "start-5"
          : "start-4";

  const labelFloatStart = hasNotch ? (size === "lg" ? "group-data-filled/field:start-5 group-data-focused/field:start-5" : "group-data-filled/field:start-4 group-data-focused/field:start-4") : "";

  const labelRestTop = multiline
    ? size === "sm"
      ? "top-3.5"
      : size === "lg"
        ? "top-5"
        : "top-4"
    : "top-1/2 -translate-y-1/2";

  const labelFloatTop = hasNotch
    ? size === "sm"
      ? "group-data-filled/field:-top-2 group-data-focused/field:-top-2"
      : "group-data-filled/field:-top-[9px] group-data-focused/field:-top-[9px]"
    : size === "sm"
      ? "group-data-filled/field:top-1.5 group-data-focused/field:top-1.5"
      : size === "lg"
        ? "group-data-filled/field:top-2.5 group-data-focused/field:top-2.5"
        : "group-data-filled/field:top-2 group-data-focused/field:top-2";

  const labelFloatScale = size === "sm" ? "group-data-filled/field:scale-[0.78] group-data-focused/field:scale-[0.78]" : "group-data-filled/field:scale-75 group-data-focused/field:scale-75";

  // Text size for input, label, and prefix/suffix.
  const textSize = size === "sm" ? "text-body-medium" : "text-body-large";

  // Vertical padding for the input/textarea row.
  const inputRowPadding = multiline
    ? hasInnerFloat
      ? size === "sm"
        ? "pt-5 pb-2"
        : size === "lg"
          ? "pt-7 pb-3"
          : "pt-6 pb-2.5"
      : size === "sm"
        ? "py-2.5"
        : size === "lg"
          ? "py-4"
          : "py-3.5"
    : hasInnerFloat
      ? size === "sm"
        ? "pt-4 pb-1"
        : size === "lg"
          ? "pt-6 pb-2"
          : "pt-5 pb-1.5"
      : "py-0";

  // Multiline icon alignment offset.
  const multilineIconOffset = hasInnerFloat
    ? size === "sm"
      ? "mt-3.5"
      : size === "lg"
        ? "mt-5"
        : "mt-4"
    : size === "sm"
      ? "mt-2.5"
      : size === "lg"
        ? "mt-4"
        : "mt-3.5";

  const footerPadding = underlined ? "px-0" : pill ? "px-5" : "px-4";

  const focusHalo =
    "group-data-focused/field:shadow-[0_0_0_3px_color-mix(in_srgb,var(--ex-color-primary)_16%,transparent)] group-data-invalid/field:group-data-focused/field:shadow-[0_0_0_3px_color-mix(in_srgb,var(--ex-color-error)_18%,transparent)]";

  const notchFocusShadow =
    "group-data-focused/field:shadow-[0_2px_10px_-2px_color-mix(in_srgb,var(--ex-color-primary)_22%,transparent)] group-data-invalid/field:group-data-focused/field:shadow-[0_2px_10px_-2px_color-mix(in_srgb,var(--ex-color-error)_22%,transparent)]";

  return (
    <Field.Root
      data-slot="text-field"
      data-variant={variant}
      data-size={size}
      data-label-placement={labelPlacement}
      data-readonly={readOnly ? "" : undefined}
      data-motion={motion}
      invalid={invalid}
      disabled={disabled}
      className={cn(
        "group/field flex w-full flex-col gap-1.5 data-disabled:opacity-(--ex-disabled-content)",
        className,
      )}
      style={labelBackground ? ({ "--ex-field-label-bg": labelBackground } as React.CSSProperties) : undefined}
    >
      {!inside && (
        <Field.Label
          data-slot="text-field-label"
          className={cn(
            "w-fit text-label-large text-on-surface transition-colors spring-effects-fast",
            pill && "ps-2",
            "group-data-focused/field:text-primary group-data-invalid/field:text-error",
          )}
        >
          {label}
          {required && (
            <span aria-hidden="true" className="ms-0.5 text-error">
              *
            </span>
          )}
        </Field.Label>
      )}

      <div
        data-slot="text-field-container"
        onMouseDown={handleContainerMouseDown}
        className={cn(
          "relative flex gap-2.5 text-on-surface-variant transition-[background-color,border-color,box-shadow] spring-effects-fast",
          "group-data-disabled/field:pointer-events-none group-data-disabled/field:cursor-default",
          !disabled && "cursor-text",
          multiline ? cn(minMultilineHeight, "items-start") : cn(singleHeight, "items-center"),
          containerPadding,

          filled && [
            "rounded-t-shape-medium bg-surface-container-highest/75",
            "group-not-data-focused/field:group-not-data-invalid/field:hover:bg-surface-container-highest",
            "group-data-focused/field:bg-surface-container-high",
            "group-data-readonly/field:bg-surface-container/80",
            "group-data-invalid/field:bg-[color-mix(in_srgb,var(--ex-color-error-container)_42%,var(--ex-color-surface))]",
            // Resting 1px baseline + center-blooming 2px spring indicator.
            "before:pointer-events-none before:absolute before:inset-x-0 before:bottom-0 before:h-px before:bg-on-surface-variant/55 before:transition-colors before:spring-effects-fast",
            "group-not-data-focused/field:group-not-data-invalid/field:hover:before:bg-on-surface/80 group-data-invalid/field:before:bg-error",
            "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-center after:scale-x-0 after:bg-primary after:transition-[transform,background-color] after:spring-spatial-fast",
            "group-data-focused/field:after:scale-x-100 group-data-invalid/field:after:scale-x-100 group-data-invalid/field:after:bg-error",
          ],

          outlined &&
            !hasNotch && [
              "rounded-shape-medium border border-outline/75 bg-surface-container-lowest/70",
              "group-not-data-focused/field:group-not-data-invalid/field:hover:border-on-surface/80",
              "group-data-readonly/field:border-dashed group-data-readonly/field:bg-surface-container-low/60",
              "group-data-focused/field:border-primary group-data-focused/field:bg-surface-container-lowest group-data-focused/field:ring-1 group-data-focused/field:ring-inset group-data-focused/field:ring-primary",
              "group-data-invalid/field:border-error group-data-invalid/field:ring-1 group-data-invalid/field:ring-inset group-data-invalid/field:ring-error",
              focusHalo,
            ],

          hasNotch && ["rounded-shape-medium", notchFocusShadow],

          soft && [
            "rounded-shape-large bg-surface-container-high ring-1 ring-inset ring-outline-variant/45",
            "group-not-data-focused/field:group-not-data-invalid/field:hover:bg-surface-container-highest/90 group-not-data-focused/field:group-not-data-invalid/field:hover:ring-outline/60",
            "group-data-readonly/field:bg-surface-container/75 group-data-readonly/field:ring-outline-variant/35",
            "group-data-focused/field:bg-surface-container-lowest group-data-focused/field:ring-2 group-data-focused/field:ring-primary",
            "group-data-invalid/field:bg-[color-mix(in_srgb,var(--ex-color-error-container)_42%,var(--ex-color-surface))] group-data-invalid/field:ring-error group-data-invalid/field:group-data-focused/field:bg-surface-container-lowest group-data-invalid/field:group-data-focused/field:ring-2",
            focusHalo,
          ],

          pill && [
            multiline ? "rounded-shape-extra-large" : "rounded-pill",
            "bg-surface-container-high ring-1 ring-inset ring-outline-variant/50",
            "group-not-data-focused/field:group-not-data-invalid/field:hover:bg-surface-container-highest/90 group-not-data-focused/field:group-not-data-invalid/field:hover:ring-outline/65",
            "group-data-readonly/field:bg-surface-container/75",
            "group-data-focused/field:bg-surface-container-lowest group-data-focused/field:ring-2 group-data-focused/field:ring-primary",
            "group-data-invalid/field:bg-[color-mix(in_srgb,var(--ex-color-error-container)_42%,var(--ex-color-surface))] group-data-invalid/field:ring-error group-data-invalid/field:group-data-focused/field:bg-surface-container-lowest group-data-invalid/field:group-data-focused/field:ring-2",
            "group-data-focused/field:shadow-[0_0_0_3px_color-mix(in_srgb,var(--ex-color-primary)_16%,transparent),var(--ex-elevation-1)]",
            "group-data-invalid/field:group-data-focused/field:shadow-[0_0_0_3px_color-mix(in_srgb,var(--ex-color-error)_18%,transparent),var(--ex-elevation-1)]",
          ],

          underlined && [
            "rounded-none bg-transparent",
            "before:pointer-events-none before:absolute before:inset-x-0 before:bottom-0 before:h-px before:bg-outline-variant before:transition-colors before:spring-effects-fast",
            "group-not-data-focused/field:group-not-data-invalid/field:hover:before:bg-on-surface/75 group-data-invalid/field:before:bg-error",
            "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-center after:scale-x-0 after:bg-primary after:transition-[transform,background-color] after:spring-spatial-fast",
            "group-data-focused/field:after:scale-x-100 group-data-invalid/field:after:scale-x-100 group-data-invalid/field:after:bg-error",
          ],
        )}
      >
        {hasNotch && (
          <fieldset
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute -top-1.5 inset-x-0 bottom-0 m-0 min-w-0 rounded-[inherit] border border-outline/75 transition-[border-color] spring-effects-fast",
              size === "lg" ? "px-4" : "px-3",
              "group-not-data-focused/field:group-not-data-invalid/field:group-hover/field:border-on-surface/80",
              "group-data-readonly/field:border-dashed",
              "group-data-focused/field:border-2 group-data-focused/field:border-primary",
              size === "lg" ? "group-data-focused/field:px-[15px]" : "group-data-focused/field:px-[11px]",
              "group-data-invalid/field:border-error group-data-invalid/field:group-data-focused/field:border-2 group-data-invalid/field:group-data-focused/field:border-error",
            )}
          >
            <legend
              className={cn(
                "block h-3 max-w-[0.01px] overflow-hidden whitespace-nowrap p-0 leading-none tracking-[0.025em] opacity-0",
                size === "sm" ? "text-[0.6875rem]" : "text-[0.75rem]",
                "transition-[max-width,padding] spring-spatial-fast",
                "group-data-filled/field:max-w-full group-data-filled/field:px-1",
                "group-data-focused/field:max-w-full group-data-focused/field:px-1",
              )}
            >
              <span>
                {label}
                {required ? " *" : ""}
              </span>
            </legend>
          </fieldset>
        )}

        {leadingIcon && (
          <span
            data-slot="text-field-leading"
            className={cn(
              "flex shrink-0 items-center justify-center text-on-surface-variant transition-colors spring-effects-fast",
              "[&>svg]:size-5 [&>svg]:shrink-0",
              "group-data-focused/field:text-primary group-data-invalid/field:text-error",
              multiline && multilineIconOffset,
            )}
          >
            {leadingIcon}
          </span>
        )}

        {inside && (
          <Field.Label
            data-slot="text-field-label"
            className={cn(
              "pointer-events-none absolute z-10 max-w-[calc(100%-2rem)] origin-top-left truncate text-on-surface-variant",
              textSize,
              "transition-[transform,top,inset-inline-start,color] spring-spatial-fast",
              labelRestStart,
              labelRestTop,
              labelFloatTop,
              labelFloatStart,
              labelFloatScale,
              "group-data-filled/field:translate-y-0 group-data-focused/field:translate-y-0",
              "group-data-focused/field:text-primary group-data-invalid/field:text-error",
            )}
          >
            {label}
            {required && (
              <span aria-hidden="true" className="ms-0.5 text-error">
                *
              </span>
            )}
          </Field.Label>
        )}

        <div className={cn("flex min-w-0 flex-1 gap-1.5", multiline ? "items-start self-stretch" : "items-baseline", inputRowPadding)}>
          {prefix != null && (
            <span
              data-slot="text-field-prefix"
              className={cn(
                "shrink-0 select-none text-on-surface-variant transition-opacity spring-effects-fast",
                textSize,
                inside && "opacity-0 group-data-focused/field:opacity-100 group-data-filled/field:opacity-100",
              )}
            >
              {prefix}
            </span>
          )}

          <Field.Control
            ref={controlRef}
            type={multiline ? undefined : effectiveType}
            readOnly={readOnly}
            required={required}
            maxLength={maxLength}
            value={value}
            defaultValue={defaultValue}
            onChange={handleChange}
            onValueChange={onValueChange}
            render={multiline ? <textarea rows={rows} /> : undefined}
            className={cn(
              "min-w-0 flex-1 bg-transparent text-on-surface caret-primary outline-none selection:bg-primary/20",
              textSize,
              inside
                ? "placeholder:text-on-surface-variant/75 placeholder:opacity-0 focus:placeholder:opacity-100 placeholder:transition-opacity placeholder:spring-effects-fast"
                : "placeholder:text-on-surface-variant/70",
              multiline && "resize-none",
              "group-data-invalid/field:caret-error",
            )}
            {...props}
          />

          {suffix != null && (
            <span
              data-slot="text-field-suffix"
              className={cn(
                "shrink-0 select-none text-on-surface-variant transition-opacity spring-effects-fast",
                textSize,
                inside && "opacity-0 group-data-focused/field:opacity-100 group-data-filled/field:opacity-100",
              )}
            >
              {suffix}
            </span>
          )}
        </div>

        {hasTrailing && (
          <div className={cn("flex shrink-0 items-center gap-0.5", multiline && multilineIconOffset)}>
            {showClear && (
              <button
                type="button"
                data-slot="text-field-clear"
                aria-label="Clear"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleClear}
                className="state-layer focus-ring flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-shape-full text-on-surface-variant transition-colors spring-effects-fast hover:text-on-surface"
              >
                <ClearIcon />
              </button>
            )}
            {showPasswordToggle && (
              <button
                type="button"
                data-slot="text-field-password-toggle"
                aria-label={revealed ? "Hide password" : "Show password"}
                aria-pressed={revealed}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setRevealed((prev) => !prev)}
                className="state-layer focus-ring flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-shape-full text-on-surface-variant transition-colors spring-effects-fast hover:text-on-surface"
              >
                {revealed ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            )}
            {trailingIcon && (
              <span
                data-slot="text-field-trailing"
                className="flex shrink-0 items-center justify-center px-1 text-on-surface-variant transition-colors spring-effects-fast group-data-invalid/field:text-error [&>svg]:size-5 [&>svg]:shrink-0"
              >
                {trailingIcon}
              </span>
            )}
          </div>
        )}
      </div>

      {showFooter && (
        <div data-slot="text-field-footer" className={cn("flex items-start justify-between gap-3", footerPadding)}>
          <div className="min-w-0 flex-1">
            {supportingText && !invalid && (
              <Field.Description className="text-body-small text-on-surface-variant">{supportingText}</Field.Description>
            )}
            {invalid && errorText && (
              <Field.Error match className="flex items-start gap-1.5 text-body-small text-error">
                <ErrorIcon />
                <span>{errorText}</span>
              </Field.Error>
            )}
          </div>
          {showCount && (
            <span
              data-slot="text-field-count"
              aria-live="polite"
              className={cn(
                "shrink-0 text-body-small tabular-nums text-on-surface-variant",
                (invalid || atLimit) && "text-error",
              )}
            >
              {typeof maxLength === "number" ? `${currentLength} / ${maxLength}` : currentLength}
            </span>
          )}
        </div>
      )}
    </Field.Root>
  );
}
