"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { cn } from "@/registry/lib/utils";

export interface CheckpointVersion {
  id: string;
  title: string;
  time: string;
  preview: React.ReactNode;
}

export interface CheckpointProps {
  versions: readonly CheckpointVersion[];
  current: string;
  onRestore: (version: CheckpointVersion) => void;
  className?: string;
}

export function Checkpoint({ versions, current, onRestore, className }: CheckpointProps) {
  const [selected, setSelected] = React.useState(current);
  const [compare, setCompare] = React.useState(false);
  const active = versions.find((v) => v.id === current);
  const preview = versions.find((v) => v.id === selected) ?? active ?? versions[0];
  const canRestore = preview && preview.id !== current;
  return (
    <div data-slot="checkpoint" className={cn("@container rounded-shape-extra-large bg-surface-container-low p-3 text-on-surface", className)}>
      <ol aria-label="Version history" className="flex snap-x gap-1 overflow-auto px-1 pt-1 pb-3">
        {versions.map((version) => (
          <li key={version.id} className="min-w-32 flex-1 snap-start">
            <button type="button" aria-current={version.id === current ? "step" : undefined} aria-pressed={version.id === preview?.id}
              onClick={() => { setSelected(version.id); setCompare(false); }}
              className="focus-ring w-full cursor-pointer rounded-shape-medium px-3 py-3 text-start transition-colors hover:bg-surface-container-high aria-pressed:bg-secondary-container aria-pressed:text-on-secondary-container">
              <span className="mb-2 flex items-center gap-1 text-label-small tabular-nums">
                <span aria-hidden className={cn("size-2 rounded-full ring-1 ring-current", version.id === current && "bg-current")} />
                {version.time}<span className="h-px flex-1 bg-current opacity-30" />
              </span>
              <span className="block text-title-small wrap-anywhere">{version.title}</span>
            </button>
          </li>
        ))}
      </ol>
      {preview ? (
        <div className={cn("grid gap-2", compare && canRestore && active && "@md:grid-cols-2")}>
          {[...(compare && canRestore && active ? [active] : []), preview].map((version) => (
            <div key={version.id} className="min-w-0 rounded-shape-large bg-surface-container-lowest p-4 wrap-anywhere">
              <span className="mb-2 block text-label-medium text-primary">{version.id === current ? "Current" : "Preview"} · {version.title}</span>
              {version.preview}
            </div>
          ))}
        </div>
      ) : <p className="p-3">No saved versions</p>}
      {canRestore && (
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          {active && <Button size="xs" variant="text" aria-pressed={compare} onClick={() => setCompare(!compare)}>{compare ? "Hide current" : "Compare"}</Button>}
          <Button size="xs" onClick={() => onRestore(preview)}>Restore version</Button>
        </div>
      )}
    </div>
  );
}
