"use client";

import * as React from "react";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger, type CollapsibleProps } from "@/registry/components/collapsible";
import { PreviewCard, PreviewCardContent, PreviewCardTrigger, type PreviewCardContentProps } from "@/registry/components/preview-card";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";

/*
 * Sources and InlineCitation: grounded citations for AI answers.
 *
 * <InlineCitation> places a numbered or named pill inside prose; hovering with
 * a pointer reveals a PreviewCard with title, domain and excerpt, while
 * keyboard and screen-reader users interact with it as an ordinary link.
 *
 * <Sources> wraps a collapsible "N sources" tray below a message so readers
 * can scan every cited reference at once.
 */

function hostnameOf(href: string): string {
  try {
    return new URL(href).hostname.replace(/^www\./, "");
  } catch {
    return href;
  }
}

function GlobeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={cn("size-3.5 shrink-0", className)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3.6 9h16.8M3.6 15h16.8M12 3a13.5 13.5 0 0 0 0 18M12 3a13.5 13.5 0 0 1 0 18" />
    </svg>
  );
}

/* ---------------------------------------------------------- InlineCitation */

export interface InlineCitationProps {
  href: string;
  /** Document or page title shown in the hover preview and accessible label. */
  title: string;
  /** Citation number or short badge text, e.g. `1`. */
  index?: number | string;
  /** Visible pill text. Defaults to `index`, or the domain if `index` is omitted. */
  label?: React.ReactNode;
  /** Hostname override; derived from `href` by default. */
  domain?: string;
  /** Short snippet from the cited passage. */
  excerpt?: React.ReactNode;
  /** Optional site favicon or icon. */
  icon?: React.ReactNode;
  /** Secondary metadata line, e.g. publication date or section name. */
  meta?: React.ReactNode;
  side?: PreviewCardContentProps["side"];
  align?: PreviewCardContentProps["align"];
  motion?: MotionProp;
  className?: string;
  /** Custom preview body; replaces the default title/domain/excerpt layout. */
  children?: React.ReactNode;
}

export function InlineCitation({
  href,
  title,
  index,
  label,
  domain,
  excerpt,
  icon,
  meta,
  side = "top",
  align = "center",
  motion,
  className,
  children,
}: InlineCitationProps) {
  const host = domain ?? hostnameOf(href);
  const badgeText = label ?? (index !== undefined ? index : host);
  const ariaLabel = index !== undefined ? `Source ${index}: ${title}` : `Source: ${title}`;

  return (
    <PreviewCard>
      <PreviewCardTrigger
        data-slot="inline-citation"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={ariaLabel}
        className={cn(
          "mx-0.5 inline-flex h-5 min-w-5 -translate-y-[0.06em] align-baseline items-center justify-center gap-1 rounded-shape-full bg-tertiary-container px-1.5 text-label-small font-medium tabular-nums text-on-tertiary-container no-underline ring-1 ring-tertiary/25",
          "transition-[background-color,transform,translate,scale,rotate] spring-effects-fast hover:bg-tertiary hover:text-on-tertiary hover:no-underline data-popup-open:bg-tertiary data-popup-open:text-on-tertiary",
          className,
        )}
      >
        {badgeText}
      </PreviewCardTrigger>
      <PreviewCardContent side={side} align={align} motion={motion} className="flex flex-col gap-1.5 p-3.5">
        {children ?? (
          <>
            <div className="flex items-center gap-1.5 text-label-small text-on-surface-variant">
              {icon ?? <GlobeIcon className="text-tertiary" />}
              <span className="truncate">{host}</span>
              {meta && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="shrink-0">{meta}</span>
                </>
              )}
            </div>
            <div className="text-title-small text-on-surface">{title}</div>
            {excerpt && <p className="line-clamp-3 text-body-small text-on-surface-variant">{excerpt}</p>}
          </>
        )}
      </PreviewCardContent>
    </PreviewCard>
  );
}

/* ----------------------------------------------------------------- Sources */

interface SourcesContextValue {
  count?: number;
}

const SourcesContext = React.createContext<SourcesContextValue>({});

export interface SourcesProps extends CollapsibleProps {
  /** Number of cited sources, used in the default trigger label ("3 sources"). */
  count?: number;
}

