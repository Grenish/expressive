"use client";

import type * as React from "react";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger, type CollapsibleProps } from "@/registry/components/collapsible";
import { Shape } from "@/registry/components/shape";
import { ShimmerText } from "@/registry/components/skeleton";
import { InlineCitation, type InlineCitationProps } from "@/registry/components/sources";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";

/** A user-facing activity log for one reply. Update a step by ID as its results arrive. */
export interface ChainOfThoughtStep {
  id: string;
  label: string;
  kind?: "search" | "read" | "tool" | "summary";
  status?: "running" | "done" | "error";
  /** A short visible result. Put longer output in detail. */
  summary?: React.ReactNode;
  detail?: React.ReactNode;
  sources?: readonly Pick<InlineCitationProps, "href" | "title" | "domain" | "excerpt" | "icon">[];
  durationMs?: number;
}

export interface ChainOfThoughtProps extends Pick<CollapsibleProps, "open" | "defaultOpen" | "onOpenChange" | "motion" | "className"> {
  steps: readonly ChainOfThoughtStep[];
  title?: string;
  /** Wall-clock time for the whole run. Individual steps may overlap. */
  durationMs?: number;
}

const paths = {
  search: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Zm-2 4.5 5 5",
  read: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1Zm0 0v14",
  tool: "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
  summary: "M5 6h14M5 12h14M5 18h8",
  error: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 8v5m0 3v.1",
  chevron: "m6 9 6 6 6-6",
  link: "M6 18 18 6M7 6h11v11",
};

function Mark({ name, className }: { name: keyof typeof paths; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" className={cn("size-4 shrink-0", className)}>
      <path d={paths[name]} />
    </svg>
  );
}

function duration(ms: number) {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const seconds = Math.round(ms / 100) / 10;
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${Math.floor(seconds) % 60}s`;
}

function Step({ step, motion }: { step: ChainOfThoughtStep; motion?: MotionProp }) {
  const { label, status = "done", kind = "summary", summary, detail, sources, durationMs } = step;
  const running = status === "running";
  const failed = status === "error";
  const heading = (
    <>
      <ShimmerText active={running} motion={motion} className="min-w-0 text-title-small wrap-anywhere">
        {label}
      </ShimmerText>
      {running && <span className="sr-only">In progress</span>}
      {failed && <span className="text-label-medium text-error">Failed</span>}
      {detail != null && <Mark name="chevron" className="text-on-surface-variant transition-transform spring-spatial-fast group-data-panel-open:rotate-180" />}
      {durationMs != null && <span className="ms-auto shrink-0 text-label-medium tabular-nums text-on-surface-variant">{duration(durationMs)}</span>}
    </>
  );
  const row = "flex min-h-9 w-full items-center gap-2 pe-2 text-start";

  return (
    <li data-slot="chain-of-thought-step" data-state={status} data-kind={kind}
      className="relative flex gap-3 pb-3 last:pb-0 before:absolute before:inset-s-3.5 before:top-9 before:bottom-0 before:w-px before:bg-outline-variant last:before:hidden">
      <span aria-hidden="true" className={cn("mt-1 grid size-7 shrink-0 place-items-center rounded-shape-full",
        failed ? "bg-error-container text-on-error-container" : running ? "bg-tertiary-container text-on-tertiary-container" : "bg-surface-container-high text-on-surface-variant")}>
        {running ? <Shape name="soft-burst" motion={motion} className={cn("size-4", motion !== "none" && "motion-safe:animate-spin")} /> : <Mark name={failed ? "error" : kind} />}
      </span>
      <div className="min-w-0 flex-1">
        {detail != null ? (
          <Collapsible motion={motion}>
            <CollapsibleTrigger data-slot="chain-of-thought-step-trigger"
              className={cn(row, "state-layer rounded-shape-small [--ex-focus-ring-offset:-2px]")}>
              {heading}
            </CollapsibleTrigger>
            <CollapsiblePanel data-slot="chain-of-thought-detail">
              <div className="my-1 rounded-shape-medium bg-surface-container px-3 py-2.5 text-body-small wrap-anywhere text-on-surface-variant">{detail}</div>
            </CollapsiblePanel>
          </Collapsible>
        ) : <div className={row}>{heading}</div>}
        {summary != null && <div data-slot="chain-of-thought-summary" className="text-body-medium wrap-anywhere text-on-surface-variant">{summary}</div>}
        {!!sources?.length && (
          <div data-slot="chain-of-thought-sources" className="flex flex-wrap gap-2 py-1.5">
            {sources.map((source) => (
              <InlineCitation key={source.href} {...source} motion={motion}
                className="mx-0 h-7 max-w-full translate-y-0 gap-1.5 px-2.5 text-label-medium"
                label={<><span className="truncate">{source.title}</span><Mark name="link" className="size-3.5" /></>} />
            ))}
          </div>
        )}
      </div>
    </li>
  );
}

export function ChainOfThought({ steps, title = "Activity", durationMs, defaultOpen = true, motion, className, ...props }: ChainOfThoughtProps) {
  if (!steps.length) return null;
  const active = steps.find((step) => step.status === "running");
  const failed = steps.filter((step) => step.status === "error").length;
  const count = `${steps.length} ${steps.length === 1 ? "step" : "steps"}`;
  const status = active ? "running" : failed ? "error" : "done";

  return (
    <Collapsible data-slot="chain-of-thought" data-state={status} defaultOpen={defaultOpen} motion={motion}
      className={cn("w-full min-w-0 text-on-surface", className)} {...props}>
      <CollapsibleTrigger data-slot="chain-of-thought-trigger"
        className="state-layer flex min-h-11 w-full items-center gap-2 rounded-shape-medium px-2 text-start [--ex-focus-ring-offset:-2px]">
        <Shape name={active ? "sunny" : "flower"} motion={motion} className="size-5 shrink-0 text-tertiary" />
        <span className="min-w-0 flex-1 text-title-medium wrap-anywhere">{title}</span>
        <span className="text-end text-label-medium tabular-nums text-on-surface-variant">
          {active ? "Working…" : count}
          {failed > 0 && <span className="text-error"> · {failed} failed</span>}
          {durationMs != null && <> · {duration(durationMs)}</>}
        </span>
        <Mark name="chevron" className="text-on-surface-variant transition-transform spring-spatial-fast group-data-panel-open:rotate-180" />
      </CollapsibleTrigger>
      <CollapsiblePanel data-slot="chain-of-thought-content" keepMounted>
        <ol aria-label={title} aria-busy={active ? true : undefined} className="px-1 pt-2 pb-1">
          {steps.map((step) => <Step key={step.id} step={step} motion={motion} />)}
        </ol>
      </CollapsiblePanel>
      <span role="status" className="sr-only">
        {active ? active.label : failed ? `${failed} failed` : `${count} complete`}
      </span>
    </Collapsible>
  );
}
