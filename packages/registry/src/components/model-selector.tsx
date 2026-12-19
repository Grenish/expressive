"use client";

import * as React from "react";
import { Select } from "@base-ui/react/select";
import { Combobox } from "@base-ui/react/combobox";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

export type ModelCapability = "vision" | "tools" | "reasoning" | "web" | "files" | "audio";

export interface ModelOption {
  id: string;
  name: string;
  description?: string;
  /** Heading to list the model under, e.g. its provider. */
  group?: string;
  /** A leading mark, e.g. the provider's logo. Shown in the trigger too. */
  icon?: React.ReactNode;
  capabilities?: readonly ModelCapability[];
  /** Supported reasoning levels, in ascending order. Omit for fixed-effort models. */
  efforts?: readonly string[];
  defaultEffort?: string;
  /** A short context, cost or availability label supplied by the app. */
  badge?: string;
  /** Replaces the description when a disabled model needs an explanation. */
  disabledReason?: string;
  disabled?: boolean;
}

const capabilityIcons: Record<ModelCapability, string> = {
  vision:
    "M12 16q1.88 0 3.19-1.31Q16.5 13.38 16.5 11.5t-1.31-3.19Q13.88 7 12 7T8.81 8.31Q7.5 9.63 7.5 11.5t1.31 3.19Q10.13 16 12 16Zm0-1.8q-1.13 0-1.91-.79-.79-.78-.79-1.91t.79-1.91Q10.88 8.8 12 8.8t1.91.79q.79.78.79 1.91t-.79 1.91q-.78.79-1.91.79ZM12 19q-3.65 0-6.65-2.04Q2.35 14.93 1 11.5q1.35-3.42 4.35-5.46Q8.35 4 12 4t6.65 2.04q3 2.04 4.35 5.46-1.35 3.43-4.35 5.46Q15.65 19 12 19Z",
  tools:
    "m21.3 18.6-6.5-6.5q.35-.62.53-1.31.17-.69.17-1.42 0-2.3-1.6-3.89-1.6-1.6-3.9-1.6-.7 0-1.37.18-.68.17-1.28.52l3.4 3.4-2.8 2.8-3.4-3.4q-.35.6-.52 1.28-.18.67-.18 1.37 0 2.3 1.6 3.9 1.6 1.6 3.9 1.6.73 0 1.42-.18.69-.17 1.31-.52l6.5 6.5q.3.3.7.3.4 0 .7-.3l.82-.82q.3-.3.3-.7 0-.4-.3-.7Z",
  reasoning:
    "M12 22q-.82 0-1.41-.59Q10 20.82 10 20h4q0 .82-.59 1.41Q12.82 22 12 22Zm-4-3v-2h8v2Zm.25-3q-1.73-1.02-2.74-2.75Q4.5 11.52 4.5 9.5q0-3.13 2.19-5.31Q8.88 2 12 2t5.31 2.19Q19.5 6.38 19.5 9.5q0 2.02-1.01 3.75T15.75 16Z",
  web: "M12 22q-2.07 0-3.9-.79-1.82-.78-3.17-2.13-1.36-1.36-2.14-3.18Q2 14.07 2 12t.79-3.9q.78-1.82 2.14-3.17Q6.28 3.57 8.1 2.79 9.93 2 12 2t3.9.79q1.82.78 3.17 2.14 1.36 1.35 2.14 3.17Q22 9.93 22 12t-.79 3.9q-.78 1.82-2.14 3.18-1.35 1.35-3.17 2.13Q14.07 22 12 22Zm0-2.05q.65-.9 1.13-1.88.47-.97.77-2.07h-3.8q.3 1.1.78 2.07.47.98 1.12 1.88ZM9.4 19.55q-.45-.82-.79-1.71-.33-.89-.56-1.84H5.1q.72 1.25 1.81 2.18Q8 19.1 9.4 19.55Zm5.2 0q1.4-.45 2.49-1.37 1.09-.93 1.81-2.18h-2.95q-.23.95-.56 1.84-.34.89-.79 1.71ZM4.25 14h3.4q-.08-.5-.12-.99Q7.5 12.52 7.5 12t.03-1.01q.04-.49.12-.99h-3.4q-.13.5-.19.99Q4 11.48 4 12t.06 1.01q.06.49.19.99Zm5.4 0h4.7q.08-.5.11-.99.04-.49.04-1.01t-.04-1.01q-.03-.49-.11-.99h-4.7q-.08.5-.11.99-.04.49-.04 1.01t.04 1.01q.03.49.11.99Zm6.7 0h3.4q.13-.5.19-.99Q20 12.52 20 12t-.06-1.01q-.06-.49-.19-.99h-3.4q.08.5.12.99.03.49.03 1.01t-.03 1.01q-.04.49-.12.99Zm-.4-6h2.95q-.72-1.25-1.81-2.18Q16 4.9 14.6 4.45q.45.82.79 1.71.33.89.56 1.84ZM10.1 8h3.8q-.3-1.1-.77-2.07Q12.65 4.95 12 4.05q-.65.9-1.12 1.88Q10.4 6.9 10.1 8Zm-5 0h2.95q.23-.95.56-1.84.34-.89.79-1.71-1.4.45-2.49 1.37Q5.82 6.75 5.1 8Z",
  files:
    "M8 18h8v-2H8Zm0-4h8v-2H8Zm-2 8q-.82 0-1.41-.59Q4 20.83 4 20V4q0-.82.59-1.41Q5.18 2 6 2h8l6 6v12q0 .83-.59 1.41Q18.82 22 18 22Zm7-13V4H6v16h12V9Z",
  audio:
    "M12 14q-1.25 0-2.12-.88Q9 12.25 9 11V5q0-1.25.88-2.12Q10.75 2 12 2t2.13.88Q15 3.75 15 5v6q0 1.25-.87 2.12Q13.25 14 12 14Zm-1 7v-3.07q-2.6-.35-4.3-2.33Q5 13.62 5 11h2q0 2.07 1.46 3.54Q9.93 16 12 16t3.54-1.46Q17 13.07 17 11h2q0 2.62-1.7 4.6T13 17.93V21Z",
};

