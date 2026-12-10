"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavigationDrawerItem } from "@/registry/components/navigation-drawer";
import { Shape } from "@/registry/components/shape";
import { docsNav, sectionShapes } from "@/lib/docs-nav";
import { cn } from "@/registry/lib/utils";
import { StatusBadge } from "@/components/docs/status-badge";

/*
 * The docs navigation: every page visible at once, grouped under section
 * headings. Each heading carries its section's Material shape, which morphs
 * on the spatial spring while you're inside that section. Links are
 * Expressive's own navigation drawer items, compacted for a reference site.
 * Used in the docked sidebar on large screens and the modal drawer on small ones.
 */
export function DocsNavItems({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const root = React.useRef<HTMLDivElement>(null);

  // Keep the current page in view inside the scrolling sidebar (deep links into the AI kit start far down).
  React.useEffect(() => {
    const item = root.current?.querySelector<HTMLElement>("[data-active]");
    let scroller = item?.parentElement ?? null;
    while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    if (!item || !scroller) return;
    const top = item.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    if (top < 0 || top > scroller.clientHeight - item.offsetHeight) scroller.scrollTop += top - scroller.clientHeight / 3;
  }, [pathname]);

  return (
    <div ref={root} className="flex flex-col gap-7">
      {docsNav.map((section) => {
        const current = section.links.some((link) => link.href === pathname);
        const [rest, inside] = sectionShapes[section.title] ?? ["circle", "cookie-4"];
        const id = `docs-nav-${section.title.toLowerCase().replace(/[^a-z]+/g, "-")}`;
        return (
          <div key={section.title} className="flex flex-col gap-1">
            <p id={id} className="flex items-center gap-2.5 px-3 pb-1 text-label-large text-on-surface">
              <Shape
                name={current ? inside : rest}
                className={cn("size-3.5 shrink-0 transition-colors", current ? "text-primary" : "text-outline")}
              />
              {section.title}
            </p>
            <ul aria-labelledby={id} className="flex flex-col gap-px">
              {section.links.map((link) => (
                <li key={link.href}>
                  <NavigationDrawerItem
                    render={<Link href={link.href} onClick={onNavigate} />}
                    active={pathname === link.href}
                    label={link.title}
                    className="h-8 ps-9 pe-2 text-body-medium text-on-surface-variant hover:text-on-surface"
                    badge={link.status ? <StatusBadge status={link.status} /> : undefined}
                  />
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/** The docked sidebar on large screens. */
export function DocsSidebar({ className }: { className?: string }) {
  return (
    <nav aria-label="Documentation" className={cn("py-8 pe-4", className)}>
      <DocsNavItems />
    </nav>
  );
}
