"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { CodeBlock } from "@/registry/components/code-block";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger, type CollapsibleProps } from "@/registry/components/collapsible";
import { Loading } from "@/registry/components/loading";
import { Shape } from "@/registry/components/shape";
import { ShimmerText } from "@/registry/components/skeleton";
import { useCopy } from "@/registry/lib/use-copy";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";

/*
 * ToolCall: compact inline card for an agent tool invocation, with collapsible
 * input/output payloads and human-in-the-loop Approve / Deny controls.
 *
 * The six states map 1:1 to common agent SDKs (e.g. Vercel AI SDK ToolUIPart):
 *   pending           → input-streaming
 *   running           → input-available
 *   awaiting-approval → approval-requested
 *   done              → output-available
 *   error             → output-error
 *   denied            → output-denied
 */

export type ToolCallState = "pending" | "running" | "awaiting-approval" | "done" | "error" | "denied";

const defaultStatusLabels: Record<ToolCallState, string> = {
  pending: "Queued",
  running: "Running",
  "awaiting-approval": "Needs approval",
  done: "Done",
  error: "Error",
  denied: "Denied",
};

const badgeTone: Record<ToolCallState, string> = {
  pending: "bg-surface-container-high text-on-surface-variant",
  running: "bg-tertiary-container text-on-tertiary-container",
  "awaiting-approval": "bg-tertiary-container text-on-tertiary-container",
  done: "bg-secondary-container text-on-secondary-container",
  error: "bg-error-container text-on-error-container",
  denied: "bg-surface-container-high text-on-surface-variant",
};

const containerTone: Record<ToolCallState, string> = {
  pending: "border-outline-variant/70 bg-surface-container-low",
  running: "border-tertiary/50 bg-surface-container-low shadow-elevation-1",
  "awaiting-approval":
    "border-tertiary/65 [background:color-mix(in_oklab,var(--ex-color-surface-container-low)_88%,var(--ex-color-tertiary-container))] shadow-elevation-1",
  done: "border-outline-variant/70 bg-surface-container-low",
  error:
    "border-error/55 [background:color-mix(in_oklab,var(--ex-color-surface-container-low)_88%,var(--ex-color-error-container))]",
  denied: "border-outline-variant/65 bg-surface-container-low",
};

const iconBadgeTone: Record<ToolCallState, string> = {
  pending: "bg-surface-container-high text-on-surface-variant",
  running: "bg-tertiary-container text-on-tertiary-container",
  "awaiting-approval": "bg-tertiary-container text-on-tertiary-container",
  done: "bg-primary-container text-on-primary-container",
  error: "bg-error-container text-on-error-container",
  denied: "bg-surface-container-high text-on-surface-variant",
};

interface ToolCallContextValue {
  state: ToolCallState;
  motion?: MotionProp;
}

const ToolCallContext = React.createContext<ToolCallContextValue>({ state: "done" });

function StatusIcon({ state }: { state: ToolCallState }) {
  switch (state) {
    case "running":
      return (
        <Loading
          variant="morph"
          size={16}
          role="presentation"
          aria-hidden="true"
          className="[&_[data-slot=shape]]:text-on-tertiary-container"
        />
      );
    case "awaiting-approval":
      return <Shape name="soft-burst" className="size-4 text-on-tertiary-container" />;
    case "done":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4 text-on-primary-container">
          <path d="M9.55 17.65 4.2 12.3l1.43-1.4 3.92 3.92 8.82-8.82 1.43 1.4Z" />
        </svg>
      );
    case "error":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4 text-on-error-container">
          <path d="M12 17q.43 0 .71-.29Q13 16.43 13 16t-.29-.71Q12.43 15 12 15t-.71.29Q11 15.57 11 16t.29.71Q11.57 17 12 17Zm-1-4h2V7h-2Z" />
        </svg>
      );
    case "denied":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4.5 text-on-surface-variant">
          <path d="M12 22q-2.08 0-3.9-.79-1.82-.79-3.17-2.14-1.35-1.35-2.14-3.17Q2 14.08 2 12t.79-3.9q.79-1.82 2.14-3.17Q6.28 3.58 8.1 2.79 9.92 2 12 2t3.9.79q1.82.79 3.17 2.14 1.35 1.35 2.14 3.17Q22 9.92 22 12t-.79 3.9q-.79 1.82-2.14 3.17-1.35 1.35-3.17 2.14Q14.08 22 12 22Zm0-2q1.28 0 2.44-.39 1.16-.39 2.11-1.09L5.48 7.45q-.7.95-1.09 2.11Q4 10.72 4 12q0 3.35 2.33 5.68Q8.65 20 12 20Zm6.52-3.45q.7-.95 1.09-2.11.39-1.16.39-2.44 0-3.35-2.32-5.67Q15.35 4 12 4q-1.28 0-2.44.39-1.16.39-2.11 1.09Z" />
        </svg>
      );
    case "pending":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4.5 text-on-surface-variant">
          <path d="M12 22q-2.08 0-3.9-.79-1.82-.79-3.17-2.14-1.35-1.35-2.14-3.17Q2 14.08 2 12t.79-3.9q.79-1.82 2.14-3.17Q6.28 3.58 8.1 2.79 9.92 2 12 2t3.9.79q1.82.79 3.17 2.14 1.35 1.35 2.14 3.17Q22 9.92 22 12t-.79 3.9q-.79 1.82-2.14 3.17-1.35 1.35-3.17 2.14Q14.08 22 12 22Zm0-2q3.35 0 5.68-2.32Q20 15.35 20 12t-2.32-5.67Q15.35 4 12 4 8.65 4 6.33 6.33 4 8.65 4 12t2.33 5.68Q8.65 20 12 20Zm3.3-3.3 1.4-1.4-3.7-3.7V7h-2v5.4Z" />
        </svg>
      );
  }
}

