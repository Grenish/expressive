"use client";

import * as React from "react";
import Link from "next/link";
import { FilterChip } from "@/registry/components/chip";
import { Shape } from "@/registry/components/shape";
import { cn } from "@/registry/lib/utils";
import { spec } from "@/components/landing/tokens";
import {
  CHANGELOG_CATEGORIES,
  type ChangeCategory,
  type ChangeKind,
  type ChangelogRelease,
} from "@/lib/changelog";

const kindStyles: Record<ChangeKind, { label: string; className: string }> = {
  added: {
    label: "Added",
    className: "bg-primary-container text-on-primary-container",
  },
  improved: {
    label: "Improved",
    className: "bg-secondary-container text-on-secondary-container",
  },
  fixed: {
    label: "Fixed",
    className: "border border-outline-variant bg-surface-container-low text-on-surface-variant",
  },
  stopped: {
    label: "Stop",
    className: "bg-error-container text-on-error-container",
  },
};

/** Client-safe inline Markdown renderer matching prose's `rich()`: `code` and [links](/path). */
function RichInline({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g).map((part, i) => {
        if (part.startsWith("`")) {
          return (
            <code
              key={i}
              className="rounded-shape-extra-small bg-surface-container-high px-1.5 py-0.5 font-mono text-[0.875em] text-on-surface"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
        if (link) {
          const href = link[2]!;
          const cls =
            "focus-ring rounded-shape-extra-small text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary";
          return href.startsWith("http") ? (
            <a key={i} href={href} className={cls}>
              {link[1]}
            </a>
          ) : (
            <Link key={i} href={href} prefetch={false} className={cls}>
              {link[1]}
            </Link>
          );
        }
        return part;
      })}
    </>
  );
}

export function ChangelogFeed({ releases }: { releases: ChangelogRelease[] }) {
  const [filter, setFilter] = React.useState<"all" | ChangeCategory>("all");

  const counts = React.useMemo(() => {
    const map: Record<"all" | ChangeCategory, number> = {
      all: 0,
      components: 0,
      registry: 0,
      docs: 0,
      fixes: 0,
    };
    for (const release of releases) {
      for (const item of release.changes) {
        map.all += 1;
        map[item.category] += 1;
      }
    }
    return map;
  }, [releases]);

  const visibleReleases = React.useMemo(() => {
    if (filter === "all") return releases;
    return releases
      .map((release) => ({
        ...release,
        changes: release.changes.filter((item) => item.category === filter),
      }))
      .filter((release) => release.changes.length > 0);
  }, [filter, releases]);

  return (
    <div className="flex flex-col gap-10">
      <div
        role="group"
        aria-label="Filter updates by category"
        data-md-skip=""
        data-pagefind-ignore="all"
        className="flex flex-wrap items-center gap-2"
      >
        {CHANGELOG_CATEGORIES.map((category) => {
          const active = filter === category.value;
          return (
            <FilterChip
              key={category.value}
              pressed={active}
              onPressedChange={() => setFilter(category.value)}
            >
              <span>{category.label}</span>
              <span
                className={cn(
                  "ms-1 font-mono text-[11px] tabular-nums",
                  active ? "text-on-secondary-container/80" : "text-on-surface-variant",
                )}
              >
                {counts[category.value]}
              </span>
            </FilterChip>
          );
        })}
      </div>

      <div className="relative flex flex-col">
        {visibleReleases.map((release, index) => {
          const isLatest = index === 0 && filter === "all";
          const isLast = index === visibleReleases.length - 1;
          return (
            <section
              key={release.id}
              aria-labelledby={release.id}
              className={cn(
                "relative grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-4 pb-12 sm:grid-cols-[1.75rem_minmax(0,1fr)] sm:gap-x-6",
                isLast && "pb-0",
              )}
            >
              {/* Continuous vertical timeline rail + Material shape node */}
              <div className="relative flex flex-col items-center pt-0.5" aria-hidden="true" data-md-skip="">
                <span
                  className={cn(
                    "relative z-10 flex size-6 items-center justify-center rounded-shape-full bg-surface sm:size-7",
                    isLatest ? "text-primary" : "text-outline",
                  )}
                >
                  <Shape name={release.shape} className={cn("size-4 sm:size-4.5", isLatest ? "text-primary" : "text-on-surface-variant/75")} />
                </span>
                {!isLast && (
                  <span className="mt-2 w-px flex-1 bg-outline-variant/65" />
                )}
              </div>

              {/* Release content */}
              <div className="flex min-w-0 flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <time dateTime={release.date} className={cn(spec, "text-on-surface-variant tabular-nums")}>
                      {release.displayDate}
                    </time>
                    {release.tag && (
                      <>
                        {" "}
                        <span
                          className={cn(
                            "rounded-shape-full px-2.5 py-0.5 text-label-small",
                            isLatest
                              ? "bg-primary text-on-primary"
                              : "bg-surface-container-high text-on-surface-variant",
                          )}
                        >
                          {release.tag}
                        </span>
                      </>
                    )}
                  </div>

                  <h2
                    id={release.id}
                    className="group scroll-mt-24 font-display text-headline-small font-bold tracking-[-0.02em] text-balance text-on-surface"
                  >
                    <a href={`#${release.id}`} className="focus-ring relative rounded-shape-small">
                      {release.title}
                      <span
                        aria-hidden="true"
                        data-md-skip=""
                        data-pagefind-ignore=""
                        className="ml-2 font-sans text-title-medium text-outline opacity-0 transition-opacity group-hover:opacity-100"
                      >
                        #
                      </span>
                    </a>
                  </h2>

                  <p className="max-w-3xl text-body-large text-pretty text-on-surface-variant"><RichInline text={release.summary} /></p>
                </div>

                {/* Change list */}
                <ul className="flex max-w-3xl flex-col divide-y divide-outline-variant/50 border-y border-outline-variant/50">
                  {release.changes.map((item) => {
                    const badge = kindStyles[item.kind];
                    return (
                      <li key={item.title} className="grid gap-2 py-3.5 sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:items-baseline sm:gap-4">
                        <span
                          className={cn(
                            "inline-flex w-fit items-center justify-center rounded-shape-full px-2.5 py-0.5 text-label-small",
                            badge.className,
                          )}
                        >
                          {badge.label}
                        </span>
                        <div className="min-w-0 text-body-medium leading-6 text-on-surface-variant">
                          <strong className="font-medium text-on-surface">{item.title}.</strong>{" "}
                          <RichInline text={item.description} />
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {/* Quick links to highlighted pages in this release */}
                {release.highlights && release.highlights.length > 0 && filter === "all" && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5" data-md-skip="" data-pagefind-ignore="all">
                    <span className={cn(spec, "me-1 text-on-surface-variant")}>Explore</span>
                    {release.highlights.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        prefetch={false}
                        className="state-layer focus-ring inline-flex h-7 items-center rounded-shape-full border border-outline-variant/75 bg-surface-container-low px-2.5 text-label-medium text-on-surface-variant transition-colors spring-effects-fast hover:border-outline hover:text-on-surface"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
