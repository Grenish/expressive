"use client";

import * as React from "react";
import Link from "next/link";
import { canvas, frame } from "@/components/landing/tokens";
import { Button } from "@/registry/components/button";
import { ModalNavigationDrawer } from "@/registry/components/navigation-drawer";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import type { NavSection } from "@/lib/docs-nav";
import { DocsNavItems } from "@/components/docs/sidebar";
import { Icon } from "@/components/icons";

export function DocsShell({ children, sections }: { children: React.ReactNode; sections?: NavSection[] }) {
  const [open, setOpen] = React.useState(false);
  const menu = (
    <ModalNavigationDrawer
      open={open}
      onOpenChange={setOpen}
      aria-label="Documentation"
      trigger={
        <Button size="icon" variant="standard" aria-label="Open navigation" className="lg:hidden">
          <Icon name="menu" />
        </Button>
      }
    >
      <div className="mb-4 flex flex-wrap gap-2 border-b border-on-surface/10 pb-4">
        {(sections ? ["Docs", "Blocks", "Shaders"] : ["Blocks", "Shaders"]).map((label) => (
          <Link key={label} href={`/${label.toLowerCase()}`} onClick={() => setOpen(false)} className="focus-ring flex items-center gap-2 rounded-full bg-on-surface/6 px-4 py-2 text-label-large">
            {label} <Icon name="arrow" className="size-4" />
          </Link>
        ))}
      </div>
      <DocsNavItems sections={sections} onNavigate={() => setOpen(false)} />
    </ModalNavigationDrawer>
  );

  return (
    <div className={canvas}>
      <SiteHeader menu={menu} />
      <div className={`${frame} grid gap-6 pt-2 sm:pt-4 lg:grid-cols-[15.5rem_minmax(0,1fr)] xl:gap-9`}>
        <aside className="sticky top-24 hidden h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain rounded-[1.75rem] bg-on-surface/4 scrollbar-quiet [&::-webkit-scrollbar-track]:my-4 lg:block">
          <nav aria-label="Documentation" className="p-3">
            <DocsNavItems sections={sections} />
          </nav>
        </aside>
        <main id="content" className="mx-auto w-full min-w-0 max-w-5xl">
          {children}
        </main>
      </div>
      <div className={frame}>
        <SiteFooter className="border-t border-on-surface/10" />
      </div>
    </div>
  );
}
