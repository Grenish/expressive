"use client";

import * as React from "react";
import Link from "next/link";
import { DocsShell } from "@/components/docs/docs-shell";
import { StatusBadge } from "@/components/docs/status-badge";
import { type NavSection, sectionArt } from "@/lib/docs-nav";
import type { DocStatus } from "@/lib/site";
import { Shape } from "@/registry/components/shape";
import { cn } from "@/registry/lib/utils";

/*
 * What the full-screen pages share (/shaders/<name> and /blocks/<name>): a live
 * preview as tall as the window, bars floating over it, and docs below.
 */

/** A bar that floats over the preview. */
export const viewerBar =
  "pointer-events-auto flex items-center rounded-full bg-surface-container-lowest/95 p-1.5 text-on-surface shadow-elevation-2 backdrop-blur-lg dark:bg-surface-container/95";

/** The controls: a card on the right, or at the bottom on phones. */
export const viewerPanel =
  "absolute inset-x-3 bottom-3 flex max-h-[58dvh] flex-col gap-5 overflow-y-auto rounded-[2rem] bg-surface-container-lowest/95 p-5 text-on-surface shadow-elevation-3 backdrop-blur-lg dark:bg-surface-container/95 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:max-h-[calc(100dvh-7rem)] sm:w-[22rem]";

/** Put `ref` on the preview. `docked` is true once it has scrolled away and the docs are up. */
export function useDocked() {
  const ref = React.useRef<HTMLElement>(null);
  const [docked, setDocked] = React.useState(false);
  React.useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setDocked(!entry?.isIntersecting), { rootMargin: "-96px 0px 0px 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, docked };
}

/** The docs half: the sidebar, a header card with a small preview, and the text. */
export function ViewerDocs({ root, title, category, status, lead, actions, preview, sections, section, children }: {
  /** The gallery it belongs to. */
  root: { title: string; href: string };
  title: string;
  category: string;
  status?: DocStatus;
  lead: React.ReactNode;
  actions: React.ReactNode;
  preview: React.ReactNode;
  sections: NavSection[];
  /** Groups the page in the site's search. */
  section?: string;
  children: React.ReactNode;
}) {
  const art = sectionArt[category]!;
  return (
    <div id="docs">
      <DocsShell sections={sections}>
        <article data-pagefind-body="" data-pagefind-filter={section ? `section:${section}` : undefined} className="flex min-w-0 flex-col">
          <header className={cn("grid items-center gap-5 rounded-[1.75rem] p-3 sm:grid-cols-[minmax(0,1fr)_40%] sm:gap-6 sm:rounded-[2.25rem] sm:p-4", art.surface)}>
            <div className="flex min-w-0 flex-col items-start gap-4 px-3 pt-3 sm:py-5 sm:ps-5">
              <nav aria-label="Breadcrumb" data-md-skip="" data-pagefind-ignore="all" className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                <Link href={root.href} prefetch={false} className="focus-ring rounded-sm opacity-75 hover:opacity-100">{root.title}</Link>
                <span aria-hidden className="opacity-40">/</span>
                <Shape name={art.current} className={cn("size-4", art.color)} />
                {category}
                {status && <StatusBadge status={status} className="ms-1 bg-black/8 text-inherit dark:bg-white/12" />}
              </nav>
              <h2 data-md-title="" data-pagefind-meta="title" className="font-display text-[clamp(2.25rem,4.5vw,4rem)] leading-none font-extrabold tracking-[-0.02em] text-balance wrap-anywhere">
                {title}
              </h2>
              <p className="text-base leading-snug tracking-[-0.015em] text-pretty text-current/80 sm:text-lg">{lead}</p>
              <div data-md-skip="" data-pagefind-ignore="all" className="mt-1 flex flex-wrap gap-2">{actions}</div>
            </div>
            <div aria-hidden="true" data-md-skip="" data-pagefind-ignore="all" className="@container relative aspect-[2/1] overflow-hidden rounded-[1.25rem] sm:aspect-auto sm:min-h-52 sm:self-stretch sm:rounded-[1.5rem]">
              {preview}
            </div>
          </header>
          {children}
        </article>
      </DocsShell>
    </div>
  );
}
