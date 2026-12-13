"use client";

import * as React from "react";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger, type CollapsibleProps } from "@/registry/components/collapsible";
import { Loading } from "@/registry/components/loading";
import { ShimmerText } from "@/registry/components/skeleton";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";

/*
 * Plan: collapsible multi-step checklist for an agent's execution plan.
 *
 * Quiet like ToolCall: one neutral surface whatever the state. The running
 * step shows Expressive's morphing loader and a tertiary shimmer, a failed step
 * turns its glyph and title to the error role, and nothing else is tinted.
 * Pass `completed` and `total` on <Plan> to show a step counter and a hairline
 * progress rail under the header.
 */

export type PlanStepStatus = "pending" | "running" | "done" | "error" | "skipped";

const stepStatusLabels: Record<PlanStepStatus, string> = {
  pending: "Pending",
  running: "In progress",
  done: "Completed",
  error: "Failed",
  skipped: "Skipped",
};

interface PlanContextValue {
  streaming: boolean;
  completed?: number;
  total?: number;
  motion?: MotionProp;
}

const PlanContext = React.createContext<PlanContextValue>({ streaming: false });

export interface PlanProps extends CollapsibleProps {
  /** Whether the agent is actively executing or updating the plan. */
  streaming?: boolean;
  /** Number of completed steps (shown in the header and progress rail when paired with `total`). */
  completed?: number;
  /** Total number of steps. */
  total?: number;
}

export function Plan({
  streaming = false,
  completed,
  total,
  defaultOpen = true,
  motion,
  className,
  children,
  ...props
}: PlanProps) {
  const value = React.useMemo(() => ({ streaming, completed, total, motion }), [streaming, completed, total, motion]);

  return (
    <PlanContext value={value}>
      <Collapsible
        data-slot="plan"
        data-streaming={streaming ? "" : undefined}
        defaultOpen={defaultOpen}
        motion={motion}
        className={cn("w-full overflow-hidden rounded-shape-large border border-outline-variant/60 bg-surface-container-low text-on-surface", className)}
        {...props}
      >
        {children}
      </Collapsible>
    </PlanContext>
  );
}

export interface PlanTriggerProps extends Omit<React.ComponentProps<typeof CollapsibleTrigger>, "children" | "title"> {
  /** Plan title, e.g. `"Migration plan"`. */
  title?: React.ReactNode;
  /** Replaces the leading status icon. */
  icon?: React.ReactNode;
  children?: React.ReactNode;
}

export function PlanTrigger({ title = "Plan", icon, className, children, ...props }: PlanTriggerProps) {
  const { streaming, completed, total, motion } = React.useContext(PlanContext);
  const hasCounts = completed !== undefined && total !== undefined && total > 0;
  const percent = hasCounts ? Math.min(100, Math.max(0, Math.round((completed / total) * 100))) : null;
  const allDone = hasCounts && completed >= total && !streaming;

  return (
    <div>
      <CollapsibleTrigger
        data-slot="plan-trigger"
        className={cn(
          // The card clips overflow, so draw the focus ring inside the header.
          "state-layer flex min-h-11 w-full items-center gap-2.5 px-3 py-2 text-start [--ex-focus-ring-offset:-2px]",
          className,
        )}
        {...props}
      >
        <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center">
          {icon ??
            (streaming ? (
              <Loading
                variant="morph"
                size={16}
                role="presentation"
                aria-hidden="true"
                className="[&_[data-slot=shape]]:text-tertiary"
              />
            ) : allDone ? (
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4 text-primary">
                <path d="M9.55 17.65 4.2 12.3l1.43-1.4 3.92 3.92 8.82-8.82 1.43 1.4Z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4 text-on-surface-variant">
                <path d="M3 18v-2h2v2Zm0-5v-2h2v2Zm0-5V6h2v2Zm4 10v-2h14v2Zm0-5v-2h14v2Zm0-5V6h14v2Z" />
              </svg>
            ))}
        </span>
        <span className="min-w-0 flex-1 truncate text-title-small text-on-surface">
          {children ?? (
            <ShimmerText tone="tertiary" active={streaming} motion={motion}>
              {title}
            </ShimmerText>
          )}
        </span>
        {hasCounts && (
          <span data-slot="plan-progress" className="shrink-0 text-label-medium tabular-nums text-on-surface-variant">
            <span aria-hidden="true">
              {completed} / {total}
            </span>
            <span className="sr-only">
              , {completed} of {total} done
            </span>
          </span>
        )}
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill="currentColor"
          className="size-4 shrink-0 text-on-surface-variant transition-transform spring-spatial-fast group-data-panel-open:rotate-180"
        >
          <path d="m12 15.4-6-6L7.4 8l4.6 4.6L16.6 8 18 9.4Z" />
        </svg>
      </CollapsibleTrigger>
      {percent !== null && (
        <div aria-hidden="true" className="mx-3 h-0.5 overflow-hidden rounded-shape-full bg-outline-variant/50">
          <div
            className={cn(
              "h-full rounded-shape-full transition-[width,background-color] spring-spatial-slow",
              streaming ? "bg-tertiary" : "bg-primary",
            )}
            style={{ width: `${percent}%` }}
          />
        </div>
      )}
    </div>
  );
}

