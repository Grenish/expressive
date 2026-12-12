"use client";

import * as React from "react";
import { Shape, type ShapeProps } from "@/registry/components/shape";
import { cn } from "@/registry/lib/utils";

export interface SwarmAgent {
  id: string;
  name: string;
  task: string;
  status: "queued" | "running" | "done" | "failed" | "cancelled";
  shape?: ShapeProps["name"];
  detail?: React.ReactNode;
  /** Optional duration, token count or cost supplied by the runner. */
  meta?: React.ReactNode;
}

export interface AgentSwarmProps {
  coordinator: string;
  agents: readonly SwarmAgent[];
  defaultExpanded?: string;
  onInspect?: (agent: SwarmAgent) => void;
  onRetry?: (agent: SwarmAgent) => void;
  onCancel?: (agent: SwarmAgent) => void;
  motion?: ShapeProps["motion"];
  className?: string;
}

const shapes = ["flower", "clover-4", "gem", "soft-burst"] as const;
const colors = { done: "bg-primary", running: "bg-tertiary", failed: "bg-error", queued: "bg-outline-variant", cancelled: "bg-outline" };

export function AgentSwarm({ coordinator, agents, defaultExpanded, onInspect, onRetry, onCancel, motion, className }: AgentSwarmProps) {
  const [selected, setSelected] = React.useState(defaultExpanded);
  const id = React.useId();
  const done = agents.filter((a) => a.status === "done").length;
  const failed = agents.filter((a) => a.status === "failed").length;
  return (
    <div data-slot="agent-swarm" data-motion={motion} className={cn("@container rounded-shape-extra-large border border-outline-variant/60 bg-surface-container-lowest p-2 text-on-surface", className)}>
      <div className="p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="text-title-medium wrap-anywhere">{coordinator}</strong>
          <span role="status" className="text-label-medium tabular-nums text-on-surface-variant">
            {done} of {agents.length} done {failed > 0 && <span className="text-error"> · {failed} failed</span>}
          </span>
        </div>
        <div aria-hidden className="mt-3 flex gap-1">
          {agents.map((a) => <span key={a.id} className={cn("h-1.5 flex-1 rounded-full transition-colors motion-reduce:transition-none", colors[a.status])} />)}
        </div>
      </div>
      <ul className="space-y-1">
        {agents.map((agent, i) => {
          const expanded = selected === agent.id;
          const { status } = agent;
          const retry = status === "failed" || status === "cancelled";
          const action = retry ? onRetry : status === "running" ? onCancel : undefined;
          const panel = id + i;
          return (
            <li key={agent.id} className={cn("rounded-shape-large", expanded && "bg-surface-container-low")}>
              <button type="button" aria-expanded={expanded} aria-controls={panel}
                onClick={() => { setSelected(expanded ? undefined : agent.id); if (!expanded) onInspect?.(agent); }}
                className="focus-ring flex w-full cursor-pointer items-center gap-3 rounded-shape-large p-3 text-start hover:bg-surface-container-high">
                <Shape motion={motion} name={agent.shape ?? shapes[i % shapes.length]!}
                  className={cn("size-7 shrink-0 text-primary @sm:size-9", i % 2 && "text-tertiary", status === "queued" && "text-outline",
                    status === "running" && motion !== "none" && "motion-safe:animate-[spin_6s_linear_infinite]")} />
                <span className="min-w-0 flex-1 wrap-anywhere">
                  <span className="block text-title-small">{agent.name}</span>
                  <span className="block text-body-small text-on-surface-variant">{agent.task}</span>
                </span>
                <span className="hidden text-label-medium tabular-nums text-on-surface-variant @sm:block">{agent.meta}</span>
                <span className={cn("inline-flex items-center gap-1 text-label-medium capitalize", status === "failed" ? "text-error" : "text-on-surface-variant")}>
                  <span className={cn("size-2 rounded-full", colors[status])} />{status}
                </span>
                <svg aria-hidden viewBox="0 0 24 24" className={cn("size-4 shrink-0", expanded && "rotate-180")}>
                  <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2" fill="none" />
                </svg>
              </button>
              <div id={panel} hidden={!expanded}>
                {expanded && <div className="flex flex-wrap items-center gap-3 px-4 pt-1 pb-4 text-body-medium wrap-anywhere">
                  <div className="min-w-0 flex-[1_1_12rem]">
                    <div className="text-label-small @sm:hidden">{agent.meta}</div>
                    {agent.detail ?? agent.task}
                  </div>
                  {action && <button type="button" aria-label={`${retry ? "Retry" : "Cancel"} ${agent.name}`}
                    onClick={(event) => {
                      event.currentTarget.closest("li")?.querySelector("button")?.focus();
                      action(agent);
                    }}
                    className="focus-ring min-h-9 cursor-pointer rounded-shape-full bg-primary px-4 text-label-large text-on-primary">
                    {retry ? "Retry" : "Cancel"}
                  </button>}
                </div>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
