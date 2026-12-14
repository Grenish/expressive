"use client";

import * as React from "react";
import { cn } from "@/registry/lib/utils";
import { type MotionProp, useMotion } from "@/registry/lib/use-motion";

/*
 * Alert: an inline message that stays on the page until it's resolved or
 * dismissed, like a failed sync or an expiring plan. For a passing message use
 * a snackbar or toast; to interrupt the user, an alert dialog.
 *
 * Errors and warnings are announced immediately (role="alert"); other types
 * politely (role="status"). Render it when the condition appears, so the
 * announcement happens then.
 *
 * Three emphasis levels: `tonal` (the default), `filled` for the one thing on
 * the page that must not be missed, and `outlined` for quiet notes inside
 * dense layouts. Info is neutral in every variant so it never reads as a
 * warning, whatever the theme's secondary color is.
 *
 * Motion: an alert that appears after the page has loaded opens on the
 * spatial spring, pushing the content below aside instead of jumping it; one
 * that's dismissed folds away before `onDismiss` runs, so you can unmount it
 * there. Alerts in the server-rendered page don't animate in.
 *
 *   <Alert type="error" title="Sync failed" onDismiss={() => setError(null)}>…</Alert>
 *   <Alert type="success" title="Saved" dismissible />   // hides itself
 */

export type AlertType = "info" | "success" | "warning" | "error";
export type AlertVariant = "tonal" | "filled" | "outlined";

const colors: Record<AlertVariant, Record<AlertType, string>> = {
  tonal: {
    info: "bg-surface-container-highest text-on-surface [--alert-icon:var(--ex-color-primary)]",
    success: "bg-primary-container text-on-primary-container",
    warning: "bg-tertiary-container text-on-tertiary-container",
    error: "bg-error-container text-on-error-container",
  },
  filled: {
    info: "bg-inverse-surface text-inverse-on-surface [--alert-icon:var(--ex-color-inverse-primary)]",
    success: "bg-primary text-on-primary",
    warning: "bg-tertiary text-on-tertiary",
    error: "bg-error text-on-error",
  },
  outlined: {
    info: "text-on-surface border-outline-variant [--alert-icon:var(--ex-color-on-surface-variant)]",
    success: "text-on-surface border-primary/40 [--alert-icon:var(--ex-color-primary)]",
    warning: "text-on-surface border-tertiary/50 [--alert-icon:var(--ex-color-tertiary)]",
    error: "text-on-surface border-error/50 [--alert-icon:var(--ex-color-error)]",
  },
};

const icons: Record<AlertType, string> = {
  info: "M11 17h2v-6h-2Zm1-8q.43 0 .71-.29Q13 8.43 13 8t-.29-.71Q12.43 7 12 7t-.71.29Q11 7.57 11 8t.29.71Q11.57 9 12 9Zm0 13q-2.08 0-3.9-.79-1.82-.79-3.17-2.14-1.35-1.35-2.14-3.17Q2 14.08 2 12t.79-3.9q.79-1.82 2.14-3.17Q6.28 3.58 8.1 2.79 9.92 2 12 2t3.9.79q1.82.79 3.17 2.14 1.35 1.35 2.14 3.17Q22 9.92 22 12t-.79 3.9q-.79 1.82-2.14 3.17-1.35 1.35-3.17 2.14Q14.08 22 12 22Z",
  success: "m10.6 16.6 7.05-7.05-1.4-1.4-5.65 5.65-2.85-2.85-1.4 1.4ZM12 22q-2.08 0-3.9-.79-1.82-.79-3.17-2.14-1.35-1.35-2.14-3.17Q2 14.08 2 12t.79-3.9q.79-1.82 2.14-3.17Q6.28 3.58 8.1 2.79 9.92 2 12 2t3.9.79q1.82.79 3.17 2.14 1.35 1.35 2.14 3.17Q22 9.92 22 12t-.79 3.9q-.79 1.82-2.14 3.17-1.35 1.35-3.17 2.14Q14.08 22 12 22Z",
  warning: "M1 21 12 2l11 19Zm11-3q.43 0 .71-.29Q13 17.43 13 17t-.29-.71Q12.43 16 12 16t-.71.29Q11 16.57 11 17t.29.71Q11.57 18 12 18Zm-1-3h2v-5h-2Z",
  error: "M12 17q.43 0 .71-.29Q13 16.43 13 16t-.29-.71Q12.43 15 12 15t-.71.29Q11 15.57 11 16t.29.71Q11.57 17 12 17Zm-1-4h2V7h-2Zm1 9q-2.08 0-3.9-.79-1.82-.79-3.17-2.14-1.35-1.35-2.14-3.17Q2 14.08 2 12t.79-3.9q.79-1.82 2.14-3.17Q6.28 3.58 8.1 2.79 9.92 2 12 2t3.9.79q1.82.79 3.17 2.14 1.35 1.35 2.14 3.17Q22 9.92 22 12t-.79 3.9q-.79 1.82-2.14 3.17-1.35 1.35-3.17 2.14Q14.08 22 12 22Z",
};

