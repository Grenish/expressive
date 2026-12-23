"use client";

import * as React from "react";
import { Select as BaseSelect } from "@base-ui/react/select";
import { Field } from "@base-ui/react/field";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";

/*
 * Select shares its sizes, surfaces and label placements with TextField.
 * Pass items for a flat list, or compose groups with SelectItem and keep
 * items as the lookup for the field. Base UI owns selection and form state.
 */

export interface SelectItemData<Value = unknown> {
  value: Value;
  label: React.ReactNode;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface SelectProps<Value, Multiple extends boolean = false>
  extends Omit<BaseSelect.Root.Props<Value, Multiple>, "items" | "children"> {
  label: string;
  items?: readonly SelectItemData<Value>[];
  variant?: "filled" | "outlined" | "soft" | "pill" | "underlined";
  size?: "sm" | "md" | "lg";
  labelPlacement?: "inside" | "outside";
  placeholder?: React.ReactNode;
  supportingText?: React.ReactNode;
  /** Replaces supportingText while invalid. */
  errorText?: React.ReactNode;
  invalid?: boolean;
  /** A fixed icon takes precedence over the selected option's icon. */
  leadingIcon?: React.ReactNode;
  /** Retained for compatibility. The outline now has a transparent notch. */
  labelBackground?: string;
  /** Mount the menu inside a scoped theme or dialog. */
  portalContainer?: BaseSelect.Portal.Props["container"];
  motion?: MotionProp;
  className?: string;
  children?: React.ReactNode;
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

function itemKey(value: unknown, index: number) {
  return typeof value === "string" || typeof value === "number" ? `${typeof value}:${value}` : index;
}

function LeadingIcon({ children }: { children: React.ReactNode }) {
  return (
    <span data-slot="select-leading" aria-hidden="true"
      className="absolute start-(--select-pad) top-1/2 flex size-6 -translate-y-1/2 items-center justify-center text-on-surface-variant [&_svg]:size-5">
      {children}
    </span>
  );
}

export function Select<Value, Multiple extends boolean = false>({
  label,
  items,
  variant = "filled",
  size = "md",
  labelPlacement = "inside",
  placeholder,
  supportingText,
  errorText,
  invalid,
  leadingIcon,
  labelBackground: _labelBackground,
  portalContainer,
  disabled,
  motion,
  className,
  children,
  ...root
}: SelectProps<Value, Multiple>) {
  const inside = labelPlacement === "inside";
  const outlined = variant === "outlined";
  const underline = variant === "underlined" || variant === "filled";
  const stacked = inside && !outlined;
  const equal = root.isItemEqualToValue ?? Object.is;
  const option = (value: Value) => items?.find((item) => equal(item.value, value));

  // Keep icons out of option text so typeahead and submitted values stay plain.
  let renderValue: BaseSelect.Value.Props["children"];
  if (root.multiple && items) {
    renderValue = (values: readonly Value[]) => {
      if (!values?.length) return placeholder;
      return values.map((value, index) => {
        const item = option(value);
        return (
          <span
            key={itemKey(value, index)}
            data-slot="select-chip"
            className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-shape-small bg-secondary-container px-2.5 py-1 text-label-medium text-on-secondary-container"
          >
            {item?.icon && <span aria-hidden="true" className="flex shrink-0 [&_svg]:size-4">{item.icon}</span>}
            <span className="truncate">{root.itemToStringLabel?.(value) ?? item?.label ?? String(value)}</span>
          </span>
        );
      });
    };
  } else if (!leadingIcon && items?.some((item) => item.icon)) {
    renderValue = (value: Value | null) => {
      if (value == null) return placeholder;
      const item = option(value);
      return (
        <>
          {item?.icon && <LeadingIcon>{item.icon}</LeadingIcon>}
          {root.itemToStringLabel?.(value) ?? item?.label ?? String(value)}
        </>
      );
    };
  }

  return (
    <Field.Root
      data-slot="select"
      data-variant={variant}
      data-size={size}
      data-label-placement={labelPlacement}
      data-motion={motion}
      invalid={invalid}
      disabled={disabled}
      className={cn(
        "group/select flex w-full min-w-0 flex-col gap-1.5 data-disabled:opacity-(--ex-disabled-content)",
        invalid ? "[--select-accent:var(--ex-color-error)]" : "[--select-accent:var(--ex-color-primary)]",
        className,
      )}
    >
      <BaseSelect.Root<Value, Multiple> items={items} disabled={disabled} {...root}>
        {!inside && (
          <BaseSelect.Label data-slot="select-label" className="w-fit text-label-large text-on-surface group-data-invalid/select:text-error">
            {label}
          </BaseSelect.Label>
        )}
        <div
          data-slot="select-container"
          className={cn(
            "relative min-w-0 transition-[background-color,box-shadow] spring-effects-fast group-data-disabled/select:pointer-events-none",
            "has-[[data-slot=select-leading]]:[--select-indent:2.25rem]",
            variant === "underlined" ? "[--select-pad:0rem]" : variant === "pill" || size === "lg" ? "[--select-pad:1.25rem]" : "[--select-pad:1rem]",
            variants[variant],
            outlined && !inside && "bg-surface-container-lowest/80",
            underline && [
              "before:absolute before:inset-x-0 before:bottom-0 before:h-px before:bg-outline",
              "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:scale-x-0 after:bg-(--select-accent) after:transition-transform after:spring-spatial-fast",
              "has-[:focus-visible,[data-popup-open]]:after:scale-x-100 group-data-invalid/select:after:scale-x-100",
            ],
            !underline && !outlined && [
              "ring-1 ring-outline-variant/60 ring-inset group-data-invalid/select:ring-error",
              "has-[:focus-visible,[data-popup-open]]:ring-2 has-[:focus-visible,[data-popup-open]]:ring-(--select-accent)",
            ],
            heights[labelPlacement][size],
          )}
        >
          <BaseSelect.Trigger
            data-slot="select-trigger"
            className={cn(
              "peer flex min-h-(--ex-control-height) w-full cursor-pointer items-center gap-2 rounded-[inherit] py-1.5 pe-(--select-pad) ps-[calc(var(--select-pad)+var(--select-indent,0rem))] text-start text-on-surface outline-none data-disabled:cursor-default",
              size === "sm" ? "text-body-medium" : "text-body-large",
              !underline && !outlined && "focus-visible:ring-4 focus-visible:ring-primary/15",
            )}
          >
            {leadingIcon && <LeadingIcon>{leadingIcon}</LeadingIcon>}
            <BaseSelect.Value
              data-slot="select-value"
              placeholder={placeholder}
              className={cn(
                "min-w-0 flex-1 data-placeholder:text-on-surface-variant",
                root.multiple && items ? "flex flex-wrap items-center gap-1.5" : "truncate",
                stacked && "pt-4",
                stacked && root.multiple && size === "lg" && "pt-5",
                inside && "data-placeholder:opacity-0 in-data-popup-open:data-placeholder:opacity-100 in-[:focus-visible]:data-placeholder:opacity-100",
              )}
            >
              {renderValue}
            </BaseSelect.Value>
            <BaseSelect.Icon data-slot="select-icon"
              className="flex shrink-0 text-on-surface-variant transition-[transform,translate,scale,rotate,color] spring-spatial-fast data-popup-open:rotate-180 data-popup-open:text-(--select-accent)">
              <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </BaseSelect.Icon>
          </BaseSelect.Trigger>
          {outlined && (
            <fieldset aria-hidden="true" data-slot="select-outline"
              className={cn(
                "pointer-events-none absolute inset-x-0 bottom-0 m-0 min-w-0 rounded-[inherit] border border-outline/80 px-[calc(var(--select-pad)-0.25rem)] transition-colors spring-effects-fast",
                inside ? "-top-1.5" : "top-0",
                "peer-hover:border-on-surface peer-[:is(:focus-visible,[data-popup-open])]:border-2 peer-[:is(:focus-visible,[data-popup-open])]:border-(--select-accent) group-data-invalid/select:border-error",
                "peer-[:is(:focus-visible,[data-popup-open],:not([data-placeholder]))]:[&>legend]:max-w-full",
              )}>
              {inside && (
                <legend className="block h-3 max-w-0 overflow-hidden text-body-small whitespace-nowrap opacity-0 transition-[max-width] spring-spatial-fast">
                  <span className="px-1">{label}</span>
                </legend>
              )}
            </fieldset>
          )}
          {inside && (
            <BaseSelect.Label
              data-slot="select-label"
              className={cn(
                "pointer-events-none absolute start-[calc(var(--select-pad)+var(--select-indent,0rem))] end-[calc(var(--select-pad)+2rem)] top-1/2 -translate-y-1/2 truncate text-on-surface-variant",
                "transition-[top,inset-inline-start,font-size,line-height,color] spring-spatial-fast",
                size === "sm" ? "text-body-medium" : "text-body-large",
                "peer-[:is(:focus-visible,[data-popup-open],:not([data-placeholder]))]:text-body-small",
                "peer-[:is(:focus-visible,[data-popup-open])]:text-(--select-accent) group-data-invalid/select:text-error",
                outlined
                  ? "peer-[:is(:focus-visible,[data-popup-open],:not([data-placeholder]))]:top-0 peer-[:is(:focus-visible,[data-popup-open],:not([data-placeholder]))]:start-(--select-pad)"
                  : "peer-[:is(:focus-visible,[data-popup-open],:not([data-placeholder]))]:top-[calc(var(--ex-control-height)/2-0.625rem)]",
              )}
            >
              {label}
            </BaseSelect.Label>
          )}
        </div>
        <BaseSelect.Portal container={portalContainer}>
          <BaseSelect.Positioner positionMethod="fixed" alignItemWithTrigger={false} sideOffset={6} collisionPadding={8} className="z-50 outline-none">
            <BaseSelect.Popup
              data-slot="select-menu"
              data-motion={motion}
              className={cn(
                "max-h-[min(22rem,var(--available-height))] min-w-[min(var(--anchor-width),var(--available-width))] max-w-[min(var(--available-width),max(22rem,var(--anchor-width)))] overflow-y-auto overscroll-contain rounded-shape-large border border-outline-variant/65 bg-surface-container-lowest p-1.5 text-on-surface shadow-elevation-3 outline-none dark:bg-surface-container-high",
                "origin-(--transform-origin) transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast",
                "data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0",
              )}
            >
              <BaseSelect.List data-slot="select-list" className="flex flex-col gap-0.5">
                {children ??
                  items?.map((item, index) => (
                    <SelectItem key={itemKey(item.value, index)} value={item.value} icon={item.icon} disabled={item.disabled}>
                      {item.label}
                    </SelectItem>
                  ))}
              </BaseSelect.List>
            </BaseSelect.Popup>
          </BaseSelect.Positioner>
        </BaseSelect.Portal>
      </BaseSelect.Root>
      {supportingText && !invalid && <Field.Description className="px-4 text-body-small text-on-surface-variant">{supportingText}</Field.Description>}
      {invalid && errorText && <Field.Error match className="px-4 text-body-small text-error">{errorText}</Field.Error>}
    </Field.Root>
  );
}

export interface SelectItemProps extends Omit<BaseSelect.Item.Props, "className"> {
  icon?: React.ReactNode;
  className?: string;
}

export function SelectItem({ className, icon, children, ...props }: SelectItemProps) {
  return (
    <BaseSelect.Item
      data-slot="select-item"
      className={cn(
        "state-layer relative flex min-h-10 shrink-0 cursor-pointer select-none items-center gap-3 px-3 py-2 text-body-medium outline-none",
        "transition-[border-radius,background-color,color] spring-spatial-fast",
        // Outer corners follow the menu's curve; a selected option rounds on every side.
        "rounded-shape-extra-small first:rounded-t-[calc(var(--ex-shape-corner-large)-0.375rem)] last:rounded-b-[calc(var(--ex-shape-corner-large)-0.375rem)]",
        "[[data-slot=select-group-label]+&]:rounded-t-[calc(var(--ex-shape-corner-large)-0.375rem)]",
        "data-highlighted:before:opacity-(--ex-state-hover)",
        "data-selected:rounded-shape-medium data-selected:bg-secondary-container data-selected:text-on-secondary-container",
        "data-disabled:cursor-default data-disabled:opacity-(--ex-disabled-content)",
        "[&_svg]:size-5 [&_svg]:shrink-0",
        className,
      )}
      {...props}
    >
      {icon && <span aria-hidden="true" className="flex shrink-0">{icon}</span>}
      <BaseSelect.ItemText className="min-w-0 flex-1 wrap-anywhere">{children}</BaseSelect.ItemText>
      <BaseSelect.ItemIndicator className="flex">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <path d="M9.55 17.65 4.2 12.3l1.43-1.4 3.92 3.92 8.82-8.82 1.43 1.4Z" />
        </svg>
      </BaseSelect.ItemIndicator>
    </BaseSelect.Item>
  );
}

export const SelectGroup = BaseSelect.Group;

export function SelectGroupLabel({ className, ...props }: BaseSelect.GroupLabel.Props & { className?: string }) {
  return <BaseSelect.GroupLabel data-slot="select-group-label" className={cn("px-3 pt-2 pb-1 text-label-medium text-on-surface-variant", className)} {...props} />;
}

export function SelectSeparator({ className, ...props }: BaseSelect.Separator.Props & { className?: string }) {
  return <BaseSelect.Separator className={cn("mx-3 my-1 h-px bg-outline-variant", className)} {...props} />;
}