export function Sources({ count, className, children, ...props }: SourcesProps) {
  const value = React.useMemo(() => ({ count }), [count]);
  return (
    <SourcesContext value={value}>
      <Collapsible data-slot="sources" className={cn("w-full", className)} {...props}>
        {children}
      </Collapsible>
    </SourcesContext>
  );
}

export interface SourcesTriggerProps extends Omit<React.ComponentProps<typeof CollapsibleTrigger>, "children"> {
  /** Custom label. Defaults to `"N sources"` when `count` is set on `<Sources>`. */
  label?: React.ReactNode;
  icon?: React.ReactNode;
  children?: React.ReactNode;
}

export function SourcesTrigger({ label, icon, className, children, ...props }: SourcesTriggerProps) {
  const { count } = React.useContext(SourcesContext);
  const defaultLabel =
    count === undefined ? "Sources" : count === 1 ? "1 source" : `${count} sources`;

  return (
    <CollapsibleTrigger
      data-slot="sources-trigger"
      className={cn(
        "state-layer inline-flex h-9 max-w-full items-center gap-2 self-start rounded-shape-full border border-outline-variant/60 bg-surface-container-low ps-2 pe-3 text-label-large text-on-surface",
        "transition-[background-color,border-color] spring-effects-fast hover:border-outline-variant hover:bg-surface-container",
        className,
      )}
      {...props}
    >
      <span aria-hidden="true" className="flex size-5.5 shrink-0 items-center justify-center rounded-shape-full bg-tertiary-container text-on-tertiary-container">
        {icon ?? <GlobeIcon className="size-3.5" />}
      </span>
      <span className="truncate">{children ?? label ?? defaultLabel}</span>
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

export interface SourcesListProps extends React.ComponentProps<typeof CollapsiblePanel> {
  /** Accessible name for the list of sources. */
  "aria-label"?: string;
}

export function SourcesList({ className, children, "aria-label": ariaLabel = "Sources", ...props }: SourcesListProps) {
  return (
    <CollapsiblePanel data-slot="sources-list" {...props}>
      <ul
        aria-label={ariaLabel}
        className={cn(
          "grid grid-cols-[repeat(auto-fill,minmax(13.5rem,1fr))] gap-2 pt-2.5",
          className,
        )}
      >
        {children}
      </ul>
    </CollapsiblePanel>
  );
}

export interface SourceItemProps extends Omit<React.ComponentProps<"a">, "title"> {
  href: string;
  title: React.ReactNode;
  index?: number | string;
  domain?: string;
  excerpt?: React.ReactNode;
  icon?: React.ReactNode;
}

export function SourceItem({
  href,
  title,
  index,
  domain,
  excerpt,
  icon,
  className,
  target = "_blank",
  rel = "noopener noreferrer",
  ...props
}: SourceItemProps) {
  const host = domain ?? hostnameOf(href);
  return (
    <li data-slot="source-item" className="min-w-0">
      <a
        href={href}
        target={target}
        rel={rel}
        className={cn(
          "state-layer focus-ring group flex h-full items-start gap-2.5 rounded-shape-medium border border-outline-variant/70 bg-surface-container-low px-3 py-2.5 text-start",
          "transition-[background-color,border-color,box-shadow] spring-effects-fast hover:border-outline hover:bg-surface-container hover:shadow-elevation-1",
          className,
        )}
        {...props}
      >
        {index !== undefined ? (
          <span
            aria-hidden="true"
            className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-shape-full bg-tertiary-container text-label-small text-on-tertiary-container"
          >
            {index}
          </span>
        ) : (
          <span aria-hidden="true" className="mt-0.5 flex size-5 shrink-0 items-center justify-center text-tertiary">
            {icon ?? <GlobeIcon className="size-4" />}
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-label-large text-on-surface">{title}</span>
          <span className="truncate text-body-small text-on-surface-variant">{host}</span>
          {excerpt && <span className="mt-0.5 line-clamp-2 text-body-small text-on-surface-variant/85">{excerpt}</span>}
        </span>
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill="currentColor"
          className="mt-0.5 size-4 shrink-0 text-on-surface-variant/70 transition-transform spring-spatial-fast group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        >
          <path d="M6.4 18 5 16.6 14.6 7H6V5h12v12h-2V8.4Z" />
        </svg>
      </a>
    </li>
  );
}