const defaultCapabilityLabels: Record<ModelCapability, string> = {
  vision: "Vision",
  tools: "Tools",
  reasoning: "Reasoning",
  web: "Web search",
  files: "Files",
  audio: "Audio",
};

export interface ModelSelectorProps extends Omit<Combobox.Root.Props<string>,
  "items" | "children" | "multiple" | "inputValue" | "defaultInputValue" | "onInputValueChange" | "filter" | "filteredItems" | "inline" | "grid" | "virtualized" | "limit"> {
  models: readonly ModelOption[];
  /** Show descriptions, capabilities and capability filters. */
  showDetails?: boolean;
  /** Controlled reasoning preference. Unsupported levels fall back to the model default. */
  effort?: string;
  defaultEffort?: string;
  onEffortChange?: (value: string) => void;
  effortName?: string;
  effortLabels?: Record<string, string>;
  /** Mount the menu within a scoped theme or dialog. Defaults to document.body. */
  portalContainer?: Combobox.Portal.Props["container"];
  label?: string;
  placeholder?: React.ReactNode;
  searchPlaceholder?: string;
  emptyMessage?: React.ReactNode;
  /** Rename capabilities in the list, search index and filter buttons. */
  capabilityLabels?: Partial<Record<ModelCapability, string>>;
  side?: "top" | "bottom";
  align?: "start" | "center" | "end";
  motion?: MotionProp;
  className?: string;
}

type ModelGroup = { name: string; items: string[] };

// Keep the values primitive so form submission and callbacks always use IDs,
// including when the current selection is outside the filtered results.
function groupModels(models: readonly ModelOption[]): ModelGroup[] {
  const groups = new Map<string, string[]>([["", []]]);
  for (const { id, group = "" } of models) {
    const ids = groups.get(group) ?? [];
    ids.push(id);
    groups.set(group, ids);
  }
  return Array.from(groups, ([name, items]) => ({ name, items })).filter(({ items }) => items.length);
}

