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
 *
 * Four variants:
 *   pill   (default) a bordered pill trigger over a boxed trace
 *   ghost  a plain text trigger, the trace hung off a thin side rule
 *   card   one quiet surface, like ToolCall, with the trace under the label
 *   peek   while streaming, a short window that follows the newest lines;
 *          pressing the trigger then shows the whole trace
 */

export type ReasoningVariant = "pill" | "ghost" | "card" | "peek";

interface ReasoningContextValue {
  streaming: boolean;
  seconds: number | null;
  variant: ReasoningVariant;
  /** `peek` only: the trace is capped to a window that follows the newest lines. */
  peeking: boolean;
  motion?: MotionProp;
}

const ReasoningContext = React.createContext<ReasoningContextValue>({
  streaming: false,
  seconds: null,
  variant: "pill",
  peeking: false,
});

function formatDuration(seconds: number | null): string {
  if (seconds === null) return "Thought process";
  if (seconds < 1) return "Thought for <1s";
  if (seconds < 60) return `Thought for ${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem === 0 ? `Thought for ${mins}m` : `Thought for ${mins}m ${rem}s`;
}

export interface ReasoningProps extends Omit<CollapsibleProps, "onOpenChange" | "variant"> {
  /** Visual style. Defaults to `pill`. */
  variant?: ReasoningVariant;
  /** Whether the model is actively streaming reasoning tokens. */
  streaming?: boolean;
  /** Explicit duration in seconds. Overrides the built-in elapsed timer. */
  duration?: number;
  /** Automatically open while streaming and collapse once finished (unless the user toggled it). */
  autoCollapse?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function Reasoning({
  variant = "pill",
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
  const [peekReleased, setPeekReleased] = React.useState(false);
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
      setPeekReleased(false);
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
  const peeking = variant === "peek" && streaming && Boolean(open) && !peekReleased;
  const handleOpenChange = React.useCallback(
    (next: boolean) => {
      userToggled.current = true;
      // While peeking the trace is already open but capped: the first press shows all of it.
      if (peeking && !next) {
        setPeekReleased(true);
        return;
      }
      if (!controlled) setInnerOpen(next);
      onOpenChange?.(next);
    },
    [controlled, onOpenChange, peeking],
  );

  const seconds = duration ?? elapsed;
  const context = React.useMemo(
    () => ({ streaming, seconds, variant, peeking, motion }),
    [streaming, seconds, variant, peeking, motion],
  );

  return (
    <ReasoningContext value={context}>
      <Collapsible
        data-slot="reasoning"
        data-variant={variant}
        data-streaming={streaming ? "" : undefined}
        data-peeking={peeking ? "" : undefined}
        open={open}
        onOpenChange={handleOpenChange}
        motion={motion}
        className={cn(
          "w-full",
          variant === "card" && "overflow-hidden rounded-shape-large border border-outline-variant/60 bg-surface-container-low",
          className,
        )}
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

const triggerVariants: Record<ReasoningVariant, { base: string; streaming: string; idle: string }> = {
  pill: {
    base: "inline-flex h-(--ex-control-height) max-w-full gap-2 self-start rounded-pill border px-3 [--ex-control-height:2.25rem]",
    streaming:
      "border-tertiary/50 [background:color-mix(in_oklab,var(--ex-color-surface-container-low)_72%,var(--ex-color-tertiary-container))] text-on-surface",
    idle: "border-outline-variant/60 bg-surface-container-low text-on-surface-variant hover:border-outline-variant hover:bg-surface-container hover:text-on-surface",
  },
  ghost: {
    base: "-ms-2 inline-flex h-8 max-w-full gap-1.5 self-start rounded-shape-full px-2",
    streaming: "text-on-surface",
    idle: "text-on-surface-variant hover:text-on-surface",
  },
  card: {
    // The card clips overflow, so draw the focus ring inside the header.
    base: "flex min-h-11 w-full gap-2.5 px-3.5 py-2 text-start [--ex-focus-ring-offset:-2px]",
    streaming: "text-on-surface",
    idle: "text-on-surface-variant hover:text-on-surface",
  },
  peek: {
    base: "-ms-2 inline-flex h-8 max-w-full gap-1.5 self-start rounded-shape-full px-2",
    streaming: "text-on-surface",
    idle: "text-on-surface-variant hover:text-on-surface",
  },
};

export function ReasoningTrigger({
  className,
  streamingLabel = "Thinking…",
  completedLabel,
  icon,
  children,
  ...props
}: ReasoningTriggerProps) {
  const { streaming, seconds, variant, peeking, motion } = React.useContext(ReasoningContext);
  const resolvedCompleted =
    typeof completedLabel === "function" ? completedLabel(seconds) : (completedLabel ?? formatDuration(seconds));
  const tone = triggerVariants[variant];
  // Ghost and peek point their chevron at the label (› closed, ⌄ open), mirrored in RTL.
  const sideways = variant === "ghost" || variant === "peek";

  return (
    <CollapsibleTrigger
      data-slot="reasoning-trigger"
      className={cn(
        "state-layer items-center text-label-large transition-[background-color,border-color,color] spring-effects-fast",
        tone.base,
        streaming ? tone.streaming : tone.idle,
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
      <span className={cn("truncate tabular-nums", variant === "card" && "flex-1")}>
        {children ??
          (streaming ? (
            <ShimmerText tone="tertiary" active motion={motion}>
              {streamingLabel}
            </ShimmerText>
          ) : (
            resolvedCompleted
          ))}
      </span>
      {peeking && <span className="sr-only">, show all</span>}
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="currentColor"
        className={cn(
          "size-4 shrink-0 text-on-surface-variant transition-transform spring-spatial-fast",
          sideways ? "-rotate-90 rtl:rotate-90 group-data-panel-open:rotate-0" : "group-data-panel-open:rotate-180",
        )}
      >
        <path d="m12 15.4-6-6L7.4 8l4.6 4.6L16.6 8 18 9.4Z" />
      </svg>
    </CollapsibleTrigger>
  );
}

export interface ReasoningContentProps extends React.ComponentProps<typeof CollapsiblePanel> {}

const contentVariants: Record<ReasoningVariant, string> = {
  pill: cn(
    "relative mt-2 mb-1 rounded-shape-medium border border-outline-variant/55 bg-surface-container-low py-2.5 pe-3.5 ps-5",
    "before:absolute before:inset-y-2.5 before:start-2.5 before:w-0.5 before:rounded-shape-full before:bg-tertiary/60",
  ),
  ghost: "mt-1 mb-1 ms-[0.5625rem] border-s-2 border-outline-variant/70 py-0.5 ps-4 transition-[border-color] spring-effects-default in-data-streaming:border-tertiary/60",
  // Indented to line up with the trigger label: 14px padding + 20px icon + 10px gap.
  card: "pe-3.5 pb-3.5 ps-11",
  peek: "mt-1.5 mb-1 rounded-shape-large bg-surface-container-low px-4 py-3",
};

export function ReasoningContent({ className, children, ...props }: ReasoningContentProps) {
  const { streaming, variant, peeking } = React.useContext(ReasoningContext);
  const windowRef = React.useRef<HTMLDivElement>(null);
  const innerRef = React.useRef<HTMLDivElement>(null);
  const [overflowing, setOverflowing] = React.useState(false);

  // Fade the top edge of the peek window only once the trace outgrows it.
  React.useEffect(() => {
    const frame = windowRef.current;
    const inner = innerRef.current;
    if (!peeking || !frame || !inner || typeof ResizeObserver === "undefined") {
      setOverflowing(false);
      return;
    }
    const measure = () => setOverflowing(inner.offsetHeight > frame.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(inner);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [peeking]);

  return (
    <CollapsiblePanel data-slot="reasoning-content" {...props}>
      <div
        aria-busy={streaming || undefined}
        data-peeking={peeking ? "" : undefined}
        className={cn("text-body-medium text-on-surface-variant", contentVariants[variant], className)}
      >
        {variant === "peek" ? (
          <div
            ref={windowRef}
            data-overflowing={overflowing ? "" : undefined}
            className={cn(
              // Pinned to the newest line: older lines slide off the top under a fade.
              peeking && "flex max-h-26 flex-col justify-end overflow-hidden",
              overflowing && "[mask-image:linear-gradient(to_bottom,transparent,black_2.5rem)]",
            )}
          >
            <div ref={innerRef}>{children}</div>
          </div>
        ) : (
          children
        )}
      </div>
    </CollapsiblePanel>
  );
}
