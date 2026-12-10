"use client";

import * as React from "react";

/*
 * Grow a <textarea> with its content, between `minRows` and `maxRows` lines.
 * Past `maxRows` it stops growing and scrolls.
 *
 *   const ref = React.useRef<HTMLTextAreaElement>(null);
 *   useAutosize(ref, { minRows: 1, maxRows: 8, value });
 *
 * Typing is handled through the `input` event, so uncontrolled textareas work
 * as is. Pass `value` for controlled ones: it re-measures when the value
 * changes from outside, e.g. cleared after sending.
 */

export interface UseAutosizeOptions {
  minRows?: number;
  maxRows?: number;
  /** The controlled value, if any, so outside changes re-measure. */
  value?: unknown;
  enabled?: boolean;
}

export function useAutosize(
  ref: React.RefObject<HTMLTextAreaElement | null>,
  { minRows = 1, maxRows, value, enabled = true }: UseAutosizeOptions = {},
) {
  const resize = React.useCallback(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    const style = getComputedStyle(el);
    // `line-height: normal` (or jsdom) has no pixel value; fall back to body-large's 24px.
    const line = Number.parseFloat(style.lineHeight) || 24;
    const padding = (Number.parseFloat(style.paddingTop) || 0) + (Number.parseFloat(style.paddingBottom) || 0);
    const border = (Number.parseFloat(style.borderTopWidth) || 0) + (Number.parseFloat(style.borderBottomWidth) || 0);
    const min = minRows * line + padding + border;
    const max = maxRows ? maxRows * line + padding + border : Number.POSITIVE_INFINITY;

    // Collapse first so scrollHeight measures the content, not the current height.
    el.style.height = "auto";
    const content = el.scrollHeight + border;
    el.style.height = `${Math.min(Math.max(content, min), max)}px`;
    el.style.overflowY = content > max ? "auto" : "hidden";
  }, [ref, minRows, maxRows, enabled]);

  // Measure on mount and whenever the controlled value or the limits change.
  React.useLayoutEffect(resize, [resize, value]);

  React.useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    el.addEventListener("input", resize);

    // A width change rewraps the text. Only react to width: reacting to our own
    // height change would loop.
    let width = el.offsetWidth;
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            if (el.offsetWidth === width) return;
            width = el.offsetWidth;
            resize();
          });
    observer?.observe(el);
    return () => {
      el.removeEventListener("input", resize);
      observer?.disconnect();
    };
  }, [ref, resize, enabled]);
}
