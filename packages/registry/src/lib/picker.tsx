"use client";

import * as React from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Button } from "@/registry/components/button";
import { mod, n, useSprings } from "@/registry/lib/dial";
import { useComposedRef, useFluidEnter } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * The parts the time and date pickers have in common: the field and the dialog
 * that grows out of it, and numbers that roll like a drum and take typing.
 */

/** Same first render on the server and in the browser, then the reader's own locale. */
export function useLocale(locale?: string) {
  const own = React.useSyncExternalStore(
    () => () => {},
    () => new Intl.DateTimeFormat().resolvedOptions().locale,
    () => "en-US",
  );
  return locale ?? own;
}

/* --------------------------------------------------------------- readout -- */

/** A number on a drum: it rolls through everything in between, up or down, and settles on the spring. */
export function Drum({ value, count, format, motion }: { value: number; count: number; format: (value: number) => string; motion?: MotionProp }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const { turn } = useSprings(ref, { turn: { to: value, period: count } }, motion);
  const low = Math.floor(turn);
  const between = turn - low;
  return (
    <span ref={ref} className="relative block h-16 w-full overflow-hidden [mask-image:linear-gradient(transparent,black_18%,black_82%,transparent)]">
      {[low, low + 1].map((step, i) =>
        // At rest there is one number, not a hidden second one.
        (i === 0 ? between < 0.999 : between > 0.001) ? (
          <span key={step} className="absolute inset-x-0 leading-16" style={{ transform: `translateY(${n((i - between) * 100)}%)` }}>
            {format(mod(step, count))}
          </span>
        ) : null,
      )}
    </span>
  );
}

interface SegmentProps extends Omit<React.ComponentProps<"input">, "value" | "onChange" | "children"> {
  active: boolean;
  /** What is being typed, or null when the drum shows the value. */
  typed: string | null;
  text: string;
  /** What can be typed. Anything else is ignored, like the "eb" of "feb" once the "f" has moved on to the day. */
  accepts?: RegExp;
  /** Called with what's typed, or "" when it was all deleted. */
  onType: (text: string) => void;
  children: React.ReactNode;
  /** Classes for the box around the input. */
  boxClassName?: string;
}

/** One part of the time or date: an input with its text hidden behind the drum until someone types. */
export function Segment({ active, typed, text, accepts = /\d/, onType, children, ref, boxClassName, ...props }: SegmentProps & { ref: React.RefObject<HTMLInputElement | null> }) {
  React.useEffect(() => {
    // Everything stays selected, so the next digit starts over.
    if (typed === null && document.activeElement === ref.current) ref.current?.select();
  }, [ref, typed, text]);

  return (
    <span
      data-slot="picker-segment"
      data-active={active ? "" : undefined}
      data-disabled={props.disabled ? "" : undefined}
      className={cn(
        "state-layer relative grid h-(--ex-control-height) min-w-0 flex-1 basis-0 place-items-center overflow-hidden rounded-shape-large text-display-large-emphasized tabular-nums [--ex-control-height:5rem]",
        "bg-surface-container-highest text-on-surface transition-[flex-grow,border-radius,background-color,color] spring-spatial-fast",
        "data-active:flex-[1.3] data-active:rounded-pill data-active:bg-primary-container data-active:text-on-primary-container",
        "has-focus-visible:shadow-[inset_0_0_0_2px_var(--ex-color-primary)]",
        boxClassName,
      )}
    >
      <span aria-hidden="true" className={cn("w-full text-center", typed !== null && "invisible")}>
        {children}
      </span>
      <input
        ref={ref}
        type="text"
        role="spinbutton"
        autoComplete="off"
        value={typed ?? text}
        onChange={({ target }) => {
          if (!target.value || accepts.test(target.value)) onType(target.value);
          // React puts the text back, but not the selection.
          else queueMicrotask(() => typed === null && target.select());
        }}
        onClick={(event) => event.currentTarget.select()}
        className={cn(
          "absolute inset-0 size-full cursor-pointer bg-transparent text-center text-[1em] outline-none disabled:cursor-default",
          typed === null && "text-transparent caret-transparent selection:bg-transparent",
        )}
        {...props}
      />
    </span>
  );
}

/** Stands in for a part that isn't picked. */
export const nothing = <span className="opacity-(--ex-disabled-content)">––</span>;

/* ----------------------------------------------------------------- field -- */

export function PickerIcon({ d, className }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={d} />
    </svg>
  );
}

export const keyboardIcon = "M5 6h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM7 10h.01M10.3 10h.01M13.7 10h.01M17 10h.01M8.5 14h7";

