"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { ModalNavigationDrawer } from "@/registry/components/navigation-drawer";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { DocsNavItems, DocsSidebar } from "@/components/docs/sidebar";
import { OnThisPage } from "@/components/docs/toc";
import { Icon } from "@/components/icons";

/*
 * Docs frame: one centered column (the same 80rem as the site header), the
 * navigation on a hairline at the left, the article in the middle and "On this
 * page" as a thin rail at the right on wide screens. Structure comes from rules
 * and whitespace, not tinted panels. Small screens get the modal drawer.
 */
export function DocsShell({ children }: { children: React.ReactNode }) {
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
      <DocsNavItems onNavigate={() => setOpen(false)} />
    </ModalNavigationDrawer>
  );

  return (
    <>
      <SiteHeader menu={menu} />
      <div className="mx-auto grid w-full max-w-7xl px-4 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10 lg:px-6 xl:grid-cols-[15rem_minmax(0,1fr)_13rem] xl:gap-12">
        <aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-e border-outline-variant/60 lg:block">
          <DocsSidebar />
        </aside>
        <main id="content" className="min-w-0 pt-8 lg:pt-12">
          {children}
        </main>
        <aside className="sticky top-16 hidden max-h-[calc(100dvh-4rem)] self-start overflow-y-auto overscroll-contain pt-12 pb-8 xl:block">
          <OnThisPage />
        </aside>
      </div>
      <div className="border-t border-outline-variant/60">
        <SiteFooter className="mx-auto max-w-7xl px-4 lg:px-6" />
      </div>
    </>
  );
}
