"use client";

import { Collapsible as BaseCollapsible } from "@base-ui/react/collapsible";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";

/*
 * Collapsible: a single expandable disclosure built on Base UI. Unlike
 * Accordion (stacked M3 tiles with tall headers), Collapsible is intentionally
 * unstyled at the trigger so it composes into compact toolbars, inline details
 * and AI traces (Reasoning, ToolCall, Sources, Plan).
 *
 *   <Collapsible defaultOpen>
 *     <CollapsibleTrigger>Show details</CollapsibleTrigger>
 *     <CollapsiblePanel>…</CollapsiblePanel>
 *   </Collapsible>
 */

export interface CollapsibleProps extends Omit<BaseCollapsible.Root.Props, "className"> {
  motion?: MotionProp;
  className?: string;
}

export function Collapsible({ className, motion, ...props }: CollapsibleProps) {
  return (
    <BaseCollapsible.Root
      data-slot="collapsible"
      data-motion={motion}
      className={cn("flex flex-col", className)}
      {...props}
    />
  );
}

export interface CollapsibleTriggerProps extends Omit<BaseCollapsible.Trigger.Props, "className"> {
  className?: string;
}

export function CollapsibleTrigger({ className, ...props }: CollapsibleTriggerProps) {
  return (
    <BaseCollapsible.Trigger
      data-slot="collapsible-trigger"
      className={cn(
        "group focus-ring cursor-pointer select-none",
        "disabled:cursor-default data-disabled:cursor-default data-disabled:opacity-(--ex-disabled-content)",
        className,
      )}
      {...props}
    />
  );
}

export interface CollapsiblePanelProps extends Omit<BaseCollapsible.Panel.Props, "className"> {
  className?: string;
}

export function CollapsiblePanel({ className, ...props }: CollapsiblePanelProps) {
  return (
    <BaseCollapsible.Panel
      data-slot="collapsible-panel"
      className={cn(
        "h-(--collapsible-panel-height) overflow-hidden",
        "transition-[height,opacity] spring-spatial-default",
        "data-starting-style:h-0 data-starting-style:opacity-0 data-ending-style:h-0 data-ending-style:opacity-0",
        "[&[hidden]:not([hidden='until-found'])]:hidden",
        className,
      )}
      {...props}
    />
  );
}
