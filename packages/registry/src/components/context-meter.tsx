"use client";

import * as React from "react";
import { cn } from "@/registry/lib/utils";

export interface ContextSegment {
  label: string;
  tokens: number;
  color?: string;
  /** Provide a handler only for context the user can discard. */
  onRemove?: () => void;
}

export interface ContextMeterProps {
  capacity: number;
  segments: readonly ContextSegment[];
  /** Keep room for the model's answer. */
  reserve?: number;
  defaultOpen?: boolean;
  className?: string;
}

const colors = ["primary", "tertiary", "secondary", "outline"];
const count = (value: number) => Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
const format = (n: number) => n.toLocaleString("en-US");

/** Use the same budget to gate submission and to draw the meter. */
export function contextBudget({ capacity, segments, reserve = 0 }: ContextMeterProps) {
  const used = segments.reduce((sum, item) => sum + count(item.tokens), 0);
  const remaining = count(capacity) - used - count(reserve);
  return { used, remaining, overCapacity: remaining < 0 };
}

export function ContextMeter({ capacity, segments, reserve = 0, defaultOpen = false, className }: ContextMeterProps) {
  const [open, setOpen] = React.useState(defaultOpen);
  const id = React.useId();
  const button = React.useRef<HTMLButtonElement>(null);
  const { used, remaining, overCapacity } = contextBudget({ capacity, segments, reserve });
  const total = Math.max(used + count(reserve), count(capacity), 1);
  const items = segments.map((item, i) => ({
    ...item, tokens: count(item.tokens), color: item.color ?? `var(--ex-color-${colors[i % colors.length]})`,
  }));
  if (count(reserve)) items.push({ label: "Reserved for reply", tokens: count(reserve), color: "var(--ex-color-outline-variant)" });
  return (
    <div data-slot="context-meter" className={cn("text-on-surface", className)}>
      <button type="button" ref={button} className="focus-ring w-full cursor-pointer rounded-shape-small py-2 text-start"
        aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="flex flex-wrap items-center gap-x-2">
          <span className="mr-auto text-label-large">Context</span>
          <span className={cn("text-label-medium tabular-nums", overCapacity ? "text-error" : "text-on-surface-variant")}>
            {format(Math.abs(remaining))} {overCapacity ? "over capacity" : "remaining"}
          </span>
          <svg aria-hidden viewBox="0 0 24 24" className={cn("size-4", open && "rotate-180")}>
            <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        </span>
        <span aria-hidden className={cn("my-2 flex h-3 overflow-hidden rounded-full bg-surface-container-high", overCapacity && "ring-2 ring-error ring-offset-2 ring-offset-surface")}>
          {items.map(({ tokens, color }, i) => (
            <span key={i} style={{ width: `${tokens / total * 100}%`, backgroundColor: color }}
              className="transition-[width] duration-300 motion-reduce:transition-none" />
          ))}
        </span>
        <span className="block text-body-small tabular-nums text-on-surface-variant">
          {format(used)} input{count(reserve) > 0 && ` + ${format(count(reserve))} reserved`} / {format(count(capacity))} tokens
        </span>
      </button>
      <ul hidden={!open} id={id} className="mt-1 text-body-small">
        {items.map(({ label, tokens, color, onRemove }, i) => (
          <li key={i} className="flex min-h-8 items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
            <span className="min-w-0 flex-1 wrap-anywhere">{label}</span>
            <span className="tabular-nums">{format(tokens)}</span>
            {onRemove && <button type="button" aria-label={`Remove ${label}`} onClick={() => { button.current?.focus(); onRemove(); }}
              className="focus-ring grid size-8 cursor-pointer place-items-center rounded-full bg-surface-container hover:bg-error-container hover:text-on-error-container">
              <svg aria-hidden viewBox="0 0 24 24" className="size-4"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" /></svg>
            </button>}
          </li>
        ))}
      </ul>
    </div>
  );
}
