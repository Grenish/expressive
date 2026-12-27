"use client";

import * as React from "react";
import { colorRoles, toKebab } from "@/registry/tokens/colors";
import { track, trackOnce } from "@/lib/analytics";
import { usePlayground } from "@/lib/playground";
import { cn } from "@/registry/lib/utils";
import { Icon } from "@/components/icons";

/*
 * A live example on a specimen canvas: a dot grid inside a rounded frame, with
 * a toolbar that flips just this example between light and dark. The page's
 * scheme stays put; the example re-reads every color role from the scheme you
 * pick, so you can check both without leaving the page.
 */
export function Specimen({ children, label = "Preview", className, usage }: {
  children: React.ReactNode;
  label?: string;
  className?: string;
  usage?: React.ReactNode;
}) {
  const [showUsage, setShowUsage] = React.useState(false);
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
    <figure data-md-skip="" className="overflow-hidden rounded-3xl border border-on-surface/10">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 bg-on-surface/4 px-2.5 py-2">
        {usage ? (
          <div role="group" aria-label="Component example" className="flex items-center gap-1">
            {([false, true] as const).map((code) => (
              <button
                key={String(code)}
                type="button"
                aria-pressed={showUsage === code}
                onClick={() => {
                  if (code && !showUsage) track("demo_code_viewed", { demo: label });
                  setShowUsage(code);
                }}
                className="focus-ring inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-3 text-sm font-medium hover:bg-on-surface/5 aria-pressed:bg-on-surface aria-pressed:text-surface sm:px-4"
              >
                <Icon name={code ? "code" : "eye"} className="size-4 max-[420px]:hidden" />
                {code ? "Usage" : label}
              </button>
            ))}
          </div>
        ) : (
          <span className="ps-2.5 font-display text-base font-bold tracking-tight">{label}</span>
        )}
        <div hidden={showUsage} role="group" aria-label="Example color scheme" className="flex items-center gap-0.5 rounded-full bg-on-surface/6 p-1">
          {([false, true] as const).map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={dark === value}
              aria-label={value ? "Dark" : "Light"}
              title={value ? "Show in dark" : "Show in light"}
              onClick={() => setPinned(value === state.dark ? null : value)}
              className="state-layer focus-ring grid size-8 cursor-pointer place-items-center rounded-pill text-on-surface-variant transition-[border-radius,color] spring-spatial-fast [--ex-control-height:2rem] aria-pressed:bg-on-surface aria-pressed:text-surface"
            >
              <Icon name={value ? "moon" : "sun"} className="size-4" />
            </button>
          ))}
        </div>
      </div>
      {showUsage && <div data-pagefind-ignore="all">{usage}</div>}
      <div
        hidden={showUsage}
        // Capture, because components can stop the click. Clicks on the canvas around them don't count.
        onClickCapture={(event) => {
          const control = (event.target as Element).closest("button, a, input, textarea, select, label, canvas, [role], [tabindex]");
          if (control && control !== event.currentTarget && !control.contains(event.currentTarget)) {
            trackOnce(`demo:${window.location.pathname}:${label}`, "demo_used", { demo: label });
          }
        }}
        style={style}
        className={cn(
          "relative bg-surface px-5 py-10 text-on-surface sm:px-10 sm:py-12",
          "bg-[radial-gradient(circle,color-mix(in_oklab,var(--ex-color-on-surface)_14%,transparent)_1px,transparent_1.25px)] bg-size-[20px_20px] bg-center",
          forced && dark && "dark",
          className,
        )}
      >
        {children}
      </div>
    </figure>
  );
}
