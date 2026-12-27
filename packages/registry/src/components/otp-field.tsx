"use client";

import * as React from "react";
import { Field } from "@base-ui/react/field";
import { OTPField as BaseOTPField } from "@base-ui/react/otp-field";
import { useComposedRef } from "@/registry/lib/use-fluid";
import { type MotionProp, useMotion } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * A one-time code, one slot per character. The slot being typed in rounds into
 * a pill and widens while its neighbors make room, like buttons in an M3
 * Expressive button group. Characters spring into place.
 *
 *   <OTPField label="Verification code" status={status} onValueComplete={verify} />
 *
 * Base UI owns the typing: pasting a whole code, filling it in from a text
 * message, and moving between slots all work from any slot.
 */

export type OTPFieldStatus = "idle" | "loading" | "success" | "error";

export interface OTPFieldProps extends Omit<BaseOTPField.Root.Props, "className" | "children" | "render" | "style" | "length"> {
  label: string;
  /** How many characters the code has. */
  length?: number;
  /** Put a dash after every so many slots, e.g. 3 for "123–456". */
  groupSize?: number;
  /** Where checking the code stands: slots breathe while loading, bounce on success and shake on an error. */
  status?: OTPFieldStatus;
  variant?: "filled" | "outlined";
  size?: "sm" | "md" | "lg";
  supportingText?: React.ReactNode;
  /** Replaces supportingText after an error. */
  errorText?: React.ReactNode;
  /** The same as `status="error"`. */
  invalid?: boolean;
  /** Names every slot after the first, which takes the label. */
  slotLabel?: (position: number, length: number) => string;
  motion?: MotionProp;
  className?: string;
}

const sizes = {
  sm: "max-w-11 text-title-large [--ex-control-height:3rem]",
  md: "max-w-13 text-headline-small [--ex-control-height:3.5rem]",
  lg: "max-w-17 text-headline-large [--ex-control-height:4.5rem]",
};

interface SlotProps {
  inputProps: React.ComponentProps<"input">;
  character: string;
  index: number;
  length: number;
  mask: boolean;
  status: OTPFieldStatus;
  variant: "filled" | "outlined";
  size: "sm" | "md" | "lg";
  motion?: MotionProp;
}

function Slot({ inputProps, character, index, length, mask, status, variant, size, motion }: SlotProps) {
  const slot = React.useRef<HTMLSpanElement>(null);
  const { animate } = useMotion(motion);
  // The last character stays around to fade out after it's deleted.
  const [last, setLast] = React.useState(character);
  if (character && character !== last) setLast(character);

  // Good news travels along the slots.
  React.useEffect(() => {
    if (status !== "success") return;
    const hop = animate(slot.current, { transform: ["none", "translateY(-0.5rem)", "none"] }, { delay: index * 45 });
    return () => hop.cancel();
  }, [status, index, animate]);

  return (
    <span
      ref={slot}
      data-slot="otp-field-slot"
      data-filled={character ? "" : undefined}
      className={cn(
        // As tall as its size says, but never a sliver when many slots share a narrow screen.
        "relative grid h-[min(var(--ex-control-height),var(--otp-fit))] min-w-0 flex-1 basis-0 place-items-center rounded-shape-medium text-on-surface tabular-nums",
        "transition-[flex-grow,max-width,border-radius,background-color,color,box-shadow] spring-spatial-fast",
        sizes[size],
        variant === "filled" ? "bg-surface-container-highest" : "shadow-[inset_0_0_0_1px_var(--ex-color-outline)]",
        status !== "success" && "data-filled:rounded-shape-large",
        variant === "filled" && "data-filled:bg-secondary-container data-filled:text-on-secondary-container",
        status === "idle" && [
          "has-[input:focus]:max-w-none has-[input:focus]:flex-[1.35] has-[input:focus]:rounded-pill",
          "has-[input:focus]:bg-primary-container has-[input:focus]:text-on-primary-container has-[input:focus]:shadow-[inset_0_0_0_2px_var(--ex-color-primary)]",
        ],
        status === "loading" && "motion-safe:not-data-[motion=none]:[animation:ex-loading-breathe_1.1s_var(--ex-easing-standard)_infinite]",
        status === "success" && "data-filled:rounded-pill data-filled:bg-primary data-filled:text-on-primary data-filled:shadow-none",
        status === "error" && [
          "bg-error-container text-on-error-container data-filled:bg-error-container data-filled:text-on-error-container",
          "has-[input:focus]:rounded-pill has-[input:focus]:shadow-[inset_0_0_0_2px_var(--ex-color-error)]",
        ],
      )}
      data-motion={motion}
      style={{ "--otp-fit": `${150 / length}cqw`, animationDelay: status === "loading" ? `${index * 110}ms` : undefined } as React.CSSProperties}
    >
      {/* The input keeps its text for typing, selecting and screen readers. The character people see is drawn over it. */}
      <input
        {...inputProps}
        data-slot="otp-field-input"
        className="absolute inset-0 size-full cursor-text rounded-[inherit] bg-transparent text-center text-[1em] text-transparent caret-primary outline-none selection:bg-transparent disabled:cursor-default [-webkit-text-fill-color:transparent]"
      />
      <span
        key={mask ? "mask" : last}
        aria-hidden="true"
        className={cn(
          "pointer-events-none transition-[translate,scale,opacity] spring-spatial-fast starting:translate-y-1/2 starting:scale-50 starting:opacity-0",
          !character && "translate-y-1/2 scale-50 opacity-0",
        )}
      >
        {mask ? <span className="block size-2.5 rounded-full bg-current" /> : last}
      </span>
    </span>
  );
}

