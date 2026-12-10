"use client";

import * as React from "react";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger, type CollapsibleProps } from "@/registry/components/collapsible";
import { Loading } from "@/registry/components/loading";
import { Shape } from "@/registry/components/shape";
import { ShimmerText } from "@/registry/components/skeleton";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";

/*
 * Reasoning: a collapsible "Thinking…" trace for reasoning models.
 *
 * While `streaming` is true it opens automatically, shows Expressive's morphing
 * loading indicator in the tertiary accent role and counts elapsed seconds.
 * When `streaming` turns false it freezes the duration and collapses cleanly,
 * unless the user already toggled it manually or `open` is controlled.
 *
 * Screen readers are notified only on coarse state transitions (started /
 * finished), not on every streamed token, while `aria-busy` marks the panel
 * during streaming.
 */

interface ReasoningContextValue {
  streaming: boolean;
  seconds: number | null;
  motion?: MotionProp;
}

const ReasoningContext = React.createContext<ReasoningContextValue>({
  streaming: false,
  seconds: null,
});

function formatDuration(seconds: number | null): string {
  if (seconds === null) return "Thought process";
  if (seconds < 1) return "Thought for <1s";
  if (seconds < 60) return `Thought for ${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem === 0 ? `Thought for ${mins}m` : `Thought for ${mins}m ${rem}s`;
}

export interface ReasoningProps extends Omit<CollapsibleProps, "onOpenChange"> {
  /** Whether the model is actively streaming reasoning tokens. */
  streaming?: boolean;
  /** Explicit duration in seconds. Overrides the built-in elapsed timer. */
  duration?: number;
  /** Automatically open while streaming and collapse once finished (unless the user toggled it). */
  autoCollapse?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function Reasoning({
  streaming = false,
  duration,
  autoCollapse = true,
  open: openProp,
  defaultOpen,
  onOpenChange,
  motion,
  className,
  children,
  ...props
}: ReasoningProps) {
  const controlled = openProp !== undefined;
  const [innerOpen, setInnerOpen] = React.useState(defaultOpen ?? streaming);
  const [elapsed, setElapsed] = React.useState<number | null>(duration ?? (streaming ? 0 : null));
  const [announcement, setAnnouncement] = React.useState("");
  const userToggled = React.useRef(false);
  const prevStreaming = React.useRef(streaming);
  const startedAt = React.useRef<number | null>(streaming ? Date.now() : null);

  // Elapsed timer when `duration` is not provided by the caller.
  React.useEffect(() => {
    if (duration !== undefined) {
      setElapsed(duration);
      return;
    }
    if (!streaming) return;
    startedAt.current = Date.now();
    setElapsed(0);
    const id = setInterval(() => {
      if (startedAt.current === null) return;
      setElapsed(Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)));
    }, 1000);
    return () => clearInterval(id);
  }, [streaming, duration]);

  // Auto-open on stream start, auto-collapse on stream end (unless user toggled), and announce coarsely.
  React.useEffect(() => {
    const wasStreaming = prevStreaming.current;
    prevStreaming.current = streaming;
    if (streaming && !wasStreaming) {
      userToggled.current = false;
      if (!controlled && autoCollapse) setInnerOpen(true);
      setAnnouncement("Thinking");
    } else if (!streaming && wasStreaming) {
      let finalSeconds = duration ?? elapsed;
      if (duration === undefined && startedAt.current !== null) {
        finalSeconds = Math.max(0, Math.round((Date.now() - startedAt.current) / 1000));
        setElapsed(finalSeconds);
      }
      startedAt.current = null;
      if (!controlled && autoCollapse && !userToggled.current) setInnerOpen(false);
      setAnnouncement(formatDuration(finalSeconds));
    }
  }, [streaming, autoCollapse, controlled, duration, elapsed]);

  const open = controlled ? openProp : innerOpen;
  const handleOpenChange = React.useCallback(
    (next: boolean) => {
      userToggled.current = true;
      if (!controlled) setInnerOpen(next);
      onOpenChange?.(next);
    },
    [controlled, onOpenChange],
  );

  const seconds = duration ?? elapsed;
  const context = React.useMemo(() => ({ streaming, seconds, motion }), [streaming, seconds, motion]);

  return (
    <ReasoningContext value={context}>
      <Collapsible
        data-slot="reasoning"
        data-streaming={streaming ? "" : undefined}
        open={open}
        onOpenChange={handleOpenChange}
        motion={motion}
        className={cn("w-full", className)}
        {...props}
      >
        {children}
        <span role="status" aria-live="polite" className="sr-only">
          {announcement}
        </span>
      </Collapsible>
    </ReasoningContext>
  );
}

export interface ReasoningTriggerProps extends Omit<React.ComponentProps<typeof CollapsibleTrigger>, "children"> {
  /** Label shown while `streaming` is true. Defaults to "Thinking…". */
  streamingLabel?: React.ReactNode;
  /** Label shown after streaming finishes, or a formatter receiving the elapsed seconds. */
  completedLabel?: React.ReactNode | ((seconds: number | null) => React.ReactNode);
  /** Replaces the default morphing / soft-burst indicator. */
  icon?: React.ReactNode;
  /** Custom trigger content. Overrides the default streaming/completed labels. */
  children?: React.ReactNode;
}

export function ReasoningTrigger({
  className,
  streamingLabel = "Thinking…",
  completedLabel,
  icon,
  children,
  ...props
}: ReasoningTriggerProps) {
  const { streaming, seconds, motion } = React.useContext(ReasoningContext);
  const resolvedCompleted =
    typeof completedLabel === "function" ? completedLabel(seconds) : (completedLabel ?? formatDuration(seconds));

  return (
    <CollapsibleTrigger
      data-slot="reasoning-trigger"
      className={cn(
        "state-layer inline-flex h-(--ex-control-height) max-w-full items-center gap-2 self-start rounded-pill border px-3 text-label-large [--ex-control-height:2.25rem]",
        "transition-[background-color,border-color,color] spring-effects-fast",
        streaming
          ? "border-tertiary/50 [background:color-mix(in_oklab,var(--ex-color-surface-container-low)_72%,var(--ex-color-tertiary-container))] text-on-surface"
          : "border-outline-variant/60 bg-surface-container-low text-on-surface-variant hover:border-outline-variant hover:bg-surface-container hover:text-on-surface",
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
          ) : (
            <Shape name="soft-burst" className="size-4 text-tertiary" />
          ))}
      </span>
      <span className="truncate tabular-nums">
        {children ??
          (streaming ? (
            <ShimmerText tone="tertiary" active motion={motion}>
              {streamingLabel}
            </ShimmerText>
          ) : (
            resolvedCompleted
          ))}
      </span>
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="currentColor"
        className="size-4 shrink-0 text-on-surface-variant transition-transform spring-spatial-fast group-data-panel-open:rotate-180"
      >
        <path d="m12 15.4-6-6L7.4 8l4.6 4.6L16.6 8 18 9.4Z" />
      </svg>
    </CollapsibleTrigger>
  );
}

export interface ReasoningContentProps extends React.ComponentProps<typeof CollapsiblePanel> {}

export function ReasoningContent({ className, children, ...props }: ReasoningContentProps) {
  const { streaming } = React.useContext(ReasoningContext);
  return (
    <CollapsiblePanel data-slot="reasoning-content" {...props}>
      <div
        aria-busy={streaming || undefined}
        className={cn(
          "relative mt-2 mb-1 rounded-shape-medium border border-outline-variant/55 bg-surface-container-low py-2.5 pe-3.5 ps-5 text-body-medium text-on-surface-variant",
          "before:absolute before:inset-y-2.5 before:start-2.5 before:w-0.5 before:rounded-shape-full before:bg-tertiary/60",
          className,
        )}
      >
        {children}
      </div>
    </CollapsiblePanel>
  );
}
