"use client";

import * as React from "react";
import { Select as BaseSelect } from "@base-ui/react/select";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Model selector: a compact picker for the model behind a chat, made to sit in
 * a prompt toolbar or a top app bar. Each model can carry a description, an
 * icon (a provider mark) and capability icons, and models with a `group` are
 * listed under group headings in the order they first appear.
 *
 *   <ModelSelector
 *     value={model}
 *     onValueChange={setModel}
 *     models={[
 *       { id: "fast", name: "Fast", description: "Quick answers", capabilities: ["tools"] },
 *       { id: "deep", name: "Deep", description: "Thinks before answering", capabilities: ["reasoning", "vision"] },
 *     ]}
 *   />
 *
 * Built on Base UI's Select, so it's a real listbox: arrow keys, typeahead,
 * Home/End, and the value submits with a form under `name`.
 */

export type ModelCapability = "vision" | "tools" | "reasoning" | "web" | "files" | "audio";

export interface ModelOption {
  id: string;
  name: string;
  description?: string;
  /** Heading to list the model under, e.g. its provider. */
  group?: string;
  /** A leading mark, e.g. the provider's logo. Shown in the trigger too. */
  icon?: React.ReactNode;
  capabilities?: ModelCapability[];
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

export interface ModelSelectorProps extends Omit<BaseSelect.Root.Props<string>, "items" | "children" | "multiple"> {
  models: ModelOption[];
  /** Accessible name of the picker. */
  label?: string;
  /** Shown in the trigger while nothing is chosen. */
  placeholder?: React.ReactNode;
  /** Rename capabilities, e.g. for translation. */
  capabilityLabels?: Partial<Record<ModelCapability, string>>;
  /** Where the list opens. "top" suits a prompt toolbar at the bottom of the screen; it flips when there's no room. */
  side?: "top" | "bottom";
  align?: "start" | "center" | "end";
  motion?: MotionProp;
  className?: string;
}

/** Models grouped by `group`, groups in order of first appearance. Ungrouped models come first. */
function groupModels(models: ModelOption[]) {
  const groups = new Map<string | undefined, ModelOption[]>();
  for (const model of models) {
    const list = groups.get(model.group) ?? [];
    list.push(model);
    groups.set(model.group, list);
  }
  const ungrouped = groups.get(undefined);
  groups.delete(undefined);
  return { ungrouped: ungrouped ?? [], groups: [...groups] as Array<[string, ModelOption[]]> };
}

export function ModelSelector({
  models,
  label = "Model",
  placeholder = "Choose a model",
  capabilityLabels,
  side = "top",
  align = "start",
  motion,
  className,
  disabled,
  ...root
}: ModelSelectorProps) {
  const labels = { ...defaultCapabilityLabels, ...capabilityLabels };
  const items = React.useMemo(() => models.map((model) => ({ value: model.id, label: model.name })), [models]);
  const { ungrouped, groups } = React.useMemo(() => groupModels(models), [models]);

  const renderItem = (model: ModelOption) => <ModelSelectorItem key={model.id} model={model} labels={labels} />;

  return (
    <BaseSelect.Root items={items} disabled={disabled} {...root}>
      <BaseSelect.Label className="sr-only">{label}</BaseSelect.Label>
      <BaseSelect.Trigger
        data-slot="model-selector"
        data-motion={motion}
        className={cn(
          "state-layer focus-ring relative inline-flex h-(--ex-control-height) min-w-0 shrink cursor-pointer select-none items-center gap-1.5 rounded-pill border border-outline-variant/60 bg-surface-container-low ps-3 pe-2 [--ex-control-height:2.25rem]",
          "in-data-[slot=prompt-input-toolbar]:border-transparent in-data-[slot=prompt-input-toolbar]:bg-surface-container/60 in-data-[slot=prompt-input-toolbar]:hover:border-outline-variant/50",
          "text-label-large text-on-surface outline-none",
          "transition-[background-color,border-color,color] spring-effects-fast",
          "hover:border-outline-variant hover:bg-surface-container",
          "data-popup-open:border-transparent data-popup-open:bg-secondary-container data-popup-open:text-on-secondary-container",
          "data-disabled:cursor-default data-disabled:opacity-(--ex-disabled-content)",
          "[&_svg]:size-4.5 [&_svg]:shrink-0",
          className,
        )}
      >
        <BaseSelect.Value placeholder={placeholder} className="min-w-0 truncate">
          {(value: string | null) => {
            const model = models.find((m) => m.id === value);
            if (!model) return placeholder;
            return (
              <span className="flex min-w-0 items-center gap-2">
                {model.icon && <span className="flex">{model.icon}</span>}
                <span className="truncate">{model.name}</span>
              </span>
            );
          }}
        </BaseSelect.Value>
        <BaseSelect.Icon className="flex transition-transform spring-spatial-fast data-popup-open:rotate-180">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
            <path d="M7 10l5 5 5-5Z" />
          </svg>
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner alignItemWithTrigger={false} side={side} align={align} sideOffset={8} collisionPadding={8} className="z-50 outline-none">
          <BaseSelect.Popup
            data-slot="model-selector-menu"
            data-motion={motion}
            className={cn(
              "flex max-h-(--available-height) w-80 max-w-(--available-width) flex-col overflow-y-auto rounded-shape-large border border-outline-variant/70 bg-surface-container-lowest p-1.5 text-on-surface shadow-elevation-3 outline-none dark:bg-surface-container-high",
              "origin-(--transform-origin) transition-[transform,opacity] spring-spatial-fast",
              "data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0",
            )}
          >
            <BaseSelect.List className="flex flex-col gap-0.5">
              {ungrouped.map(renderItem)}
              {groups.map(([group, list], idx) => (
                <BaseSelect.Group key={group} className={cn("flex flex-col gap-0.5", (idx > 0 || ungrouped.length > 0) && "mt-1 border-t border-outline-variant/50 pt-1")}>
                  <BaseSelect.GroupLabel className="px-3 pt-1.5 pb-1 text-label-small uppercase tracking-[0.06em] text-on-surface-variant">{group}</BaseSelect.GroupLabel>
                  {list.map(renderItem)}
                </BaseSelect.Group>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}

function ModelSelectorItem({ model, labels }: { model: ModelOption; labels: Record<ModelCapability, string> }) {
  return (
    <BaseSelect.Item
      value={model.id}
      disabled={model.disabled}
      data-slot="model-selector-item"
      className={cn(
        "state-layer relative flex min-h-12 shrink-0 cursor-pointer select-none items-center gap-3 rounded-shape-small px-3 py-2 outline-none",
        "transition-[border-radius,background-color,color] spring-spatial-fast",
        "data-highlighted:before:opacity-(--ex-state-hover)",
        "data-selected:rounded-shape-medium data-selected:bg-tertiary-container data-selected:text-on-tertiary-container",
        "data-disabled:cursor-default data-disabled:opacity-(--ex-disabled-content)",
        "[&_svg]:size-5 [&_svg]:shrink-0",
      )}
    >
      {model.icon && <span className="flex">{model.icon}</span>}
      <span className="flex min-w-0 flex-1 flex-col">
        <BaseSelect.ItemText className="truncate text-label-large">{model.name}</BaseSelect.ItemText>
        {model.description && <span className="text-body-small opacity-80">{model.description}</span>}
      </span>
      {model.capabilities?.length ? (
        <span className="flex items-center gap-1 [&_svg]:size-3.5">
          {model.capabilities.map((capability) => (
            <span
              key={capability}
              className="flex size-6 items-center justify-center rounded-shape-extra-small bg-surface-container-high/80 text-on-surface-variant in-data-selected:bg-on-tertiary-container/12 in-data-selected:text-on-tertiary-container"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                <title>{labels[capability]}</title>
                <path d={capabilityIcons[capability]} />
              </svg>
            </span>
          ))}
          {/* The icons are hidden from assistive tech; name the capabilities once, in words. */}
          <span className="sr-only">{model.capabilities.map((capability) => labels[capability]).join(", ")}</span>
        </span>
      ) : null}
      <BaseSelect.ItemIndicator className="flex">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <path d="M9.55 17.65 4.2 12.3l1.43-1.4 3.92 3.92 8.82-8.82 1.43 1.4Z" />
        </svg>
      </BaseSelect.ItemIndicator>
    </BaseSelect.Item>
  );
}
