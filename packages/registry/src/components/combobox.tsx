"use client";

import * as React from "react";
import { Combobox as BaseCombobox } from "@base-ui/react/combobox";
import { Field } from "@base-ui/react/field";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";

/*
 * Combobox is Select with a text field: type to narrow a long list, then pick.
 * It shares its sizes, surfaces and label placements with Select and TextField.
 * Base UI owns filtering, the highlight, selection and form state.
 */

export interface ComboboxItemData<Value = unknown> {
  /** Unique, and stable between requests: a record's ID rather than the record. */
  value: Value;
  /** Shown in the list and the field, and matched against what people type. */
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface ComboboxGroupData<Value = unknown> {
  label: string;
  items: readonly ComboboxItemData<Value>[];
}

type RootProps<Value, Multiple extends boolean> = BaseCombobox.Root.Props<Value, Multiple, ComboboxItemData<Value>>;

export interface ComboboxProps<Value, Multiple extends boolean = false>
  extends Omit<RootProps<Value, Multiple>, "items" | "filteredItems" | "children" | "inline" | "grid" | "virtualized"> {
  label: string;
  /** A flat list or groups. Leave it undefined until the first request finishes. */
  items?: readonly ComboboxItemData<Value>[] | readonly ComboboxGroupData<Value>[];
  /** Show progress in the field, and loadingText while there is nothing to list. */
  loading?: boolean;
  loadingText?: React.ReactNode;
  /** Shown when nothing matches. */
  emptyText?: React.ReactNode;
  /** Add a button that clears the selection and the text. */
  clearable?: boolean;
  variant?: "filled" | "outlined" | "soft" | "pill" | "underlined";
  size?: "sm" | "md" | "lg";
  labelPlacement?: "inside" | "outside";
  placeholder?: string;
  supportingText?: React.ReactNode;
  /** Replaces supportingText while invalid. */
  errorText?: React.ReactNode;
  invalid?: boolean;
  /** A fixed icon takes precedence over the selected option's icon. */
  leadingIcon?: React.ReactNode;
  /** Mount the menu inside a scoped theme or dialog. */
  portalContainer?: BaseCombobox.Portal.Props["container"];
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

const iconButton =
  "state-layer -my-0.5 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-on-surface-variant outline-none hover:before:opacity-(--ex-state-hover) focus-visible:before:opacity-(--ex-state-focus) data-disabled:cursor-default";

function itemKey(value: unknown, fallback: string) {
  return typeof value === "string" || typeof value === "number" ? `${typeof value}:${value}` : fallback;
}

function isGroup<Value>(entry: ComboboxItemData<Value> | ComboboxGroupData<Value>): entry is ComboboxGroupData<Value> {
  return "items" in entry;
}

function flatten<Value>(items: ComboboxProps<Value>["items"]): readonly ComboboxItemData<Value>[] {
  return (items ?? []).flatMap((entry: ComboboxItemData<Value> | ComboboxGroupData<Value>) => (isGroup(entry) ? entry.items : [entry]));
}

function CloseIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className={className}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

function LeadingIcon({ children }: { children: React.ReactNode }) {
  return (
    <span data-slot="combobox-leading" aria-hidden="true"
      className="pointer-events-none absolute start-(--combobox-pad) top-1/2 flex size-6 -translate-y-1/2 items-center justify-center text-on-surface-variant [&_svg]:size-5">
      {children}
    </span>
  );
}

export function Combobox<Value, Multiple extends boolean = false>({
  label,
  items,
  loading = false,
  loadingText = "Loading…",
  emptyText = "No matches",
  clearable = false,
  variant = "filled",
  size = "md",
  labelPlacement = "inside",
  placeholder,
  supportingText,
  errorText,
  invalid,
  leadingIcon,
  portalContainer,
  disabled,
  motion,
  className,
  ...root
}: ComboboxProps<Value, Multiple>) {
  const inside = labelPlacement === "inside";
  const outlined = variant === "outlined";
  const underline = variant === "underlined" || variant === "filled";
  const stacked = inside && !outlined;
  const equal = root.isItemEqualToValue ?? Object.is;

  const options = React.useMemo(() => flatten(items), [items]);
  const collection = React.useMemo(
    () =>
      // createItems is typed for primitives. Constraining Value to match would infer
      // literals from inline items and reject a plain string from useState.
      BaseCombobox.createItems<ComboboxItemData<Value>, never>((items ?? []) as readonly ComboboxItemData<Value>[], {
        getValue: (item) => item.value as never,
        getLabel: (item) => item.label,
      }) as unknown as RootProps<Value, Multiple>["items"],
    [items],
  );

  // A server search replaces items, so a chosen option may no longer be listed.
  // Remember what was, to keep showing its label and icon instead of its ID.
  const seen = React.useRef(new Map<Value, ComboboxItemData<Value>>());
  React.useEffect(() => {
    for (const item of options) seen.current.set(item.value, item);
  }, [options]);
  const option = (value: Value) => options.find((item) => equal(item.value, value)) ?? seen.current.get(value);
  const labelOf = (value: Value) => option(value)?.label ?? root.itemToStringLabel?.(value) ?? String(value);

  const input = (hasChips: boolean) => (
    <BaseCombobox.Input
      data-slot="combobox-input"
      // A blank placeholder keeps :placeholder-shown meaningful for the floating label.
      placeholder={hasChips ? " " : placeholder || " "}
      className={cn(
        "min-w-16 flex-1 bg-transparent text-on-surface outline-none placeholder:text-on-surface-variant",
        size === "sm" ? "text-body-medium" : "text-body-large",
        // As tall as a chip, so the field keeps its height when chips appear.
        root.multiple && "h-7",
        inside && "placeholder:opacity-0 focus:placeholder:opacity-100",
      )}
    />
  );

  return (
    <Field.Root
      data-slot="combobox"
      data-variant={variant}
      data-size={size}
      data-label-placement={labelPlacement}
      data-motion={motion}
      invalid={invalid}
      disabled={disabled}
      className={cn(
        "group/combobox flex w-full min-w-0 flex-col gap-1.5 data-disabled:opacity-(--ex-disabled-content)",
        invalid ? "[--combobox-accent:var(--ex-color-error)]" : "[--combobox-accent:var(--ex-color-primary)]",
        className,
      )}
    >
      <BaseCombobox.Root<Value, Multiple, ComboboxItemData<Value>>
        autoHighlight
        {...root}
        items={collection}
        itemToStringLabel={labelOf}
        disabled={disabled}
      >
        {!inside && (
          <Field.Label data-slot="combobox-label" className="w-fit text-label-large text-on-surface group-data-invalid/combobox:text-error">
            {label}
          </Field.Label>
        )}
        <BaseCombobox.InputGroup
          data-slot="combobox-container"
          className={cn(
            "group/box relative flex min-h-(--ex-control-height) min-w-0 cursor-text items-center gap-1 py-1.5 pe-[calc(var(--combobox-pad)-0.375rem)] ps-[calc(var(--combobox-pad)+var(--combobox-indent,0rem))]",
            "transition-[background-color,box-shadow] spring-effects-fast group-data-disabled/combobox:pointer-events-none",
            "has-[[data-slot=combobox-leading]]:[--combobox-indent:2.25rem]",
            variant === "underlined" ? "[--combobox-pad:0rem]" : variant === "pill" || size === "lg" ? "[--combobox-pad:1.25rem]" : "[--combobox-pad:1rem]",
            variants[variant],
            outlined && !inside && "bg-surface-container-lowest/80",
            underline && [
              "before:pointer-events-none before:absolute before:inset-x-0 before:bottom-0 before:h-px before:bg-outline",
              "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:scale-x-0 after:bg-(--combobox-accent) after:transition-transform after:spring-spatial-fast",
              "has-[input:focus]:after:scale-x-100 data-popup-open:after:scale-x-100 group-data-invalid/combobox:after:scale-x-100",
            ],
            !underline && !outlined && [
              "ring-1 ring-outline-variant/60 ring-inset group-data-invalid/combobox:ring-error",
              "has-[input:focus]:ring-2 has-[input:focus]:ring-(--combobox-accent) data-popup-open:ring-2 data-popup-open:ring-(--combobox-accent)",
            ],
            heights[labelPlacement][size],
            // Chips sit the same distance from the start, top and bottom, also when they wrap.
            root.multiple && !inside && [
              "py-[calc((var(--ex-control-height)-1.75rem)/2)]",
              !leadingIcon && variant !== "underlined" && variant !== "pill" && "has-[[data-slot=combobox-chip]]:ps-[calc((var(--ex-control-height)-1.75rem)/2)]",
            ],
          )}
        >
          {leadingIcon && <LeadingIcon>{leadingIcon}</LeadingIcon>}
          {root.multiple ? (
            <BaseCombobox.Chips
              data-slot="combobox-chips"
              className={cn("flex min-w-0 flex-1 flex-wrap items-center gap-1.5", stacked && (size === "lg" ? "pt-5" : "pt-4"))}
            >
              <BaseCombobox.Value>
                {(values: readonly Value[] | null) => (
                  <>
                    {values?.map((value) => {
                      const item = option(value);
                      const text = labelOf(value);
                      return (
                        <BaseCombobox.Chip
                          key={itemKey(value, text)}
                          data-slot="combobox-chip"
                          aria-label={text}
                          className={cn(
                            "focus-ring inline-flex h-7 min-w-0 max-w-full cursor-default items-center gap-1.5 rounded-shape-small bg-secondary-container pe-1 text-label-medium text-on-secondary-container",
                            item?.icon ? "ps-1" : "ps-2.5",
                          )}
                        >
                          {item?.icon && (
                            // A 20px slot leaves 4px on every side; avatars and their initials shrink to fit it.
                            <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center [&_svg]:size-4 [&>[data-slot=avatar]]:size-5 [&>[data-slot=avatar]]:text-[0.53125rem]">
                              {item.icon}
                            </span>
                          )}
                          <span className="truncate">{text}</span>
                          <BaseCombobox.ChipRemove
                            aria-label={`Remove ${text}`}
                            className="state-layer flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-full after:absolute after:-inset-1 hover:before:opacity-(--ex-state-hover)"
                          >
                            <CloseIcon className="size-3.5" />
                          </BaseCombobox.ChipRemove>
                        </BaseCombobox.Chip>
                      );
                    })}
                    {input(Boolean(values?.length))}
                  </>
                )}
              </BaseCombobox.Value>
            </BaseCombobox.Chips>
          ) : (
            <>
              {!leadingIcon && (
                <BaseCombobox.Value>
                  {(value: Value | null) => {
                    const icon = value == null ? null : option(value)?.icon;
                    return icon ? <LeadingIcon>{icon}</LeadingIcon> : null;
                  }}
                </BaseCombobox.Value>
              )}
              <div className={cn("flex min-w-0 flex-1", stacked && "pt-4")}>{input(false)}</div>
            </>
          )}
          {loading && (
            <svg data-slot="combobox-progress" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
              className="mx-1 size-5 shrink-0 animate-spin text-(--combobox-accent)">
              <path d="M12 3a9 9 0 0 1 9 9" />
            </svg>
          )}
          {clearable && (
            <BaseCombobox.Clear data-slot="combobox-clear" aria-label={`Clear ${label}`} className={iconButton}>
              <CloseIcon className="size-4" />
            </BaseCombobox.Clear>
          )}
          <BaseCombobox.Trigger data-slot="combobox-trigger" className={cn(iconButton, "data-popup-open:text-(--combobox-accent)")}>
            <BaseCombobox.Icon className="flex transition-[rotate] spring-spatial-fast in-data-popup-open:rotate-180">
              <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </BaseCombobox.Icon>
          </BaseCombobox.Trigger>
          {outlined && (
            <fieldset aria-hidden="true" data-slot="combobox-outline"
              className={cn(
                "pointer-events-none absolute inset-x-0 bottom-0 m-0 min-w-0 rounded-[inherit] border border-outline/80 px-[calc(var(--combobox-pad)-0.25rem)] transition-colors spring-effects-fast",
                inside ? "-top-1.5" : "top-0",
                "group-hover/box:border-on-surface group-has-[input:focus]/box:border-2 group-has-[input:focus]/box:border-(--combobox-accent) group-data-popup-open/box:border-2 group-data-popup-open/box:border-(--combobox-accent) group-data-invalid/combobox:border-error",
              )}>
              {inside && (
                <legend className={cn(
                  "block h-3 max-w-0 overflow-hidden text-body-small whitespace-nowrap opacity-0 transition-[max-width] spring-spatial-fast",
                  "group-has-[:is(input:focus,input:not(:placeholder-shown),[data-slot=combobox-chip])]/box:max-w-full group-data-popup-open/box:max-w-full",
                )}>
                  <span className="px-1">{label}</span>
                </legend>
              )}
            </fieldset>
          )}
          {inside && (
            <Field.Label
              data-slot="combobox-label"
              className={cn(
                "pointer-events-none absolute start-[calc(var(--combobox-pad)+var(--combobox-indent,0rem))] end-[calc(var(--combobox-pad)+2rem)] top-1/2 -translate-y-1/2 truncate text-on-surface-variant",
                "transition-[top,inset-inline-start,font-size,line-height,color] spring-spatial-fast",
                size === "sm" ? "text-body-medium" : "text-body-large",
                "group-has-[:is(input:focus,input:not(:placeholder-shown),[data-slot=combobox-chip])]/box:text-body-small group-data-popup-open/box:text-body-small",
                "group-has-[input:focus]/box:text-(--combobox-accent) group-data-popup-open/box:text-(--combobox-accent) group-data-invalid/combobox:text-error",
                outlined
                  ? "group-has-[:is(input:focus,input:not(:placeholder-shown),[data-slot=combobox-chip])]/box:top-0 group-has-[:is(input:focus,input:not(:placeholder-shown),[data-slot=combobox-chip])]/box:start-(--combobox-pad) group-data-popup-open/box:top-0 group-data-popup-open/box:start-(--combobox-pad)"
                  : "group-has-[:is(input:focus,input:not(:placeholder-shown),[data-slot=combobox-chip])]/box:top-[calc(var(--ex-control-height)/2-0.625rem)] group-data-popup-open/box:top-[calc(var(--ex-control-height)/2-0.625rem)]",
              )}
            >
              {label}
            </Field.Label>
          )}
        </BaseCombobox.InputGroup>
        <BaseCombobox.Portal container={portalContainer}>
          <BaseCombobox.Positioner positionMethod="fixed" align="start" sideOffset={6} collisionPadding={8} className="z-50 outline-none">
            <BaseCombobox.Popup
              data-slot="combobox-menu"
              data-motion={motion}
              className={cn(
                "max-h-[min(22rem,var(--available-height))] w-(--anchor-width) max-w-(--available-width) overflow-y-auto overscroll-contain rounded-shape-large border border-outline-variant/65 bg-surface-container-lowest p-1.5 text-on-surface shadow-elevation-3 outline-none scroll-py-1.5 dark:bg-surface-container-high",
                "origin-(--transform-origin) transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast",
                "data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0",
              )}
            >
              <BaseCombobox.Empty data-slot="combobox-empty" className="px-3 py-2.5 text-body-medium text-on-surface-variant empty:p-0">
                {loading ? loadingText : emptyText}
              </BaseCombobox.Empty>
              <BaseCombobox.List data-slot="combobox-list" className="flex flex-col gap-0.5 outline-none">
                {(entry: ComboboxItemData<Value> | ComboboxGroupData<Value>) =>
                  isGroup(entry) ? (
                    <BaseCombobox.Group key={entry.label} items={entry.items} data-slot="combobox-group" className="flex flex-col gap-0.5">
                      <BaseCombobox.GroupLabel data-slot="combobox-group-label" className="px-3 pt-2 pb-1 text-label-medium text-on-surface-variant">
                        {entry.label}
                      </BaseCombobox.GroupLabel>
                      <BaseCombobox.Collection>{renderItem}</BaseCombobox.Collection>
                    </BaseCombobox.Group>
                  ) : (
                    renderItem(entry)
                  )
                }
              </BaseCombobox.List>
            </BaseCombobox.Popup>
          </BaseCombobox.Positioner>
        </BaseCombobox.Portal>
      </BaseCombobox.Root>
      {supportingText && !invalid && <Field.Description className="px-4 text-body-small text-on-surface-variant">{supportingText}</Field.Description>}
      {invalid && errorText && <Field.Error match className="px-4 text-body-small text-error">{errorText}</Field.Error>}
    </Field.Root>
  );
}

function renderItem<Value>(item: ComboboxItemData<Value>) {
  return (
    <BaseCombobox.Item
      key={itemKey(item.value, item.label)}
      value={item.value}
      disabled={item.disabled}
      data-slot="combobox-item"
      className={cn(
        "state-layer relative flex min-h-10 shrink-0 cursor-pointer select-none items-center gap-3 px-3 py-2 text-body-medium outline-none",
        "transition-[border-radius,background-color,color] spring-spatial-fast",
        // Outer corners follow the menu's curve; a selected option rounds on every side.
        "rounded-shape-extra-small first:rounded-t-[calc(var(--ex-shape-corner-large)-0.375rem)] last:rounded-b-[calc(var(--ex-shape-corner-large)-0.375rem)]",
        "[[data-slot=combobox-group-label]+&]:rounded-t-[calc(var(--ex-shape-corner-large)-0.375rem)]",
        "data-highlighted:before:opacity-(--ex-state-hover)",
        "data-selected:rounded-shape-medium data-selected:bg-secondary-container data-selected:text-on-secondary-container",
        "data-disabled:cursor-default data-disabled:opacity-(--ex-disabled-content)",
        "[&_svg]:size-5 [&_svg]:shrink-0",
      )}
    >
      {item.icon && <span aria-hidden="true" className="flex shrink-0">{item.icon}</span>}
      <span className="min-w-0 flex-1 wrap-anywhere">{item.label}</span>
      <BaseCombobox.ItemIndicator className="flex">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <path d="M9.55 17.65 4.2 12.3l1.43-1.4 3.92 3.92 8.82-8.82 1.43 1.4Z" />
        </svg>
      </BaseCombobox.ItemIndicator>
    </BaseCombobox.Item>
  );
}