/** The field's label again, naming the dialog. */
export function PickerTitle({ className, ...props }: { className?: string; children: React.ReactNode }) {
  return <Dialog.Title className={cn("truncate text-label-large text-on-surface-variant", className)} {...props} />;
}

/** Cancel and OK. */
export function PickerActions({ cancel, done, disabled, onCancel, onDone, motion }: { cancel: string; done: string; disabled?: boolean; onCancel: () => void; onDone: () => void; motion?: MotionProp }) {
  return (
    <>
      <Button variant="text" motion={motion} onClick={onCancel}>
        {cancel}
      </Button>
      <Button motion={motion} disabled={disabled} onClick={onDone}>
        {done}
      </Button>
    </>
  );
}

export interface PickerFieldProps {
  /** Names the field and the dialog. */
  label: string;
  variant?: "filled" | "outlined";
  /** Shown in the field when nothing is picked. */
  placeholder?: string;
  supportingText?: React.ReactNode;
  /** Replaces `supportingText` while `invalid`. */
  errorText?: React.ReactNode;
  invalid?: boolean;
  disabled?: boolean;
  /** Form field name for the hidden input. */
  name?: string;
  /** Retained for compatibility. The outline now has a transparent notch. */
  labelBackground?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  motion?: MotionProp;
  className?: string;
}

interface PickerFieldPartProps extends PickerFieldProps {
  /** "time-picker" or "date-picker", for `data-slot`. */
  slot: string;
  /** The value as the field shows it. */
  text: string | undefined;
  /** The value as forms submit it. */
  formValue: string;
  icon: React.ReactNode;
  /** What's in the dialog, starting with a PickerTitle. It gets a way to close it. */
  children: (close: () => void) => React.ReactNode;
  /** After the dialog is gone. */
  onClosed?: () => void;
}

