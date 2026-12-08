"use client";

import * as React from "react";
import { IconButton } from "@/registry/components/icon-button";
import { ModalNavigationDrawer } from "@/registry/components/navigation-drawer";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { DocsNavItems, DocsSidebar } from "@/components/docs/sidebar";
import { OnThisPage } from "@/components/docs/toc";
import { Icon } from "@/components/icons";

/*
 * Docs frame, built from Expressive's own parts: a docked navigation drawer on
 * a tonal panel at the left, the article in the middle, and "On this page" as a
 * second panel at the right (wide screens). Small screens get the modal drawer.
 */
export function DocsShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const menu = (
    <ModalNavigationDrawer
      open={open}
      onOpenChange={setOpen}
      aria-label="Documentation"
      trigger={
        <IconButton aria-label="Open navigation" className="lg:hidden">
          <Icon name="menu" />
        </IconButton>
      }
    >
      <DocsNavItems onNavigate={() => setOpen(false)} />
    </ModalNavigationDrawer>
  );

  return (
    <>
      <SiteHeader menu={menu} wide />
      <div className="grid gap-4 px-2 pt-2 pb-4 sm:px-4 lg:grid-cols-[18rem_minmax(0,1fr)] xl:grid-cols-[18rem_minmax(0,1fr)_15rem]">
        <aside className="sticky top-[4.5rem] hidden h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain rounded-shape-extra-large bg-surface-container-low lg:block">
          <DocsSidebar />
        </aside>
        <main id="content" className="min-w-0">
          {children}
        </main>
        <aside className="sticky top-[4.5rem] hidden max-h-[calc(100dvh-5.5rem)] self-start overflow-y-auto overscroll-contain xl:block">
          <OnThisPage />
        </aside>
      </div>
      <SiteFooter className="px-4 sm:px-8 lg:px-12" />
    </>
  );
}
