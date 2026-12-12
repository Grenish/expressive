"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { cn } from "@/registry/lib/utils";

export interface BranchMessage {
  id: string;
  speaker: string;
  content: React.ReactNode;
  replies?: readonly BranchMessage[];
}

export interface ConversationBranchProps {
  root: BranchMessage;
  selected: string;
  onSelect: (message: BranchMessage) => void;
  onFork?: (message: BranchMessage) => void;
  className?: string;
}

/** A nested list keeps the same reading and tab order as the visible tree. */
export function ConversationBranch({ root, selected, onSelect, onFork, className }: ConversationBranchProps) {
  function node(message: BranchMessage, depth: number): React.ReactNode {
    const active = message.id === selected;
    return (
      <li key={message.id} className="relative min-w-0">
        {depth > 0 && <span aria-hidden className="absolute top-0 -left-4 h-6 w-4 rounded-bl-xl border-b-2 border-l-2 border-outline-variant" />}
        <div className={cn("flex flex-wrap items-center gap-1 rounded-shape-large bg-surface-container-low p-1 pe-2", active && "bg-primary-container text-on-primary-container")}>
          <button type="button" aria-pressed={active} onClick={() => onSelect(message)}
            className="focus-ring min-w-0 flex-[1_1_10rem] cursor-pointer rounded-shape-medium px-3 py-2 text-start wrap-anywhere hover:bg-on-surface/5">
            <span className="flex items-center gap-1.5 text-label-medium">
              <span aria-hidden className={cn("size-2 rounded-full bg-outline", active && "bg-primary")} />{message.speaker}
            </span>
            <span className="mt-1 block text-body-medium">{message.content}</span>
          </button>
          {onFork && <Button size="xs" variant={active ? "filled" : "text"} onClick={() => onFork(message)}>Fork</Button>}
        </div>
        {!!message.replies?.length && (
          <ol className={cn("mt-2 space-y-2 border-l-2 border-outline-variant ps-3.5", depth < 4 ? "ms-4" : "ms-0")}>
            {message.replies.map((reply) => node(reply, depth + 1))}
          </ol>
        )}
      </li>
    );
  }
  return <ol aria-label="Conversation branches" data-slot="conversation-branch" className={cn("text-on-surface", className)}>{node(root, 0)}</ol>;
}
