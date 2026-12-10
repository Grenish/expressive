"use client";

import * as React from "react";
import { colorRoles, toKebab } from "@/registry/tokens/colors";
import { usePlayground } from "@/lib/playground";
import { cn } from "@/registry/lib/utils";
import { Icon } from "@/components/icons";
import { spec } from "@/components/landing/tokens";

/*
 * A live example on a specimen canvas: a dot grid inside a hairline frame, with
 * a toolbar that flips just this example between light and dark. The page's
 * scheme stays put; the example re-reads every color role from the scheme you
 * pick, so you can check both without leaving the page.
 */
export function Specimen({ children, label = "Preview", className }: { children: React.ReactNode; label?: string; className?: string }) {
  const { state, theme } = usePlayground();
  // null follows the page; a boolean pins this example to dark (true) or light (false).
  const [pinned, setPinned] = React.useState<boolean | null>(null);
  const dark = pinned ?? state.dark;
  const forced = pinned !== null && pinned !== state.dark;

  // Pinned to light on a dark page: set the light roles inline (".dark" on <html> would win otherwise).
  const style = React.useMemo<React.CSSProperties | undefined>(() => {
    if (!forced || dark) return undefined;
    const vars: Record<string, string> = { colorScheme: "light" };
    for (const role of colorRoles) vars[`--ex-color-${toKebab(role)}`] = theme.colors.light[role];
    return vars as React.CSSProperties;
  }, [forced, dark, theme]);

  return (
    <figure data-md-skip="" className="overflow-hidden rounded-shape-large border border-outline-variant/70">
      <div className="flex h-11 items-center justify-between gap-3 border-b border-outline-variant/70 bg-surface-container-low ps-4 pe-1.5">
        <figcaption className={cn(spec, "text-on-surface-variant")}>{label}</figcaption>
        <div role="group" aria-label="Example color scheme" className="flex items-center gap-0.5">
          {([false, true] as const).map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={dark === value}
              aria-label={value ? "Dark" : "Light"}
              title={value ? "Show in dark" : "Show in light"}
              onClick={() => setPinned(value === state.dark ? null : value)}
              className="state-layer focus-ring grid size-8 cursor-pointer place-items-center rounded-pill text-on-surface-variant transition-[border-radius,color] spring-spatial-fast [--ex-control-height:2rem] aria-pressed:rounded-shape-small aria-pressed:bg-secondary-container aria-pressed:text-on-secondary-container"
            >
              <Icon name={value ? "moon" : "sun"} className="size-4" />
            </button>
          ))}
        </div>
      </div>
      <div
        style={style}
        className={cn(
          "relative bg-surface px-5 py-10 text-on-surface sm:px-10 sm:py-12",
          "bg-[radial-gradient(circle,var(--ex-color-outline-variant)_1px,transparent_1.25px)] bg-size-[20px_20px] bg-center",
          forced && dark && "dark",
          className,
        )}
      >
        {children}
      </div>
    </figure>
  );
}