export interface AlertProps extends Omit<React.ComponentProps<"div">, "title"> {
  type?: AlertType;
  /** Emphasis: `tonal` (default), `filled` (strongest) or `outlined` (quietest). */
  variant?: AlertVariant;
  title?: React.ReactNode;
  /** Replaces the type's icon; pass `null` for no icon. */
  icon?: React.ReactNode;
  /** Buttons under the text, e.g. `<Button variant="text" size="sm">Retry</Button>`. */
  actions?: React.ReactNode;
  /** Shows a close button. The alert folds away, then this runs: unmount it here. */
  onDismiss?: () => void;
  /** Shows a close button and hides the alert itself once it has folded away (`onDismiss` still runs). */
  dismissible?: boolean;
  /** Accessible name of the close button. */
  dismissLabel?: string;
  /** Motion scheme for appearing and dismissing. Defaults to the theme's. */
  motion?: MotionProp;
}

const subscribe = () => () => {};

/** True while React is hydrating server HTML, false for anything rendered on the client afterwards. */
function useHydrating() {
  return React.useSyncExternalStore(
    subscribe,
    () => false,
    () => true,
  );
}

export function Alert({
  className,
  type = "info",
  variant = "tonal",
  title,
  icon,
  actions,
  onDismiss,
  dismissible = false,
  dismissLabel = "Dismiss",
  motion,
  children,
  role,
  ref,
  ...props
}: AlertProps) {
  const urgent = type === "error" || type === "warning";
  const root = React.useRef<HTMLDivElement>(null);
  const { animate } = useMotion(motion);
  const [dismissed, setDismissed] = React.useState(false);
  const leaving = React.useRef(false);
  // Only alerts that show up after the page is interactive open with motion; server-rendered ones are already there.
  const appear = !useHydrating();
  const [shouldAppear] = React.useState(appear);

  React.useImperativeHandle(ref, () => root.current!, []);

  /** Height and vertical padding as keyframe ends, so the alert opens and folds without jumping its neighbours. */
  const fold = React.useCallback((element: HTMLElement) => {
    const style = getComputedStyle(element);
    return {
      height: `${element.offsetHeight}px`,
      paddingTop: style.paddingTop,
      paddingBottom: style.paddingBottom,
      borderTopWidth: style.borderTopWidth,
      borderBottomWidth: style.borderBottomWidth,
    };
  }, []);

  React.useLayoutEffect(() => {
    const element = root.current;
    if (!shouldAppear || !element) return;
    const open = fold(element);
    const size = animate(
      element,
      {
        height: ["0px", open.height],
        paddingTop: ["0px", open.paddingTop],
        paddingBottom: ["0px", open.paddingBottom],
        borderTopWidth: ["0px", open.borderTopWidth],
        borderBottomWidth: ["0px", open.borderBottomWidth],
      },
      { type: "spatial", speed: "default" },
    );
    const fade = animate(element, { opacity: [0, 1], transform: ["scale(0.98)", "none"] }, { type: "effects", speed: "default" });
    let live = true;
    // Let go of the fixed height once open, so the alert reflows with its container again.
    void Promise.all([size.finished, fade.finished]).then(() => {
      if (!live) return;
      size.cancel();
      fade.cancel();
    });
    return () => {
      live = false;
    };
    // Mount only: re-renders don't replay the entrance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dismiss = () => {
    const element = root.current;
    if (leaving.current || !element) return;
    leaving.current = true;
    const from = fold(element);
    const size = animate(
      element,
      {
        height: [from.height, "0px"],
        paddingTop: [from.paddingTop, "0px"],
        paddingBottom: [from.paddingBottom, "0px"],
        borderTopWidth: [from.borderTopWidth, "0px"],
        borderBottomWidth: [from.borderBottomWidth, "0px"],
      },
      { type: "spatial", speed: "fast" },
    );
    const fade = animate(element, { opacity: [1, 0], transform: ["none", "scale(0.98)"] }, { type: "effects", speed: "fast" });
    void Promise.all([size.finished, fade.finished]).then(() => {
      if (dismissible) setDismissed(true);
      onDismiss?.();
    });
  };

  if (dismissed) return null;
  const closable = Boolean(onDismiss) || dismissible;

  return (
    <div
      ref={root}
      data-slot="alert"
      data-type={type}
      data-variant={variant}
      role={role ?? (urgent ? "alert" : "status")}
      className={cn(
        "flex items-start gap-3 overflow-hidden rounded-shape-large border border-transparent p-4",
        colors[variant][type],
        className,
      )}
      {...props}
    >
      {icon !== null && (
        // As tall as the first line of text, so the icon centres on it whether or not there's a title.
        <span aria-hidden="true" className="flex h-5 shrink-0 items-center text-[var(--alert-icon,currentColor)] [&_svg]:size-5">
          {icon ?? (
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d={icons[type]} />
            </svg>
          )}
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {title && <div className="text-title-small">{title}</div>}
        {children && <div className={cn("text-body-medium", variant === "outlined" && "text-on-surface-variant")}>{children}</div>}
        {/* Text buttons inside pick up the alert's content color. */}
        {actions && <div className="-ms-3 mt-1 flex flex-wrap gap-2 [&_[data-slot=button]]:text-current">{actions}</div>}
      </div>
      {closable && (
        <button
          type="button"
          aria-label={dismissLabel}
          onClick={dismiss}
          className="state-layer focus-ring -my-2.5 -me-2 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-shape-full"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-5">
            <path d="M6.4 19 5 17.6l5.6-5.6L5 6.4 6.4 5l5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6Z" />
          </svg>
        </button>
      )}
    </div>
  );
}
