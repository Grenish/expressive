"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger, type CollapsibleProps } from "@/registry/components/collapsible";
import { Loading } from "@/registry/components/loading";
import { Shape } from "@/registry/components/shape";
import { ShimmerText } from "@/registry/components/skeleton";
import { useCopy } from "@/registry/lib/use-copy";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";

/*
 * ToolCall: a quiet inline card for an agent tool invocation, with collapsible
 * input/output payloads and human-in-the-loop Approve / Deny controls.
 *
 * Every state shares one neutral surface. The state shows only in the small
 * glyph and the status text, which turns tertiary when the call needs approval
 * and error when it fails. A finished call shows just its name and duration.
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

const statusTone: Record<ToolCallState, string> = {
  pending: "text-on-surface-variant",
  running: "text-on-surface-variant",
  "awaiting-approval": "text-tertiary",
  done: "text-on-surface-variant",
  error: "text-error",
  denied: "text-on-surface-variant",
};

interface ToolCallContextValue {
  state: ToolCallState;
  motion?: MotionProp;
}

const ToolCallContext = React.createContext<ToolCallContextValue>({ state: "done" });

const glyph = { viewBox: "0 0 24 24", "aria-hidden": true, fill: "currentColor", className: "size-4" } as const;
// Outline circle shared by the queued, failed and denied glyphs.
const ring =
  "M12 22q-2.08 0-3.9-.79-1.82-.79-3.17-2.14-1.35-1.35-2.14-3.17Q2 14.08 2 12t.79-3.9q.79-1.82 2.14-3.17Q6.28 3.58 8.1 2.79 9.92 2 12 2t3.9.79q1.82.79 3.17 2.14 1.35 1.35 2.14 3.17Q22 9.92 22 12t-.79 3.9q-.79 1.82-2.14 3.17-1.35 1.35-3.17 2.14Q14.08 22 12 22Zm0-2q3.35 0 5.68-2.32Q20 15.35 20 12t-2.32-5.67Q15.35 4 12 4 8.65 4 6.33 6.33 4 8.65 4 12t2.33 5.68Q8.65 20 12 20Z";

function StatusIcon({ state }: { state: ToolCallState }) {
  switch (state) {
    case "running":
      return <Loading variant="morph" size={16} role="presentation" aria-hidden="true" className="[&_[data-slot=shape]]:text-tertiary" />;
    case "awaiting-approval":
      return <Shape name="soft-burst" className="size-4 text-tertiary" />;
    case "done":
      return (
        <svg {...glyph} className="size-4 text-primary">
          <path d="M9.55 17.65 4.2 12.3l1.43-1.4 3.92 3.92 8.82-8.82 1.43 1.4Z" />
        </svg>
      );
    case "error":
      return (
        <svg {...glyph} className="size-4 text-error">
          <path d={`${ring}M12 17q.43 0 .71-.29Q13 16.43 13 16t-.29-.71Q12.43 15 12 15t-.71.29Q11 15.57 11 16t.29.71Q11.57 17 12 17Zm-1-4h2V7h-2Z`} />
        </svg>
      );
    case "denied":
      return (
        <svg {...glyph} className="size-4 text-on-surface-variant">
          <path d={`${ring}M6 7.4 7.4 6l10.6 10.6-1.4 1.4Z`} />
        </svg>
      );
    case "pending":
      return (
        <svg {...glyph} className="size-4 text-on-surface-variant">
          <path d={`${ring}m3.3-3.3 1.4-1.4-3.7-3.7V7h-2v5.4Z`} />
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
        className={cn("w-full overflow-hidden rounded-shape-large border border-outline-variant/60 bg-surface-container-low text-on-surface", className)}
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
  /** Optional elapsed time shown before the status, e.g. `"140ms"`. */
  duration?: React.ReactNode;
  /** Replaces the state icon. */
  icon?: React.ReactNode;
  /** Override any status label. The `done` label is read by screen readers but not shown. */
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
  const showStatus = state !== "done";

  return (
    <CollapsibleTrigger
      data-slot="tool-call-trigger"
      className={cn(
        // The card clips overflow, so draw the focus ring inside the header.
        "state-layer flex min-h-10 w-full items-center gap-2.5 px-3 py-2 text-start [--ex-focus-ring-offset:-2px]",
        className,
      )}
      {...props}
    >
      <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center">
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
      <span className="flex shrink-0 items-center gap-1.5 text-label-medium">
        {duration && <span className="tabular-nums text-on-surface-variant">{duration}</span>}
        {duration && showStatus && (
          <span aria-hidden="true" className="text-outline">
            ·
          </span>
        )}
        <span className={showStatus ? statusTone[state] : "sr-only"}>{statusText}</span>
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
      <div className={cn("flex flex-col gap-2.5 px-3 pt-0.5 pb-3", className)}>{children}</div>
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
  /** Payload language, set as `data-language` on the payload. Objects default to `"json"`. */
  language?: string;
  /** Pre-highlighted HTML (a `<pre>`, e.g. Shiki's output) shown in place of the plain payload. Only pass trusted HTML. */
  html?: string;
  /** Maximum height of the payload area. */
  maxHeight?: string;
  /** Visual tone: use `"error"` for tool failure details. */
  tone?: "default" | "error";
  /** Text copied by the copy button when rendering custom `children`. */
  copyText?: string;
}