function CapabilityIcon({ capability }: { capability: ModelCapability }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4 shrink-0">
      <path d={capabilityIcons[capability]} />
    </svg>
  );
}

// A preference can outlive the model that introduced it. Resolve it against
// the current catalog for both the control and the outgoing request.
export function resolveModelEffort(model: ModelOption | undefined, preference?: string) {
  const levels = model?.efforts;
  if (preference && levels?.includes(preference)) return preference;
  if (model?.defaultEffort && levels?.includes(model.defaultEffort)) return model.defaultEffort;
  return levels?.[0];
}

function EffortMark({ index, count }: { index: number; count: number }) {
  const active = count === 1 ? 4 : 1 + Math.round(3 * index / (count - 1));
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4 shrink-0" fill="currentColor">
      {[5, 9, 13, 17].map((height, i) => (
        <rect key={height} x={1 + i * 5} y={19 - height} width={3} height={height} rx={1.5} opacity={i < active ? 1 : 0.22} />
      ))}
    </svg>
  );
}

interface EffortPickerProps extends Pick<ModelSelectorProps, "effort" | "effortName" | "effortLabels" | "disabled" | "readOnly" | "form" | "portalContainer" | "side" | "motion"> {
  model: ModelOption;
  onChange: (value: string) => void;
}

function EffortPicker({ model, effort, effortName, effortLabels, disabled, readOnly, form, portalContainer, side, motion, onChange }: EffortPickerProps) {
  const value = resolveModelEffort(model, effort);
  if (!model.efforts || !value) return null;
  const items = model.efforts.map((level) => ({
    value: level,
    label: effortLabels?.[level] ?? (level === "xhigh" ? "Extra high" : level.charAt(0).toUpperCase() + level.slice(1)),
  }));
  const index = model.efforts.indexOf(value);
  return (
    <Select.Root<string> name={effortName} form={form} value={value} items={items} disabled={disabled || model.disabled}
      readOnly={readOnly} onValueChange={(next) => { if (next != null) onChange(next); }}>
      <Select.Label render={<span />} className="sr-only">Reasoning effort</Select.Label>
      <span aria-hidden="true" className="h-4 w-px shrink-0 bg-outline-variant" />
      <Select.Trigger data-slot="model-selector-effort" data-motion={motion} title={`Reasoning effort · ${items[index]!.label}`}
        className="state-layer focus-ring inline-flex h-full shrink-0 cursor-pointer items-center gap-1.5 rounded-pill px-3 text-label-large text-on-surface-variant outline-none transition-colors spring-effects-fast data-popup-open:bg-secondary-container data-popup-open:text-on-secondary-container data-disabled:cursor-default data-disabled:opacity-(--ex-disabled-content)">
        <EffortMark index={index} count={items.length} />
        <Select.Value className="max-w-24 truncate max-sm:in-data-[slot=prompt-input-toolbar]:sr-only" />
      </Select.Trigger>
      <Select.Portal container={portalContainer}>
        <Select.Positioner positionMethod="fixed" alignItemWithTrigger={false} side={side} align="end" sideOffset={8} collisionPadding={8} className="z-50 outline-none">
          <Select.Popup data-slot="model-selector-effort-menu" data-motion={motion}
            className="max-h-(--available-height) w-48 max-w-(--available-width) origin-(--transform-origin) overflow-y-auto rounded-shape-large border border-outline-variant/65 bg-surface-container-lowest p-1.5 text-on-surface shadow-elevation-3 outline-none transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 dark:bg-surface-container-high">
            <Select.List>
              <Select.Group>
                <Select.GroupLabel className="px-3 py-2 text-label-medium text-on-surface-variant">Reasoning effort</Select.GroupLabel>
                {items.map((item, i) => (
                  <Select.Item key={item.value} value={item.value}
                    className="state-layer flex min-h-10 cursor-pointer items-center gap-3 rounded-shape-medium px-3 py-2 text-label-large outline-none data-highlighted:before:opacity-(--ex-state-hover) data-selected:bg-secondary-container data-selected:text-on-secondary-container">
                    <EffortMark index={i} count={items.length} />
                    <Select.ItemText className="min-w-0 flex-1 wrap-anywhere">{item.label}</Select.ItemText>
                    <Select.ItemIndicator><Check /></Select.ItemIndicator>
                  </Select.Item>
                ))}
              </Select.Group>
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

function Check() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0">
      <path d="m5 12 4.5 4.5L19 7" />
    </svg>
  );
}