export function OTPField({
  label,
  length = 6,
  groupSize,
  status: statusProp = "idle",
  variant = "filled",
  size = "md",
  supportingText,
  errorText,
  invalid = false,
  slotLabel,
  mask = false,
  validationType = "numeric",
  disabled,
  readOnly,
  required,
  motion,
  className,
  ref,
  ...root
}: OTPFieldProps) {
  const status = invalid ? "error" : statusProp;
  const failed = status === "error";
  const nameSlot = slotLabel ?? ((position: number, total: number) => `${validationType === "numeric" ? "Digit" : "Character"} ${position} of ${total}`);

  const slots = React.useRef<HTMLDivElement>(null);
  const { animate } = useMotion(motion);
  React.useEffect(() => {
    if (!failed) return;
    const shake = animate(slots.current, { transform: ["none", "translateX(-0.5rem)", "translateX(0.5rem)", "translateX(-0.25rem)", "translateX(0.25rem)", "none"] });
    return () => shake.cancel();
  }, [failed, animate]);

  return (
    <Field.Root
      data-slot="otp-field"
      data-status={status}
      data-variant={variant}
      data-size={size}
      data-motion={motion}
      invalid={failed}
      disabled={disabled}
      className={cn("flex w-full min-w-0 flex-col gap-2 data-disabled:opacity-(--ex-disabled-content)", className)}
    >
      <Field.Label data-slot="otp-field-label" className={cn("flex w-fit items-center gap-1.5 text-label-large text-on-surface", failed && "text-error")}>
        <span>
          {label}
          {required && <span aria-hidden="true" className="ms-0.5 text-error">*</span>}
        </span>
        {status === "success" && (
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-5 animate-pop text-primary">
            <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1.4 14.2-4.1-4.1 1.4-1.4 2.7 2.7 5.5-5.5 1.4 1.4Z" />
          </svg>
        )}
      </Field.Label>
      <BaseOTPField.Root
        ref={useComposedRef(slots, ref as React.Ref<HTMLDivElement> | undefined)}
        length={length}
        mask={mask}
        validationType={validationType}
        disabled={disabled}
        // Nothing to change while the code is being checked, or once it's right.
        readOnly={readOnly || status === "loading" || status === "success"}
        required={required}
        data-slot="otp-field-slots"
        className="@container flex w-full items-center gap-1.5 sm:gap-2"
        {...root}
      >
        {Array.from({ length }, (_, index) => (
          <React.Fragment key={index}>
            {groupSize && index > 0 && index % groupSize === 0 ? (
              <span aria-hidden="true" data-slot="otp-field-separator" className="h-0.5 w-2 shrink-0 rounded-full bg-outline sm:w-3" />
            ) : null}
            <BaseOTPField.Input
              aria-label={index ? nameSlot(index + 1, length) : undefined}
              render={(props, state) => (
                <Slot inputProps={props} character={state.value} index={index} length={length} mask={mask} status={status} variant={variant} size={size} motion={motion} />
              )}
            />
          </React.Fragment>
        ))}
      </BaseOTPField.Root>
      {/* Announced when it changes, as in "Checking…" and "You're in". */}
      <div aria-live="polite" className="text-body-small text-on-surface-variant empty:hidden">
        {supportingText && !(failed && errorText) && <Field.Description>{supportingText}</Field.Description>}
      </div>
      {failed && errorText && <Field.Error match className="text-body-small text-error">{errorText}</Field.Error>}
    </Field.Root>
  );
}
