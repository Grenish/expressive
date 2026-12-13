"use client";

import * as React from "react";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger, type CollapsibleProps } from "@/registry/components/collapsible";
import { InlineCitation, type InlineCitationProps } from "@/registry/components/sources";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/** One public activity event. Keep its ID stable as results arrive. */
export interface ChainOfThoughtStep {
  id: string;
  label: string;
  kind?: "search" | "read" | "tool" | "summary";
  status?: "queued" | "running" | "done" | "error";
  /** A short visible result. Put longer output in detail. */
  summary?: React.ReactNode;
  detail?: React.ReactNode;
  sources?: readonly Pick<InlineCitationProps, "href" | "title" | "domain" | "excerpt" | "icon">[];
  durationMs?: number;
}

export type ChainOfThoughtVariant = "timeline" | "compact" | "cards" | "focus";

export interface ChainOfThoughtProps extends Pick<CollapsibleProps, "open" | "defaultOpen" | "onOpenChange" | "motion" | "className"> {
  steps: readonly ChainOfThoughtStep[];
  /** Focus shows active and failed steps, falling back to the next or latest step. */
  variant?: ChainOfThoughtVariant;
  title?: string;
  /** Wall-clock time for the whole run. Individual steps may overlap. */
  durationMs?: number;
  /** Update the failed step to running while retrying it. */
  onRetry?: (step: ChainOfThoughtStep) => void;
}

const visibleSources = 3;

const paths = {
  search: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Zm-2 4.5 5 5",
  read: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1Zm0 0v14",
  tool: "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
  summary: "M5 6h14M5 12h14M5 18h8",
  error: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 8v5m0 3v.1",
  queued: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2",
  running: "M12 3a9 9 0 1 1-9 9",
  done: "m4 12 5 5L20 6",
  chevron: "m6 9 6 6 6-6",
  link: "M6 18 18 6M7 6h11v11",
  retry: "M3 10a9 9 0 1 1 2 8M3 4v6h6",
};

function Mark({ name, className, motion }: { name: keyof typeof paths; className?: string; motion?: MotionProp }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" className={cn("size-4 shrink-0",
        name === "running" && motion !== "none" && "motion-safe:animate-spin", className)}>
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

function StepSources({ sources, motion }: { sources: NonNullable<ChainOfThoughtStep["sources"]>; motion?: MotionProp }) {
  const [expanded, setExpanded] = React.useState(false);
  const group = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    // Newly revealed references precede the toggle in tab order.
    if (expanded) group.current?.querySelectorAll("a")[visibleSources]?.focus({ preventScroll: true });
  }, [expanded]);
  const links = [...new Map(sources.map((source) => [source.href, source])).values()];
  const extra = links.length - visibleSources;
  return (
    <div ref={group} data-slot="chain-of-thought-sources" className="flex flex-wrap items-center gap-1.5 px-1.5 pb-1">
      {(expanded ? links : links.slice(0, visibleSources)).map((source) => (
        <InlineCitation key={source.href} {...source} motion={motion}
          className="mx-0 h-7 max-w-full translate-y-0 gap-1 rounded-shape-small bg-on-surface/5 px-2 text-label-medium text-on-surface-variant ring-0 hover:bg-surface-container-highest hover:text-on-surface data-popup-open:bg-surface-container-highest data-popup-open:text-on-surface"
          label={<><span className="truncate">{source.title}</span><Mark name="link" className="size-3.5" /></>} />
      ))}
      {extra > 0 && (
        <button type="button" aria-expanded={expanded} aria-label={expanded ? "Show fewer sources" : `Show ${extra} more sources`}
          className="focus-ring min-h-7 cursor-pointer rounded-shape-small px-1.5 text-label-medium text-primary hover:bg-surface-container"
          onClick={() => setExpanded(!expanded)}>
          {expanded ? "Show less" : `+${extra} more`}
        </button>
      )}
    </div>
  );
}