const payloadClass =
  "overflow-auto rounded-shape-medium bg-surface-container px-3 py-2.5 font-mono text-body-small whitespace-pre-wrap break-words focus-ring";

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
  const toneClass = tone === "error" ? "text-error" : "text-on-surface";

  return (
    <div data-slot="tool-call-section" className={cn("flex flex-col gap-1", className)} {...props}>
      <div className="flex min-h-7 items-center justify-between gap-2">
        <span className={cn("text-label-medium", tone === "error" ? "text-error" : "text-on-surface-variant")}>{label}</span>
        {textToCopy && (
          <>
            <button
              type="button"
              onClick={() => copy(textToCopy)}
              aria-label={copied ? "Copied" : `Copy ${typeof label === "string" ? label.toLowerCase() : "content"}`}
              className="state-layer focus-ring relative -me-1 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-shape-full text-on-surface-variant"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className={cn("size-4 transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast", copied && "scale-50 opacity-0")}>
                <path d="M9 18q-.82 0-1.41-.59Q7 16.83 7 16V4q0-.82.59-1.41Q8.18 2 9 2h9q.82 0 1.41.59Q20 3.18 20 4v12q0 .83-.59 1.41Q18.82 18 18 18Zm0-2h9V4H9v12Zm-4 6q-.82 0-1.41-.59Q3 20.83 3 20V6h2v14h11v2Zm4-6V4v12Z" />
              </svg>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className={cn("absolute size-4 text-primary transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast", !copied && "scale-50 opacity-0")}>
                <path d="M9.55 17.65 4.2 12.3l1.43-1.4 3.92 3.92 8.82-8.82 1.43 1.4Z" />
              </svg>
            </button>
            <span aria-live="polite" className="sr-only">
              {copied ? "Copied" : ""}
            </span>
          </>
        )}
      </div>
      {children ??
        (html ? (
          <div
            data-language={resolvedLanguage}
            className={cn(payloadClass, toneClass, "[&_code]:font-mono [&_pre]:m-0 [&_pre]:bg-transparent! [&_pre]:font-mono [&_pre]:whitespace-pre-wrap [&_pre]:break-words")}
            style={{ maxHeight }}
            // A scrollable region must be reachable by keyboard.
            tabIndex={0}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <pre data-language={resolvedLanguage} className={cn(payloadClass, toneClass)} style={{ maxHeight }} tabIndex={0}>
            <code>{formatted}</code>
          </pre>
        ))}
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
      className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-outline-variant/60 px-3 py-2", className)}
      {...props}
    >
      <span className="text-body-medium text-on-surface">{message}</span>
      <div className="flex items-center gap-1">
        <Button size="xs" variant="text" motion={motion} disabled={disabled} onClick={onDeny}>
          {denyLabel}
        </Button>
        <Button size="xs" variant="filled" motion={motion} disabled={disabled} onClick={onApprove}>
          {approveLabel}
        </Button>
      </div>
    </div>
  );
}