export function ModelSelector({
  models,
  showDetails = false,
  effort,
  defaultEffort,
  onEffortChange,
  effortName,
  effortLabels,
  label = "Model",
  placeholder = "Choose a model",
  searchPlaceholder = "Search models",
  emptyMessage = "No matching models",
  capabilityLabels,
  portalContainer,
  side = "top",
  align = "start",
  motion,
  className,
  onOpenChangeComplete,
  onValueChange,
  ...root
}: ModelSelectorProps) {
  const [preference, setPreference] = React.useState(defaultEffort);
  const [query, setQuery] = React.useState("");
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [filters, setFilters] = React.useState<ModelCapability[]>([]);
  const input = React.useRef<HTMLInputElement>(null);
  const panelId = React.useId();
  const labels = React.useMemo(() => ({ ...defaultCapabilityLabels, ...capabilityLabels }), [capabilityLabels]);
  const { items, byId, capabilities, search } = React.useMemo(() => {
    const byId = new Map(models.map((model) => [model.id, model]));
    const capabilities = showDetails ? Array.from(new Set(models.flatMap((model) => model.capabilities ?? []))) : [];
    const search = new Map(models.map((model) => [model.id, [
      model.id, model.name, model.group, model.badge,
      ...(showDetails ? [model.description, ...(model.capabilities?.map((key) => labels[key]) ?? [])] : []),
    ].join(" ").toLowerCase()]));
    return { items: groupModels(models), byId, capabilities, search };
  }, [models, labels, showDetails]);

  const results = React.useMemo(() => {
    if (!query.trim() && (!showDetails || !filters.length)) return items;
    const terms = query.trim().toLowerCase().split(/\s+/);
    return groupModels(models.filter((model) =>
      (!showDetails || filters.every((key) => model.capabilities?.includes(key))) &&
      terms.every((term) => search.get(model.id)!.includes(term)),
    ));
  }, [models, items, search, filters, query, showDetails]);

  function reset() {
    setQuery("");
    setFilters([]);
    input.current?.focus();
  }

  return (
    <Combobox.Root<string>
      autoHighlight
      itemToStringLabel={(id) => byId.get(id)?.name ?? id}
      {...root}
      items={items}
      filteredItems={results}
      inputValue={query}
      onInputValueChange={setQuery}
      onValueChange={(id, event) => {
        // Closed-trigger typeahead can commit by ID before disabled rows mount.
        if (id !== null && byId.get(id)?.disabled) {
          event.cancel();
          return;
        }
        onValueChange?.(id, event);
      }}
      onOpenChangeComplete={(open) => {
        if (!open) {
          setQuery("");
          setFilters([]);
          setFilterOpen(false);
        }
        onOpenChangeComplete?.(open);
      }}
    >
      <Combobox.Label className="sr-only">{label}</Combobox.Label>
      <span data-slot="model-selector-controls" data-motion={motion}
        className="inline-flex h-(--ex-control-height) min-w-0 max-w-full shrink items-center rounded-pill border border-outline-variant/65 bg-surface-container-low text-on-surface [--ex-control-height:2.375rem] in-data-[slot=prompt-input-toolbar]:border-transparent in-data-[slot=prompt-input-toolbar]:bg-surface-container/60">
        <Combobox.Trigger
          data-slot="model-selector"
          data-motion={motion}
          className={cn(
            "group/model state-layer focus-ring relative inline-flex h-full min-w-0 shrink cursor-pointer select-none items-center gap-2 rounded-pill ps-3 pe-2.5 max-sm:in-data-[slot=prompt-input-toolbar]:px-2",
            "text-label-large outline-none transition-colors spring-effects-fast data-popup-open:bg-secondary-container data-popup-open:text-on-secondary-container",
            "data-disabled:cursor-default data-disabled:opacity-(--ex-disabled-content)",
            className,
          )}
        >
          <span className="min-w-0 truncate">
            <Combobox.Value>
              {(value: string | null) => {
                const model = value == null ? undefined : byId.get(value);
                if (!model) return placeholder;
                return (
                  <span className="flex min-w-0 items-center gap-2">
                    {model.icon && <span aria-hidden="true" className="flex shrink-0 [&_svg]:size-4.5">{model.icon}</span>}
                    <span className="truncate">{model.name}</span>
                  </span>
                );
              }}
            </Combobox.Value>
          </span>
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 shrink-0 transition-transform spring-spatial-fast group-data-popup-open/model:rotate-180 max-sm:in-data-[slot=prompt-input-toolbar]:hidden"
            fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </Combobox.Trigger>
        <Combobox.Value>
          {(id: string | null) => {
            const model = id == null ? undefined : byId.get(id);
            if (!model?.efforts?.length) return null;
            return (
              <EffortPicker key={model.id} model={model} effort={effort ?? preference} effortName={effortName} effortLabels={effortLabels}
                disabled={root.disabled} readOnly={root.readOnly} form={root.form} portalContainer={portalContainer} side={side} motion={motion}
                onChange={(next) => {
                  if (effort === undefined) setPreference(next);
                  onEffortChange?.(next);
                }} />
            );
          }}
        </Combobox.Value>
      </span>
      <Combobox.Portal container={portalContainer}>
        <Combobox.Positioner positionMethod="fixed" side={side} align={align} sideOffset={8} collisionPadding={8} className="z-50 outline-none">
          <Combobox.Popup
            data-slot="model-selector-menu"
            data-motion={motion}
            aria-label={label}
            className={cn(
              "flex max-h-[min(32rem,var(--available-height))] max-w-(--available-width) flex-col overflow-hidden rounded-shape-extra-large border border-outline-variant/65 bg-surface-container-lowest text-on-surface shadow-elevation-3 outline-none dark:bg-surface-container-high",
              showDetails ? "w-[25rem]" : "w-[19rem]",
              "origin-(--transform-origin) transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast",
              "data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0",
            )}
          >
            <div className="flex shrink-0 items-center gap-2 border-b border-outline-variant/60 py-2 ps-4 pe-2.5 text-on-surface-variant">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="10.5" cy="10.5" r="6.75" /><path d="m16 16 4.5 4.5" />
              </svg>
              <Combobox.Input ref={input} data-slot="model-selector-search" aria-label={searchPlaceholder}
                placeholder={searchPlaceholder} spellCheck={false}
                className="h-9 min-w-0 flex-1 bg-transparent text-body-medium text-on-surface caret-primary outline-none placeholder:text-on-surface-variant any-pointer-coarse:text-base" />
              {(query || (showDetails && filters.length > 0)) && (
                <button type="button" onClick={reset} className="state-layer focus-ring h-8 cursor-pointer rounded-shape-full px-2 text-label-medium text-primary">Clear</button>
              )}
              {capabilities.length > 0 && (
                <button type="button" aria-expanded={filterOpen} aria-controls={panelId} aria-label="Filter by capability"
                  aria-description={filters.length ? filters.map((key) => labels[key]).join(", ") : undefined}
                  title="Filter by capability" onClick={() => setFilterOpen(!filterOpen)}
                  className={cn("state-layer focus-ring inline-flex h-9 min-w-9 cursor-pointer items-center justify-center gap-1 rounded-shape-full px-2",
                    filterOpen || filters.length ? "bg-secondary-container text-on-secondary-container" : "hover:bg-surface-container-high")}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                    <path d="M3 7h3m5 0h10M3 17h10m5 0h3" /><circle cx="8.5" cy="7" r="2.5" /><circle cx="15.5" cy="17" r="2.5" />
                  </svg>
                  {filters.length > 0 && <span className="text-label-medium">{filters.length}</span>}
                </button>
              )}
            </div>
            <div id={panelId} data-slot="model-selector-filters" role="group" aria-label="Capabilities" hidden={!showDetails || !filterOpen}
              className="flex max-h-[min(8rem,calc(var(--available-height)*0.35))] shrink-0 flex-wrap gap-1.5 overflow-y-auto border-b border-outline-variant/60 p-3 [&[hidden]]:hidden">
              {capabilities.map((key) => {
                const selected = filters.includes(key);
                return (
                  <button type="button" key={key} aria-pressed={selected}
                    onClick={() => setFilters(selected ? filters.filter((filter) => filter !== key) : [...filters, key])}
                    className={cn("state-layer focus-ring inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-shape-full border px-3 text-label-medium transition-colors spring-effects-fast",
                      selected ? "border-transparent bg-primary text-on-primary" : "border-outline-variant text-on-surface-variant")}>
                    <CapabilityIcon capability={key} />{labels[key]}
                  </button>
                );
              })}
            </div>
            <Combobox.Empty>
              <div className="p-6 text-center text-body-medium text-on-surface-variant">{emptyMessage}</div>
            </Combobox.Empty>
            <Combobox.List data-slot="model-selector-list" aria-label={label} className="min-h-0 overflow-y-auto overscroll-contain p-2 scroll-py-2 outline-none empty:p-0">
              {({ name, items }: ModelGroup) => (
                <Combobox.Group key={name} items={items} className="flex flex-col gap-0.5 not-first:mt-1.5">
                  {name && <Combobox.GroupLabel className="flex items-center gap-3 px-3 py-1.5 text-label-medium text-on-surface-variant after:h-px after:flex-1 after:bg-outline-variant/50">{name}</Combobox.GroupLabel>}
                  <Combobox.Collection>
                    {(id: string) => <ModelSelectorItem key={id} model={byId.get(id)!} labels={labels} showDetails={showDetails} />}
                  </Combobox.Collection>
                </Combobox.Group>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}

function ModelSelectorItem({ model, labels, showDetails }: { model: ModelOption; labels: Record<ModelCapability, string>; showDetails: boolean }) {
  const description = model.disabled && model.disabledReason ? model.disabledReason : showDetails && model.description;
  return (
    <Combobox.Item value={model.id} disabled={model.disabled} data-slot="model-selector-item"
      className={cn(
        "state-layer relative flex min-h-10 shrink-0 cursor-pointer select-none items-center gap-3 rounded-shape-medium px-3 py-2 outline-none",
        "transition-colors spring-effects-fast data-highlighted:before:opacity-(--ex-state-hover)",
        "data-selected:bg-secondary-container data-selected:text-on-secondary-container",
        "data-disabled:cursor-default data-disabled:opacity-(--ex-disabled-content)",
      )}>
      {model.icon && <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center [&_svg]:size-5">{model.icon}</span>}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-title-small wrap-anywhere">{model.name}</span>
          {model.badge && <span className="rounded-shape-small bg-surface-container-highest px-1.5 py-0.5 text-label-small wrap-anywhere text-on-surface-variant in-data-selected:bg-on-secondary-container/10 in-data-selected:text-on-secondary-container">{model.badge}</span>}
        </span>
        {description && <span className="text-body-small wrap-anywhere opacity-85">{description}</span>}
        {showDetails && !!model.capabilities?.length && (
          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-label-small text-on-surface-variant in-data-selected:text-on-secondary-container">
            {model.capabilities.map((key) => (
              <span key={key} aria-hidden="true" className="inline-flex items-center gap-1.5 wrap-anywhere not-first:before:size-0.5 not-first:before:rounded-shape-full not-first:before:bg-current">
                {labels[key]}
              </span>
            ))}
            <span className="sr-only">{model.capabilities.map((key) => labels[key]).join(", ")}</span>
          </span>
        )}
      </span>
      <Combobox.ItemIndicator className="flex shrink-0"><Check /></Combobox.ItemIndicator>
    </Combobox.Item>
  );
}
