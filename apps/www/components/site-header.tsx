"use client";

import { usePathname } from "next/navigation";
import { Button } from "@/registry/components/button";
import { Dialog, DialogActions, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/registry/components/dialog";
import { Tooltip } from "@/registry/components/tooltip";
import { ThemeControls } from "@/components/theme-controls";
import { Icon } from "@/components/icons";
import { MenuLink } from "@/components/menu-link";
import { Search } from "@/components/search";
import { Snowfall, SnowToggle } from "@/components/season/snowfall";
import { Sprig } from "@/components/season/sprig";
import { usePlayground } from "@/lib/playground";
import { cn } from "@/registry/lib/utils";
import { GITHUB_URL } from "@/lib/links";

export { GITHUB_URL };

export function Logo() {
  return (
    <MenuLink href="/" className="focus-ring relative flex items-center gap-2.5 rounded-shape-medium">
      {/* public/expressive-logo.svg as a mask, so the mark takes the theme's text color. */}
      <span
        aria-hidden="true"
        className="h-6 w-10 bg-on-surface [mask:url(/expressive-logo.svg)_center/contain_no-repeat]"
      />
      <span className="font-display text-title-large font-semibold tracking-tight max-[360px]:sr-only">Expressive</span>
      <Sprig className="absolute -top-0.5 left-7 h-3 w-[1.125rem] -rotate-6" />
    </MenuLink>
  );
}

export function CustomizeDialog({ children }: { children: React.ReactElement }) {
  return (
    <Dialog>
      <DialogTrigger render={children} />
      <DialogContent className="max-w-md">
        <DialogTitle>Customize theme</DialogTitle>
        <DialogDescription>Every page on this site is built from these settings. Change one and watch it all follow.</DialogDescription>
        <ThemeControls />
        <DialogActions>
          <DialogClose render={<Button variant="text" />}>Done</DialogClose>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

export function SiteHeader({ menu }: { menu?: React.ReactNode }) {
  const pathname = usePathname();
  const docs = pathname.startsWith("/docs");
  const wide = pathname === "/" || docs || pathname.startsWith("/blocks") || pathname.startsWith("/shaders");
  const { state, update, season } = usePlayground();
  const link = (href: string, label: string, active: boolean) => (
    <MenuLink
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "state-layer focus-ring rounded-shape-full px-3 py-2 text-label-large whitespace-nowrap text-on-surface-variant",
        active && "text-on-surface",
        active && wide && "bg-on-surface/7 font-semibold",
      )}
    >
      {label}
    </MenuLink>
  );

  const links = (
    <>
      {link(
        "/docs",
        "Docs",
        docs &&
          !pathname.startsWith("/docs/components") &&
          pathname !== "/docs/ai" &&
          pathname !== "/docs/changelog",
      )}
      {link("/docs/components/button", "Components", pathname.startsWith("/docs/components"))}
      {link("/blocks", "Blocks", pathname.startsWith("/blocks"))}
      {link("/shaders", "Shaders", pathname.startsWith("/shaders"))}
      {link("/docs/ai", "AI kit", pathname === "/docs/ai")}
      {link("/docs/changelog", "Changelog", pathname === "/docs/changelog")}
    </>
  );

  return (
    <>
      <Snowfall />
      <header className={cn(
        "sticky top-0 z-40 backdrop-blur-md",
        wide ? "bg-surface-container-lowest/90 dark:bg-surface/90" : "border-b border-outline-variant/50 bg-surface/85",
      )}>
        <div className={cn(
          "mx-auto flex h-16 items-center gap-2 px-4",
          wide ? "max-w-[85rem] max-[390px]:px-2 sm:h-20 sm:px-8 lg:px-12" : "max-w-7xl lg:px-6",
        )}>
          {menu}
          <Logo />
          <nav aria-label="Site" className={cn("ml-4 hidden items-center gap-1", wide ? "min-[1200px]:flex" : "sm:flex")}>
            {links}
          </nav>
          <div className={cn("ml-auto flex items-center gap-1", wide && "[&>button:first-child]:bg-on-surface/6 [&_kbd]:bg-on-surface/5 min-[1100px]:gap-2")}>
            <Search />
            <CustomizeDialog>
              <Button variant="tonal" size="sm" icon={<Icon name="palette" />} aria-label="Customize theme" className={cn("max-sm:px-2.5", wide && "bg-on-surface text-surface")}>
                <span className="max-sm:sr-only">Customize</span>
              </Button>
            </CustomizeDialog>
            <Tooltip content={state.dark ? "Light theme" : "Dark theme"}>
              <Button size="icon" variant="standard" aria-label="Toggle dark theme" aria-pressed={state.dark} onClick={() => update({ dark: !state.dark })}>
                <Icon name={state.dark ? "sun" : "moon"} />
              </Button>
            </Tooltip>
            <SnowToggle className="max-[479px]:hidden" />
            {/* Hidden on narrow phones so the header fits; GitHub is linked from the landing page and footer too.
                The snow switch takes its place where both don't fit. */}
            <Tooltip content="GitHub">
              <Button size="icon" variant="standard" aria-label="GitHub repository" render={<a href={GITHUB_URL} />} nativeButton={false} className={season.active ? "max-[560px]:hidden min-[1200px]:max-[1279px]:hidden" : wide ? "max-[480px]:hidden" : "max-[420px]:hidden"}>
                <Icon name="github" />
              </Button>
            </Tooltip>
            {wide && (
              <Dialog>
                <DialogTrigger render={<Button size="icon" variant="standard" aria-label={menu ? "Open site navigation" : "Open navigation"} className={cn("min-[1200px]:hidden", menu && "max-lg:hidden")} />}>
                  <Icon name="menu" />
                </DialogTrigger>
                <DialogContent className="max-w-sm">
                  <div className="flex items-center justify-between">
                    <DialogTitle>Explore Expressive</DialogTitle>
                    <DialogClose render={<Button size="icon" variant="standard" aria-label="Close navigation" />}>
                      <Icon name="close" />
                    </DialogClose>
                  </div>
                  <nav aria-label="Site" className="grid gap-1">{links}</nav>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>
      </header>
      {/* Below 480px the header is full, and only the landing page has snow. */}
      {pathname === "/" && <SnowToggle className="fixed right-4 bottom-4 z-30 bg-surface-container-high shadow-elevation-2 min-[480px]:hidden" />}
    </>
  );
}
