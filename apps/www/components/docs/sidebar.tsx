"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@/registry/components/collapsible";
import { NavigationDrawerItem } from "@/registry/components/navigation-drawer";
import { docsNav } from "@/lib/docs-nav";
import { cn } from "@/registry/lib/utils";
import { Icon, type IconName } from "@/components/icons";

/** One icon per sidebar section, so the collapsed list still scans. */
const SECTION_ICONS: Record<string, IconName> = {
  "Getting started": "home",
  Foundations: "palette",
  Actions: "bolt",
  "Selection & input": "edit",
  Navigation: "link",
  Containment: "folder",
  Communication: "notifications",
  AI: "sparkle",
};

const sectionOf = (pathname: string) => docsNav.find((section) => section.links.some((link) => link.href === pathname))?.title;

/*
 * The docs navigation, built from Expressive's own navigation drawer: one
 * collapsible group per section (the current page's group opens itself), and
 * drawer items whose active indicator springs open. Used inside the docked
 * drawer on large screens and the modal drawer on small ones.
 */
export function DocsNavItems({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const [open, setOpen] = React.useState<Set<string>>(() => new Set([sectionOf(pathname) ?? "Getting started"]));

  // Navigating into another section opens it (and leaves the ones the reader opened alone).
  React.useEffect(() => {
    const current = sectionOf(pathname);
    if (current) setOpen((prev) => (prev.has(current) ? prev : new Set(prev).add(current)));
  }, [pathname]);

  return docsNav.map((section) => {
    const isOpen = open.has(section.title);
    const hasNew = section.links.some((link) => link.isNew);
    return (
      <Collapsible
        key={section.title}
        open={isOpen}
        onOpenChange={(next) =>
          setOpen((prev) => {
            const copy = new Set(prev);
            if (next) copy.add(section.title);
            else copy.delete(section.title);
            return copy;
          })
        }
      >
        <CollapsibleTrigger className="state-layer flex h-12 w-full items-center gap-3 rounded-shape-full ps-4 pe-3 text-start text-label-large text-on-surface-variant data-panel-open:text-on-surface">
          <Icon name={SECTION_ICONS[section.title] ?? "folder"} className="size-5 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{section.title}</span>
          {hasNew && !isOpen && (
            <>
              <span aria-hidden="true" className="size-2 rounded-shape-full bg-tertiary" />
              <span className="sr-only">(has new pages)</span>
            </>
          )}
          <span className="text-label-medium tabular-nums text-on-surface-variant">{section.links.length}</span>
          <Icon name="caret" className="size-4 shrink-0 transition-transform spring-spatial-fast group-data-panel-open:rotate-180" />
        </CollapsibleTrigger>
        <CollapsiblePanel>
          <div className="flex flex-col gap-0.5 pt-0.5 pb-2 ps-6">
            {section.links.map((link) => (
              <NavigationDrawerItem
                key={link.href}
                render={<Link href={link.href} onClick={onNavigate} />}
                active={pathname === link.href}
                label={link.title}
                className="h-10 ps-4 pe-3 text-body-medium"
                badge={
                  link.isNew ? (
                    <span className="rounded-shape-full bg-tertiary-container px-1.5 py-px text-label-small text-on-tertiary-container">New</span>
                  ) : undefined
                }
              />
            ))}
          </div>
        </CollapsiblePanel>
      </Collapsible>
    );
  });
}

/** The docked drawer: a tonal panel beside the article on large screens. */
export function DocsSidebar({ className }: { className?: string }) {
  return (
    <nav aria-label="Documentation" className={cn("flex flex-col gap-0.5 p-3", className)}>
      <DocsNavItems />
    </nav>
  );
}