export interface PlanListProps extends React.ComponentProps<typeof CollapsiblePanel> {
  /** Accessible name for the ordered list of steps. */
  "aria-label"?: string;
}

export function PlanList({ className, children, "aria-label": ariaLabel = "Plan steps", ...props }: PlanListProps) {
  return (
    <CollapsiblePanel data-slot="plan-list" {...props}>
      {/* 6px list + 6px row padding puts each step glyph under the header glyph. */}
      <ol aria-label={ariaLabel} className={cn("flex flex-col px-1.5 pt-1.5 pb-2", className)}>
        {children}
      </ol>
    </CollapsiblePanel>
  );
}

// Outline circle shared by the failed glyph.
const ring =
  "M12 22q-2.08 0-3.9-.79-1.82-.79-3.17-2.14-1.35-1.35-2.14-3.17Q2 14.08 2 12t.79-3.9q.79-1.82 2.14-3.17Q6.28 3.58 8.1 2.79 9.92 2 12 2t3.9.79q1.82.79 3.17 2.14 1.35 1.35 2.14 3.17Q22 9.92 22 12t-.79 3.9q-.79 1.82-2.14 3.17-1.35 1.35-3.17 2.14Q14.08 22 12 22Zm0-2q3.35 0 5.68-2.32Q20 15.35 20 12t-2.32-5.67Q15.35 4 12 4 8.65 4 6.33 6.33 4 8.65 4 12t2.33 5.68Q8.65 20 12 20Z";

function StepIcon({ status }: { status: PlanStepStatus }) {
  switch (status) {
    case "running":
      return (
        <Loading
          variant="morph"
          size={16}
          role="presentation"
          aria-hidden="true"
          className="[&_[data-slot=shape]]:text-tertiary"
        />
      );
    case "done":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4 text-primary">
          <path d="M9.55 17.65 4.2 12.3l1.43-1.4 3.92 3.92 8.82-8.82 1.43 1.4Z" />
        </svg>
      );
    case "error":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4 text-error">
          <path d={`${ring}M12 17q.43 0 .71-.29Q13 16.43 13 16t-.29-.71Q12.43 15 12 15t-.71.29Q11 15.57 11 16t.29.71Q11.57 17 12 17Zm-1-4h2V7h-2Z`} />
        </svg>
      );
    case "skipped":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4 text-on-surface-variant">
          <path d="M7 13v-2h10v2Z" />
        </svg>
      );
    case "pending":
      return <span className="size-3.5 rounded-shape-full border-[1.5px] border-outline" />;
  }
}

export interface PlanStepProps extends Omit<React.ComponentProps<"li">, "title"> {
  status?: PlanStepStatus;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Optional trailing metadata, e.g. elapsed time or file count. */
  meta?: React.ReactNode;
}

export function PlanStep({
  status = "pending",
  title,
  description,
  meta,
  className,
  children,
  ...props
}: PlanStepProps) {
  const { motion } = React.useContext(PlanContext);

  return (
    <li
      data-slot="plan-step"
      data-status={status}
      aria-current={status === "running" ? "step" : undefined}
      className={cn("flex items-start gap-2.5 px-1.5 py-1.5", className)}
      {...props}
    >
      <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center">
        <StepIcon status={status} />
      </span>
      <span className="sr-only">{stepStatusLabels[status]}: </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-baseline justify-between gap-2">
          <span
            className={cn(
              "text-body-medium",
              status === "pending" && "text-on-surface-variant",
              status === "running" && "text-on-surface",
              status === "done" && "text-on-surface",
              status === "error" && "text-error",
              status === "skipped" && "text-on-surface-variant",
            )}
          >
            {/* ShimmerText is inline-block, so a strike-through has to be set on it, not inherited. */}
            <ShimmerText
              tone="tertiary"
              active={status === "running"}
              motion={motion}
              className={cn(status === "skipped" && "line-through decoration-outline")}
            >
              {title}
            </ShimmerText>
          </span>
          {meta && <span className="shrink-0 text-label-small tabular-nums text-on-surface-variant">{meta}</span>}
        </div>
        {description && <p className="text-body-small text-on-surface-variant">{description}</p>}
        {children}
      </div>
    </li>
  );
}

export interface PlanActionsProps extends React.ComponentProps<"div"> {}

export function PlanActions({ className, ...props }: PlanActionsProps) {
  return (
    <div
      data-slot="plan-actions"
      className={cn("flex flex-wrap items-center justify-end gap-1 border-t border-outline-variant/60 px-3 py-2", className)}
      {...props}
    />
  );
}