export interface ToolCallProps extends Omit<CollapsibleProps, "onOpenChange"> {
  state?: ToolCallState;
  onOpenChange?: (open: boolean) => void;
}

export function ToolCall({
  state = "done",
  open: openProp,
  defaultOpen,
  onOpenChange,
  motion,
  className,
  children,
  ...props
}: ToolCallProps) {
  const controlled = openProp !== undefined;
  const [innerOpen, setInnerOpen] = React.useState(defaultOpen ?? (state === "awaiting-approval" || state === "error"));
  const [announcement, setAnnouncement] = React.useState("");
  const prevState = React.useRef(state);
  const userToggled = React.useRef(false);

  React.useEffect(() => {
    const previous = prevState.current;
    prevState.current = state;
    if (previous === state) return;
    // Open automatically when approval is needed so the user can inspect arguments before acting.
    if (state === "awaiting-approval" && !controlled && !userToggled.current) setInnerOpen(true);
    if (state === "awaiting-approval" || state === "done" || state === "error" || state === "denied") {
      setAnnouncement(`Tool status: ${defaultStatusLabels[state]}`);
    }
  }, [state, controlled]);

  const open = controlled ? openProp : innerOpen;
  const handleOpenChange = React.useCallback(
    (next: boolean) => {
      userToggled.current = true;
      if (!controlled) setInnerOpen(next);
      onOpenChange?.(next);
    },
    [controlled, onOpenChange],
  );

  const context = React.useMemo(() => ({ state, motion }), [state, motion]);

  return (
    <ToolCallContext value={context}>
      <Collapsible
        data-slot="tool-call"
        data-state={state}
        open={open}
        onOpenChange={handleOpenChange}
        motion={motion}
        className={cn(
          "w-full overflow-hidden rounded-shape-large border text-on-surface transition-[border-color,background-color] spring-effects-fast",
          containerTone[state],
          className,
        )}
        {...props}
      >
        {children}
        <span role="status" aria-live="polite" className="sr-only">
          {announcement}
        </span>
      </Collapsible>
    </ToolCallContext>
  );
}

export interface ToolCallTriggerProps extends Omit<React.ComponentProps<typeof CollapsibleTrigger>, "children" | "name"> {
  /** Tool identifier, e.g. `search_docs` or `run_query`. */
  name: React.ReactNode;
  /** Optional short target or argument summary shown beside the name. */
  summary?: React.ReactNode;
  /** Optional elapsed time shown next to the status badge, e.g. `"140ms"`. */
  duration?: React.ReactNode;
  /** Replaces the state icon. */
  icon?: React.ReactNode;
  /** Override any status pill label. */
  statusLabels?: Partial<Record<ToolCallState, string>>;
  children?: React.ReactNode;
}