/** A field that looks like TextField and opens a dialog, which springs out of it. */
export function PickerField({
  slot,
  label,
  variant = "filled",
  placeholder,
  supportingText,
  errorText,
  invalid,
  disabled,
  name,
  labelBackground: _labelBackground,
  open: openProp,
  onOpenChange,
  motion,
  className,
  text,
  formValue,
  icon,
  children,
  onClosed,
}: PickerFieldPartProps) {
  const id = React.useId();
  const [innerOpen, setInnerOpen] = React.useState(false);
  const open = openProp ?? innerOpen;
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setInnerOpen(next);
    onOpenChange?.(next);
  };

  const trigger = React.useRef<HTMLButtonElement>(null);
  /** Has the dialog grow out of its field, and shrink back into it. */
  const fromField = React.useCallback((popup: HTMLElement | null) => {
    const field = trigger.current?.getBoundingClientRect();
    if (!popup || !field) return;
    const x = field.x + field.width / 2 - window.innerWidth / 2;
    const y = field.y + field.height / 2 - window.innerHeight / 2;
    popup.style.transformOrigin = `calc(50% + ${n(x)}px) calc(50% + ${n(y)}px)`;
  }, []);
  const popup = useComposedRef<HTMLDivElement>(useFluidEnter({ from: 0.55, motion }), fromField);

  const filled = variant === "filled";
  const hasValue = text !== undefined;
  const floated = hasValue || open;
  const description = invalid && errorText ? errorText : supportingText;

  return (
    <div
      data-slot={slot}
      data-invalid={invalid ? "" : undefined}
      data-disabled={disabled ? "" : undefined}
      className={cn("group/picker flex w-full flex-col gap-1 data-disabled:opacity-(--ex-disabled-content)", className)}
    >
      <Dialog.Root
        open={open}
        onOpenChange={(next) => setOpen(next)}
        onOpenChangeComplete={(next) => !next && onClosed?.()}
      >
        <div className="relative rounded-shape-extra-small">
          <Dialog.Trigger
            ref={trigger}
            disabled={disabled}
            aria-labelledby={`${id}-label ${id}-value`}
            aria-describedby={description ? `${id}-description` : undefined}
            aria-invalid={invalid || undefined}
            className={cn(
              "group peer state-layer relative flex h-14 w-full cursor-pointer items-center gap-3 px-4 text-start text-on-surface outline-none transition-colors spring-effects-fast",
              "disabled:cursor-default [&_svg]:size-6 [&_svg]:shrink-0",
              filled
                ? [
                    "rounded-t-shape-extra-small bg-surface-container-highest",
                    "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-on-surface-variant after:transition-[height,background-color] after:spring-effects-fast",
                    "focus-visible:after:h-0.5 focus-visible:after:bg-primary data-popup-open:after:h-0.5 data-popup-open:after:bg-primary",
                    "group-data-invalid/picker:after:bg-error",
                  ]
                : "rounded-shape-extra-small",
            )}
          >
            <span className="relative flex h-full min-w-0 flex-1 flex-col justify-center">
              <span
                id={`${id}-label`}
                className={cn(
                  "pointer-events-none absolute start-0 origin-top-left truncate text-body-large text-on-surface-variant transition-[transform,translate,scale,rotate,top,color] spring-spatial-fast rtl:origin-top-right",
                  "group-data-popup-open:text-primary group-data-invalid/picker:text-error",
                  // Scaled down, the label has room for a third more text.
                  floated ? cn("max-w-[calc(100%/0.75)] scale-75", filled ? "top-2" : "-top-[9px]") : "top-1/2 max-w-full -translate-y-1/2",
                )}
              >
                {label}
              </span>
              <span
                id={`${id}-value`}
                className={cn("truncate text-body-large tabular-nums", filled && "pt-4", hasValue ? "text-on-surface" : "text-on-surface-variant", !floated && "opacity-0")}
              >
                {text ?? placeholder ?? ""}
              </span>
            </span>
            {icon}
          </Dialog.Trigger>
          {!filled && (
            // The border, with a gap for the label: a legend as wide as its text, so whatever is behind the field shows through.
            <fieldset
              aria-hidden="true"
              data-slot="picker-outline"
              className={cn(
                "pointer-events-none absolute inset-x-0 -top-1.5 bottom-0 m-0 min-w-0 rounded-[inherit] border border-outline px-[11px] transition-colors spring-effects-fast peer-[:hover:enabled]:border-on-surface",
                "peer-[:is(:focus-visible,[data-popup-open])]:border-2 peer-[:is(:focus-visible,[data-popup-open])]:border-primary peer-[:is(:focus-visible,[data-popup-open])]:px-2.5",
                "group-data-invalid/picker:border-2 group-data-invalid/picker:border-error group-data-invalid/picker:px-2.5",
              )}
            >
              <legend className={cn("block h-3 overflow-hidden whitespace-nowrap p-0 text-body-large opacity-0 transition-[max-width] spring-spatial-fast", floated ? "max-w-[calc(100%-2.25rem)]" : "max-w-0")}>
                <span className="px-1 text-[0.75em] tracking-[calc(var(--ex-type-body-large-tracking)*0.75)]">{label}</span>
              </legend>
            </fieldset>
          )}
        </div>
        <Dialog.Portal>
          <Dialog.Backdrop
            // Over another dialog too, where the field often is.
            forceRender
            data-slot="picker-backdrop"
            data-motion={motion}
            className="fixed inset-0 z-50 bg-scrim/32 transition-opacity spring-effects-default data-starting-style:opacity-0 data-ending-style:opacity-0"
          />
          <Dialog.Viewport className="fixed inset-0 z-50 flex overflow-y-auto p-2">
            <Dialog.Popup
              ref={popup}
              data-slot="picker-dialog"
              data-motion={motion}
              // What opens focuses its own first part.
              initialFocus={false}
              className={cn(
                "group/dialog relative m-auto flex flex-col gap-5 overflow-clip rounded-shape-extra-large bg-surface-container-high p-6 text-on-surface shadow-elevation-3 outline-none max-[22rem]:p-3",
                "[@media(max-height:30rem)_and_(min-width:40rem)]:p-4",
                "[transition:scale_var(--ex-spring-spatial-default-duration)_var(--ex-spring-spatial-default-easing),opacity_var(--ex-spring-effects-default-duration)_var(--ex-spring-effects-default-easing)]",
                "data-starting-style:scale-50 data-starting-style:opacity-0 data-ending-style:scale-75 data-ending-style:opacity-0",
                // Fluid: the entrance is script-driven; CSS only fades.
                "fluid:[transition:opacity_var(--ex-spring-effects-default-duration)_var(--ex-spring-effects-default-easing)] fluid:data-starting-style:scale-100 fluid:data-ending-style:scale-100",
              )}
            >
              {children(() => setOpen(false))}
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
      {name && <input type="hidden" name={name} value={formValue} disabled={disabled} />}
      {description && (
        <span id={`${id}-description`} className={cn("px-4 text-body-small", invalid && errorText ? "text-error" : "text-on-surface-variant")}>
          {description}
        </span>
      )}
    </div>
  );
}