const chevron = "text-on-surface-variant transition-transform spring-spatial-fast group-data-panel-open:rotate-180";

function Step({ step, variant, folded, motion, onRetry }: Pick<ChainOfThoughtProps, "motion" | "onRetry"> & {
  step: ChainOfThoughtStep;
  variant: ChainOfThoughtVariant;
  folded: boolean;
}) {
  const { label, status = "done", kind = "summary", summary, detail, sources, durationMs } = step;
  const failed = status === "error";
  const compact = variant === "compact";
  const heading = (
    <>
      <span className="min-w-0 wrap-anywhere">{label}</span>
      {status === "running" && <span className="sr-only">In progress</span>}
      {status === "queued" && <span className="sr-only">Queued</span>}
      {failed && <span className="text-label-medium text-error">Failed</span>}
      {detail != null && <Mark name="chevron" className={cn(chevron, "size-3.5")} />}
      {durationMs != null && <span className="ms-auto shrink-0 text-body-small tabular-nums text-on-surface-variant">{duration(durationMs)}</span>}
    </>
  );
  const row = cn("flex w-full items-center gap-1.5 rounded-shape-small px-1.5 text-start",
    compact ? "min-h-7 text-body-small" : "min-h-9 text-body-medium");
  return (
    <li tabIndex={onRetry ? -1 : undefined} data-slot="chain-of-thought-step" data-state={status} data-kind={kind}
      className={cn("relative", folded ? "hidden focus-within:flex" : "flex",
        variant === "timeline" && "gap-1.5 pb-1 last:pb-0 before:absolute before:inset-s-2.5 before:top-8 before:-bottom-1 before:w-px before:bg-outline-variant/70 last:before:hidden",
        variant === "cards" && "gap-2 rounded-shape-medium border border-outline-variant/70 py-2 ps-3 pe-2",
        variant === "focus" && "gap-1.5",
        status === "queued" && "text-on-surface-variant")}>
      <span className={cn("grid shrink-0 place-items-center text-on-surface-variant",
        compact ? "mt-1 size-5" : variant === "cards" ? "mt-0.5 size-8 rounded-shape-small bg-surface-container" : "mt-2 size-5",
        failed && "text-error", status === "running" && "text-primary")}>
        <Mark name={status === "done" && !compact ? kind : status} className={compact ? "size-3.5" : undefined} motion={motion} />
      </span>
      <div className="min-w-0 flex-1">
        {detail != null ? (
          <Collapsible motion={motion}>
            <CollapsibleTrigger data-slot="chain-of-thought-step-trigger"
              className={cn(row, "state-layer [--ex-focus-ring-offset:-2px]")}>
              {heading}
            </CollapsibleTrigger>
            <CollapsiblePanel data-slot="chain-of-thought-detail">
              <div className={cn("mx-1.5 mb-2 max-h-60 overflow-auto overscroll-contain rounded-shape-small px-3 py-2 text-body-small wrap-anywhere text-on-surface-variant",
                variant === "focus" ? "bg-surface-container-lowest" : "bg-surface-container-low")}>{detail}</div>
            </CollapsiblePanel>
          </Collapsible>
        ) : <div className={row}>{heading}</div>}
        {summary != null && <div data-slot="chain-of-thought-summary" className="px-1.5 pb-1.5 text-body-small wrap-anywhere text-on-surface-variant">{summary}</div>}
        {!!sources?.length && <StepSources sources={sources} motion={motion} />}
        {failed && onRetry && (
          <button type="button" className="focus-ring inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-shape-small px-1.5 text-label-large text-primary hover:bg-surface-container"
            aria-label={`Retry ${label}`} onClick={(event) => {
              // Keep focus in the timeline when the host removes the retry action.
              event.currentTarget.closest("li")?.focus({ preventScroll: true });
              onRetry(step);
            }}>
            <Mark name="retry" /> Retry
          </button>
        )}
      </div>
    </li>
  );
}

