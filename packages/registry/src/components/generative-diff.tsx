"use client";

import { Button } from "@/registry/components/button";
import { cn } from "@/registry/lib/utils";

export type DiffDecision = "accepted" | "rejected" | "pending";
export interface SuggestedEdit {
  id: string;
  before: string;
  after: string;
  label?: string;
}

export interface GenerativeDiffProps {
  edits: readonly SuggestedEdit[];
  decisions: Partial<Record<string, DiffDecision>>;
  onDecision: (id: string, decision: DiffDecision) => void;
  format?: "code" | "prose";
  className?: string;
}

export function GenerativeDiff({ edits, decisions, onDecision, format = "prose", className }: GenerativeDiffProps) {
  const reviewed = edits.filter(({ id }) => decisions[id] === "accepted" || decisions[id] === "rejected").length;
  return (
    <div data-slot="generative-diff" className={cn("rounded-shape-large bg-surface-container-low p-2 text-on-surface", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <span className="text-title-medium">Suggested edits</span>
        <span role="status" className="text-label-medium text-on-surface-variant">{reviewed} of {edits.length} reviewed</span>
      </div>
      <ol className="space-y-2">
        {edits.map(({ id, label, before, after }, i) => {
          const decision = decisions[id] ?? "pending";
          const title = label ?? `Edit ${i + 1}`;
          return (
            <li key={id} className="rounded-shape-medium bg-surface-container-lowest p-2">
              <div className="flex flex-wrap items-center justify-between gap-1 px-1 pb-2">
                <strong className="text-label-large wrap-anywhere">{title}</strong>
                <div role="group" aria-label={title} className="flex items-center gap-1">
                  {decision === "pending" ? (
                    <>
                      <Button variant="text" size="xs" onClick={() => onDecision(id, "rejected")}>Reject</Button>
                      <Button variant="tonal" size="xs" onClick={() => onDecision(id, "accepted")}>Accept</Button>
                    </>
                  ) : (
                    <>
                      <span className="text-label-medium capitalize">{decision}</span>
                      <Button variant="text" size="xs" onClick={() => onDecision(id, "pending")}>Undo</Button>
                    </>
                  )}
                </div>
              </div>
              <div className={cn("space-y-1 text-body-medium whitespace-pre-wrap wrap-anywhere", format === "code" && "font-mono text-sm")}>
                {([before, after]).map((line, index) => {
                  const proposed = index === 1;
                  const hidden = proposed ? decision === "rejected" : decision === "accepted";
                  return (
                    <div key={index} aria-hidden={hidden} className={cn("grid transition-[grid-template-rows,opacity] duration-200 motion-reduce:transition-none",
                      hidden ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100")}>
                      <div className="overflow-hidden">
                        <div className={cn("flex gap-3 rounded-shape-small p-3", proposed ? "bg-tertiary-container text-on-tertiary-container" : "bg-error-container/60 text-on-error-container")}>
                          <span aria-hidden className="font-bold">{proposed ? "+" : "−"}</span>
                          <span><span className="sr-only">{proposed ? "Proposed " : "Original "}</span>{line || (proposed ? "Delete" : "Insert")}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
