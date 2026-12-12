"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { Shape } from "@/registry/components/shape";
import { cn } from "@/registry/lib/utils";

export interface ArenaResponse {
  id: string;
  name: string;
  content: React.ReactNode;
  status: "idle" | "streaming" | "done" | "error" | "stopped";
}

export interface ModelArenaProps {
  responses: readonly ArenaResponse[];
  defaultPrompt?: string;
  onSend: (prompt: string) => void;
  onStop?: () => void;
  winner?: string;
  onChoose: (response: ArenaResponse) => void;
  className?: string;
}

export function ModelArena({ responses, defaultPrompt = "", onSend, onStop, winner, onChoose, className }: ModelArenaProps) {
  const [draft, setDraft] = React.useState(defaultPrompt);
  const busy = responses.some((response) => response.status === "streaming");
  return (
    <div data-slot="model-arena" className={cn("space-y-3 text-on-surface", className)}>
      <form className="flex flex-wrap items-center gap-2 rounded-shape-large bg-surface-container-high p-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy && responses.length && draft.trim()) onSend(draft.trim());
        }}>
        <input aria-label="Shared prompt" placeholder="Ask every model" value={draft} onChange={(e) => setDraft(e.target.value)}
          className="focus-ring min-w-0 flex-[1_1_12rem] rounded-shape-medium bg-surface px-3 py-2 text-body-medium" />
        {busy && onStop ? <Button type="button" onClick={onStop}>Stop</Button> :
          <Button type="submit" disabled={busy || !draft.trim() || !responses.length}>{busy ? "Comparing…" : "Compare"}</Button>}
      </form>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(13rem,100%),1fr))] gap-2">
        {responses.map((response, i) => (
          <div key={response.id} className={cn("flex min-w-0 flex-col gap-3 rounded-shape-large bg-surface-container-low p-4",
            winner === response.id && "bg-tertiary-container text-on-tertiary-container ring-2 ring-tertiary")}>
            <div className="flex items-center gap-2 text-title-medium wrap-anywhere">
              <Shape className="size-7 shrink-0 text-tertiary" name={i % 2 ? "clover-4" : "sunny"} />{response.name}
            </div>
            <div aria-busy={response.status === "streaming"} className="min-h-20 flex-1 text-body-medium whitespace-pre-wrap wrap-anywhere">
              {response.content}
              {response.status === "streaming" && <span className="ms-1 inline-block h-4 w-1 rounded-full bg-tertiary motion-safe:animate-pulse" />}
            </div>
            <span role="status" className="text-label-small capitalize">{response.status}</span>
            <Button size="xs" variant={winner === response.id ? "filled" : "outlined"} disabled={busy || response.status !== "done"}
              aria-pressed={winner === response.id} aria-label={`Choose ${response.name}`} onClick={() => onChoose(response)}>
              {winner === response.id ? "Winner" : "Choose answer"}
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