export function ToolCallTrigger({
  name,
  summary,
  duration,
  icon,
  statusLabels,
  className,
  children,
  ...props
}: ToolCallTriggerProps) {
  const { state, motion } = React.useContext(ToolCallContext);
  const statusText = statusLabels?.[state] ?? defaultStatusLabels[state];

  return (
    <CollapsibleTrigger
      data-slot="tool-call-trigger"
      className={cn(
        "state-layer flex min-h-11 w-full items-center gap-2.5 px-3.5 py-2 text-start [--ex-focus-ring-offset:-2px]",
          // The card clips overflow, so draw the focus ring inside the header.
        className,
      )}
      {...props}
    >
      <span aria-hidden="true" className={cn("flex size-7 shrink-0 items-center justify-center rounded-shape-small", iconBadgeTone[state])}>
        {icon ?? <StatusIcon state={state} />}
      </span>
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
        <span className="truncate font-mono text-label-large text-on-surface">
          <ShimmerText tone="tertiary" active={state === "running"} motion={motion}>
            {name}
          </ShimmerText>
        </span>
        {summary && <span className="min-w-0 truncate text-body-small text-on-surface-variant">{summary}</span>}
        {children}
      </span>
      {duration && <span className="shrink-0 text-label-small tabular-nums text-on-surface-variant">{duration}</span>}
      <span className={cn("shrink-0 rounded-shape-full px-2.5 py-0.5 text-label-small", badgeTone[state])}>
        {statusText}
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

export interface ToolCallContentProps extends React.ComponentProps<typeof CollapsiblePanel> {}

export function ToolCallContent({ className, children, ...props }: ToolCallContentProps) {
  return (
    <CollapsiblePanel data-slot="tool-call-content" {...props}>
      <div className={cn("flex flex-col gap-3 border-t border-outline-variant/60 p-3.5", className)}>{children}</div>
    </CollapsiblePanel>
  );
}

function formatPayload(value: unknown): string {
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export interface ToolCallSectionProps extends React.ComponentProps<"div"> {
  /** Section heading, e.g. `"Input"`, `"Output"` or `"Error"`. */
  label: React.ReactNode;
  /** Structured JSON or string payload to format and make copyable. */
  value?: unknown;
  /** Language passed to CodeBlock when rendering a formatted payload. */
  language?: string;
  /** Pre-highlighted HTML for CodeBlock. */
  html?: string;
  /** Maximum height of the payload area. */
  maxHeight?: string;
  /** Visual tone: use `"error"` for tool failure details. */
  tone?: "default" | "error";
  /** Text copied by the copy button when rendering custom `children`. */
  copyText?: string;
}

export function ToolCallSection({
  label,
  value,
  language,
  html,
  maxHeight = "14rem",
  tone = "default",
  copyText,
  className,
  children,
  ...props
}: ToolCallSectionProps) {
  const { copied, copy } = useCopy();
  const formatted = value !== undefined ? formatPayload(value) : undefined;
  const resolvedLanguage = language ?? (value !== undefined && typeof value !== "string" ? "json" : undefined);
  const textToCopy = copyText ?? formatted;

  // Structured non-error payloads delegate cleanly to CodeBlock (with copy and language badge built in).
  if (formatted !== undefined && tone !== "error" && !children) {
    return (
      <div data-slot="tool-call-section" className={cn("flex flex-col gap-1.5", className)} {...props}>
        <CodeBlock
          title={label}
          code={formatted}
          html={html}
          language={resolvedLanguage}
          maxHeight={maxHeight}
          className="rounded-shape-medium border border-outline-variant/45 bg-surface-container"
        />
      </div>
    );
  }

  return (
    <div data-slot="tool-call-section" className={cn("flex flex-col gap-1.5", className)} {...props}>
      <div className="flex items-center justify-between gap-2">
        <span className={cn("text-label-medium", tone === "error" ? "text-error" : "text-on-surface-variant")}>{label}</span>
        {textToCopy && (
          <>
            <button
              type="button"
              onClick={() => copy(textToCopy)}
              aria-label={copied ? "Copied" : `Copy ${typeof label === "string" ? label.toLowerCase() : "content"}`}
              className="state-layer focus-ring inline-flex h-7 cursor-pointer items-center gap-1 rounded-shape-full px-2 text-label-small text-on-surface-variant hover:text-on-surface"
            >
              {copied ? "Copied" : "Copy"}
            </button>
            <span aria-live="polite" className="sr-only">
              {copied ? "Copied" : ""}
            </span>
          </>
        )}
      </div>
      {children ?? (
        <pre
          className={cn(
            "overflow-auto rounded-shape-medium p-3 font-mono text-body-small whitespace-pre-wrap break-words",
            tone === "error"
              ? "border border-error/30 [background:color-mix(in_oklab,var(--ex-color-surface-container-low)_60%,var(--ex-color-error-container))] text-on-error-container"
              : "border border-outline-variant/45 bg-surface-container text-on-surface",
          )}
          style={{ maxHeight }}
          tabIndex={0}
        >
          <code>{formatted}</code>
        </pre>
      )}
    </div>
  );
}

export interface ToolCallApprovalProps extends React.ComponentProps<"div"> {
  /** Prompt shown beside the approval buttons. */
  message?: React.ReactNode;
  approveLabel?: string;
  denyLabel?: string;
  onApprove?: () => void;
  onDeny?: () => void;
  disabled?: boolean;
  /** Render even when the parent ToolCall is not in `awaiting-approval`. */
  alwaysShow?: boolean;
}

export function ToolCallApproval({
  message = "Allow this tool to run?",
  approveLabel = "Approve",
  denyLabel = "Deny",
  onApprove,
  onDeny,
  disabled,
  alwaysShow = false,
  className,
  ...props
}: ToolCallApprovalProps) {
  const { state, motion } = React.useContext(ToolCallContext);
  if (!alwaysShow && state !== "awaiting-approval") return null;

  return (
    <div
      data-slot="tool-call-approval"
      role="group"
      aria-label="Tool approval"
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border-t border-tertiary/30 [background:color-mix(in_oklab,var(--ex-color-surface-container)_68%,var(--ex-color-tertiary-container))] px-3.5 py-2.5",
        className,
      )}
      {...props}
    >
      <span className="text-body-medium font-medium text-on-surface">{message}</span>
      <div className="flex items-center gap-2">
        <Button size="xs" variant="outlined" motion={motion} disabled={disabled} onClick={onDeny} className="bg-surface-container-lowest/75">
          {denyLabel}
        </Button>
        <Button size="xs" variant="filled" motion={motion} disabled={disabled} onClick={onApprove}>
          {approveLabel}
        </Button>
      </div>
    </div>
  );
}
