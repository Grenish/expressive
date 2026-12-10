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
 * Active steps use the tertiary accent role and Expressive's morphing loader,
 * matching Reasoning and ToolCall. Pass `completed` and `total` on <Plan> to
 * show a step counter and thin progress rail on the header.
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
        className={cn(
          "w-full overflow-hidden rounded-shape-large border border-outline-variant/70 bg-surface-container-low text-on-surface transition-[border-color,box-shadow] spring-effects-fast",
          streaming && "border-tertiary/55 shadow-elevation-1",
          className,
        )}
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
    <div className="relative">
      <CollapsibleTrigger
        data-slot="plan-trigger"
        className={cn(
          "state-layer flex min-h-12 w-full items-center gap-2.5 px-3.5 py-2.5 text-start [--ex-focus-ring-offset:-2px]",
          // The card clips overflow, so draw the focus ring inside the header.
          className,
        )}
        {...props}
      >
        <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center">
          {icon ??
            (streaming ? (
              <Loading
                variant="morph"
                size={18}
                role="presentation"
                aria-hidden="true"
                className="[&_[data-slot=shape]]:text-tertiary"
              />
            ) : allDone ? (
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4.5 text-primary">
                <path d="m10.6 16.6 7.05-7.05-1.4-1.4-5.65 5.65-2.85-2.85-1.4 1.4ZM12 22q-2.08 0-3.9-.79-1.82-.79-3.17-2.14-1.35-1.35-2.14-3.17Q2 14.08 2 12t.79-3.9q.79-1.82 2.14-3.17Q6.28 3.58 8.1 2.79 9.92 2 12 2t3.9.79q1.82.79 3.17 2.14 1.35 1.35 2.14 3.17Q22 9.92 22 12t-.79 3.9q-.79 1.82-2.14 3.17-1.35 1.35-2.14 3.17Q14.08 22 12 22Z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4.5 text-tertiary">
                <path d="M5 19q-.82 0-1.41-.59Q3 17.83 3 17V7q0-.82.59-1.41Q4.18 5 5 5h14q.83 0 1.41.59Q21 6.18 21 7v10q0 .83-.59 1.41Q19.83 19 19 19Zm0-2h14V7H5v10Zm2-2h6v-2H7v2Zm0-4h10V9H7v2Z" />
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
          <span
            data-slot="plan-progress"
            className={cn(
              "shrink-0 rounded-shape-full px-2.5 py-0.5 text-label-small font-medium tabular-nums transition-colors spring-effects-fast",
              streaming
                ? "bg-tertiary-container text-on-tertiary-container"
                : allDone
                  ? "bg-primary-container text-on-primary-container"
                  : "bg-surface-container-high text-on-surface-variant",
            )}
          >
            {completed} / {total}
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
        <div
          aria-hidden="true"
          className="h-1 w-full bg-surface-container-highest"
        >
          <div
            className={cn(
              "h-full rounded-e-shape-full transition-[width,background-color] spring-spatial-slow",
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
  const { completed, total } = React.useContext(PlanContext);
  const hasProgressRail = completed !== undefined && total !== undefined && total > 0;
  return (
    <CollapsiblePanel data-slot="plan-list" {...props}>
      <ol
        aria-label={ariaLabel}
        className={cn("flex flex-col gap-1 p-2.5", !hasProgressRail && "border-t border-outline-variant/60", className)}
      >
        {children}
      </ol>
    </CollapsiblePanel>
  );
}

function StepIcon({ status }: { status: PlanStepStatus }) {
  switch (status) {
    case "running":
      return (
        <Loading
          variant="morph"
          size={18}
          role="presentation"
          aria-hidden="true"
          className="[&_[data-slot=shape]]:text-tertiary"
        />
      );
    case "done":
      return (
        <span className="flex size-4.5 items-center justify-center rounded-shape-full bg-primary text-on-primary">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-3.5">
            <path d="M9.55 17.65 4.2 12.3l1.43-1.4 3.92 3.92 8.82-8.82 1.43 1.4Z" />
          </svg>
        </span>
      );
    case "error":
      return (
        <span className="flex size-4.5 items-center justify-center rounded-shape-full bg-error text-on-error">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-3.5">
            <path d="M11 15h2v2h-2Zm0-8h2v6h-2Z" />
          </svg>
        </span>
      );
    case "skipped":
      return (
        <span className="flex size-4.5 items-center justify-center rounded-shape-full bg-surface-container-highest text-on-surface-variant">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-3.5">
            <path d="M6 13v-2h12v2Z" />
          </svg>
        </span>
      );
    case "pending":
      return <span className="size-4.5 rounded-shape-full border-2 border-outline-variant" />;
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
      className={cn(
        "flex items-start gap-2.5 rounded-shape-medium px-2.5 py-2 transition-[background-color,box-shadow] spring-effects-fast",
        status === "running" &&
          "[background:color-mix(in_oklab,var(--ex-color-surface-container-low)_70%,var(--ex-color-tertiary-container))] ring-1 ring-tertiary/30",
        status === "error" &&
          "[background:color-mix(in_oklab,var(--ex-color-surface-container-low)_80%,var(--ex-color-error-container))] ring-1 ring-error/30",
        className,
      )}
      {...props}
    >
      <span aria-hidden="true" className="mt-0.5 flex size-5 shrink-0 items-center justify-center">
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
              status === "skipped" && "text-on-surface-variant line-through decoration-outline",
            )}
          >
            <ShimmerText tone="tertiary" active={status === "running"} motion={motion}>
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
      className={cn(
        "flex flex-wrap items-center justify-end gap-2 border-t border-outline-variant/60 bg-surface-container/60 px-3.5 py-2.5",
        className,
      )}
      {...props}
    />
  );
}
