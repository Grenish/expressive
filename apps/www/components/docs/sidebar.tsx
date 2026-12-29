"use client";

import * as React from "react";
import Link from "next/link";
import { CaretDownIcon } from "@phosphor-icons/react/ssr";
import { usePathname } from "next/navigation";
import { NavigationDrawerItem } from "@/registry/components/navigation-drawer";
import { Shape } from "@/registry/components/shape";
import { docsNav, navHref, sectionArt, type NavSection } from "@/lib/docs-nav";
import { cn } from "@/registry/lib/utils";
import { StatusBadge } from "@/components/docs/status-badge";

/*
 * The docs navigation: expandable groups of related pages. Each heading carries its section's Material shape, which morphs
 * on the spatial spring while you're inside that section. Links are
 * Expressive's own navigation drawer items, compacted for a reference site.
 * Used in the docked sidebar on large screens and the modal drawer on small ones.
 */
export function DocsNavItems({ sections, onNavigate }: { sections?: NavSection[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const activeHref = navHref(pathname);
  const guide = !pathname.startsWith("/docs/components") && pathname !== "/docs/ai";
  const isActive = (href: string) => href.split("#")[0] === activeHref;
  const root = React.useRef<HTMLDivElement>(null);

  // Keep the current page in view inside the scrolling sidebar (deep links into the AI kit start far down).
  React.useEffect(() => {
    const item = root.current?.querySelector<HTMLElement>("[data-active]");
    let scroller = item?.parentElement ?? null;
    while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    if (!item || !scroller) return;
    item.closest("details")?.setAttribute("open", "");
    const top = item.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    if (top < 0 || top > scroller.clientHeight - item.offsetHeight) scroller.scrollTop += top - scroller.clientHeight / 3;
  }, [pathname]);

  return (
    <div ref={root} className="flex flex-col gap-1.5">
      {(sections ?? docsNav).map((section) => {
        const current = section.links.some((link) => isActive(link.href));
        const art = sectionArt[section.title];

        return (
          <details key={section.title} open={!!sections || current || (guide && (section.title === "Getting started" || section.title === "Foundations"))} className="group/section">
            <summary className="focus-ring flex min-h-11 cursor-pointer list-none items-center gap-2.5 rounded-full px-3 font-display text-[15px] font-bold tracking-tight hover:bg-on-surface/5 [&::-webkit-details-marker]:hidden">
              <Shape
                name={(current ? art?.current : art?.rest) ?? "circle"}
                className={cn("size-5 shrink-0", art?.color)}
              />
              {section.title}
              <CaretDownIcon aria-hidden weight="bold" className="ms-auto size-3.5 opacity-60 motion-safe:transition-transform group-open/section:rotate-180" />
            </summary>
            <ul aria-label={section.title} className="flex flex-col gap-px pb-2">
              {section.links.map((link) => (
                <li key={link.href}>
                  <NavigationDrawerItem
                    render={<Link href={link.href} prefetch={false} onClick={onNavigate} />}
                    active={isActive(link.href)}
                    aria-current={isActive(link.href) ? (pathname === activeHref ? "page" : "location") : undefined}
                    label={link.title}
                    className="h-9 gap-1.5 ps-5 pe-2 text-body-medium text-on-surface/75 hover:text-on-surface data-active:text-surface [&>span:first-child]:bg-on-surface"
                    badge={link.statuses?.length ? (
                      <span className="inline-flex gap-1">
                        {link.statuses.map((status) => <StatusBadge key={status} status={status} />)}
                      </span>
                    ) : undefined}
                  />
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
