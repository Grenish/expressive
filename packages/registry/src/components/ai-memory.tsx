"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { Shape } from "@/registry/components/shape";
import { cn } from "@/registry/lib/utils";

export interface MemoryEntry {
  id: string;
  label: string;
  value: string;
  enabled?: boolean;
}

export interface AiMemoryProps {
  entries: readonly MemoryEntry[];
  onSave: (entry: MemoryEntry) => void;
  onForget: (entry: MemoryEntry) => void;
  onAdd?: (entry: Pick<MemoryEntry, "label" | "value">) => void;
  onToggle?: (entry: MemoryEntry, enabled: boolean) => void;
  defaultOpen?: boolean;
  className?: string;
}

type Draft = { id?: string; label: string; value: string };

export function AiMemory({ entries, onSave, onForget, onAdd, onToggle, defaultOpen = false, className }: AiMemoryProps) {
  const [open, setOpen] = React.useState(defaultOpen);
  const [edit, setEdit] = React.useState<Draft>();
  const [confirm, setConfirm] = React.useState<string>();
  const panel = React.useId();
  const toggle = React.useRef<HTMLButtonElement>(null);
  const previous = React.useRef<HTMLButtonElement>(null);
  const active = entries.filter((e) => e.enabled !== false).length;

  function cancel() {
    setConfirm(undefined);
    setEdit(undefined);
    requestAnimationFrame(() => (previous.current?.isConnected ? previous.current : toggle.current)?.focus());
  }

  function editor(draft: Draft, entry?: MemoryEntry) {
    return (
      <form className="space-y-2 rounded-shape-medium bg-surface-container-low p-3" onSubmit={(e) => {
        e.preventDefault();
        const label = draft.label.trim(), value = draft.value.trim();
        if (!label || !value) return;
        if (entry) onSave({ ...entry, value });
        else onAdd?.({ label, value });
        cancel();
      }}>
        {entry ? <div className="text-label-medium text-primary">{entry.label}</div> :
          <input autoFocus aria-label="Memory name" placeholder="Name, e.g. Coding style" value={draft.label}
            onChange={(e) => setEdit({ ...draft, label: e.target.value })}
            className="focus-ring w-full rounded-shape-small bg-surface-container-lowest p-2 text-body-medium" />}
        <textarea autoFocus={!!entry} aria-label={entry?.label ?? "Memory value"} placeholder="What should the assistant remember?"
          value={draft.value} onChange={(e) => setEdit({ ...draft, value: e.target.value })}
          className="focus-ring block w-full rounded-shape-small bg-surface-container-lowest p-2 text-body-medium" />
        <div className="flex flex-wrap justify-end gap-1">
          <Button type="button" size="xs" variant="text" onClick={cancel}>Cancel</Button>
          <Button type="submit" size="xs" disabled={!draft.label.trim() || !draft.value.trim()}>Save</Button>
        </div>
      </form>
    );
  }

  return (
    <div data-slot="ai-memory" className={cn("rounded-shape-extra-large border border-outline-variant/60 bg-surface-container-lowest p-3 text-on-surface", className)}
      onKeyDown={(e) => { if (e.key === "Escape" && (edit || confirm)) cancel(); }}>
      <button ref={toggle} type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={panel}
        className="focus-ring flex w-full cursor-pointer items-center gap-2 rounded-shape-large p-2 text-start">
        <Shape name={open ? "flower" : "puffy-diamond"} className="size-7 text-tertiary" />
        <span className="flex-1 text-title-medium">Memory</span>
        <span className="text-label-medium text-on-surface-variant">{active} of {entries.length} active</span>
        <svg aria-hidden viewBox="0 0 24 24" className={cn("size-4", open && "rotate-180")}>
          <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      </button>
      <div hidden={!open} id={panel}>
        <ul className="divide-y divide-outline-variant/40">
          {!entries.length && !edit && <li className="p-3 text-body-medium">No saved preferences</li>}
          {entries.map((entry) => (
            <li key={entry.id} className="py-1">
              {edit?.id === entry.id && edit ? editor(edit, entry) : (
                <div role="group" aria-label={entry.label} className="flex items-center gap-2 py-2 pl-2">
                  {onToggle && <input type="checkbox" aria-label={`Use ${entry.label}`} checked={entry.enabled !== false}
                    onChange={(e) => onToggle(entry, e.target.checked)} className="focus-ring size-4 shrink-0 cursor-pointer accent-primary" />}
                  <div className="min-w-0 flex-1 wrap-anywhere">
                    <div className="text-label-medium text-on-surface-variant">{entry.label}</div>
                    <p className={cn("text-body-medium whitespace-pre-wrap", entry.enabled === false && "text-on-surface-variant line-through")}>{entry.value}</p>
                  </div>
                  <button type="button" aria-label="Edit" title="Edit" className="focus-ring grid size-8 cursor-pointer place-items-center rounded-full hover:bg-surface-container"
                    onClick={(e) => { previous.current = e.currentTarget; setConfirm(undefined); setEdit(entry); }}>
                    <svg aria-hidden viewBox="0 0 24 24" fill="none" className="size-4"><path d="m4 16 12-12q1-1 2 0l2 2q1 1 0 2L8 20H4zm10-10 4 4" stroke="currentColor" strokeWidth="2" /></svg>
                  </button>
                  <button type="button" aria-label="Forget" title="Forget" className="focus-ring grid size-8 cursor-pointer place-items-center rounded-full hover:bg-error-container hover:text-on-error-container"
                    onClick={(e) => { previous.current = e.currentTarget; setEdit(undefined); setConfirm(entry.id); }}>
                    <svg aria-hidden viewBox="0 0 24 24" fill="none" className="size-4"><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7" stroke="currentColor" strokeWidth="2" /></svg>
                  </button>
                </div>
              )}
              {confirm === entry.id && <div className="flex flex-wrap items-center justify-end gap-1 p-1">
                <Button size="xs" variant="text" onClick={cancel}>Keep</Button>
                <Button size="xs" className="bg-error text-on-error" onClick={() => { onForget(entry); cancel(); }}>Confirm forget</Button>
              </div>}
            </li>
          ))}
        </ul>
        {onAdd && (edit && edit.id === undefined ? editor(edit) :
          <Button variant="tonal" size="xs" className="mt-2" onClick={(e) => {
            previous.current = e.currentTarget;
            setConfirm(undefined);
            setEdit({ label: "", value: "" });
          }}>+ Add memory</Button>)}
      </div>
    </div>
  );
}