export function ChainOfThought({ steps, title = "Activity", variant = "timeline", durationMs, defaultOpen = true, motion, onRetry, className, ...props }: ChainOfThoughtProps) {
  const statusId = React.useId();
  const listId = React.useId();
  const [showAll, setShowAll] = React.useState(false);
  if (!steps.length) return null;
  const active = steps.filter((step) => step.status === "running");
  const failed = steps.filter((step) => step.status === "error").length;
  const queued = steps.filter((step) => step.status === "queued").length;
  const done = steps.length - active.length - failed - queued;
  const count = `${steps.length} ${steps.length === 1 ? "step" : "steps"}`;
  const status = active.length ? "running" : failed ? "error" : queued ? "queued" : "done";
  const current = active[0]?.label;
  const progress = active.length || queued ? `${done} of ${steps.length} done` : count;
  const announcement = current
    ? current + (active.length > 1 ? ` and ${active.length - 1} more running` : "")
    : queued ? `${queued} queued` : failed ? "" : `${count} complete`;
  const focus = variant === "focus";
  const focusedSteps = new Set(focus ? steps.filter((step) => step.status === "running" || step.status === "error") : []);
  if (focus && !focusedSteps.size) {
    focusedSteps.add(steps.find((step) => step.status === "queued") ?? steps[steps.length - 1]!);
  }

  return (
    <Collapsible data-slot="chain-of-thought" data-variant={variant} data-state={status} defaultOpen={defaultOpen} motion={motion}
      className={cn("w-full min-w-0 text-on-surface", className)} {...props}>
      <CollapsibleTrigger data-slot="chain-of-thought-trigger" aria-describedby={current ? statusId : undefined}
        className="state-layer flex min-h-10 w-full items-center gap-2 rounded-shape-small px-1.5 py-1 text-start [--ex-focus-ring-offset:-2px]">
        <Mark name={status} motion={motion} className={status === "error" ? "text-error" : "text-primary"} />
        <span className="min-w-0 flex-1 text-title-small wrap-anywhere">
          {title}
          {current && <span aria-hidden="true" className="block truncate text-body-small font-normal text-on-surface-variant group-data-panel-open:hidden">{current}</span>}
        </span>
        <span className="text-end text-body-small tabular-nums text-on-surface-variant">
          {progress}
          {failed > 0 && <span className="text-error"> · {failed} failed</span>}
          {durationMs != null && <> · {duration(durationMs)}</>}
        </span>
        <Mark name="chevron" className={chevron} />
      </CollapsibleTrigger>
      <CollapsiblePanel data-slot="chain-of-thought-content" keepMounted>
        {focus && focusedSteps.size < steps.length && (
          <button type="button" aria-controls={listId} aria-expanded={showAll} onClick={() => setShowAll(!showAll)}
            className="focus-ring flex min-h-8 cursor-pointer items-center gap-2 rounded-shape-small px-1.5 text-label-medium text-primary hover:bg-surface-container">
            <Mark name="chevron" className={showAll ? "rotate-180" : undefined} />
            {showAll ? "Show fewer steps" : `Show all ${count}`}
          </button>
        )}
        <ol id={listId} aria-label={title} aria-busy={active.length ? true : undefined}
          className={cn("pb-1", variant === "cards" ? "space-y-2 pt-1" : "px-1",
            focus && "rounded-shape-medium bg-surface-container-low px-3 pt-1")}>
          {steps.map((step) => (
            <Step key={step.id} step={step} variant={variant} motion={motion} onRetry={onRetry}
              folded={focus && !showAll && !focusedSteps.has(step)} />
          ))}
        </ol>
      </CollapsiblePanel>
      <span id={statusId} role="status" className="sr-only">
        {[announcement, failed ? `${failed} failed` : ""].filter(Boolean).join(", ")}
      </span>
    </Collapsible>
  );
}
