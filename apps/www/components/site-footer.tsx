import { GITHUB_URL, NPM_URL } from "@/lib/links";
import { MenuLink } from "@/components/menu-link";
import { Sprig } from "@/components/season/sprig";
import { cn } from "@/registry/lib/utils";

const link = "focus-ring rounded-shape-extra-small hover:text-on-surface";

export function SiteFooter({ className }: { className?: string }) {
  return (
    <footer className={cn("flex flex-wrap items-center justify-between gap-4 py-8 text-body-small text-on-surface-variant", className)}>
      <span><Sprig className="me-2 inline-block h-3 w-[1.125rem] align-baseline" />Expressive is MIT licensed. Inspired by Material 3 Expressive; not affiliated with Google.</span>
      <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
        <MenuLink className={link} href="/docs">
          Docs
        </MenuLink>
        <MenuLink className={link} href="/docs/components/button">
          Components
        </MenuLink>
        <MenuLink className={link} href="/blocks">
          Blocks
        </MenuLink>
        <MenuLink className={link} href="/docs/changelog">
          Changelog
        </MenuLink>
        <a className={link} href="/llms.txt">
          llms.txt
        </a>
        <a className={link} href={GITHUB_URL}>
          GitHub
        </a>
        <a className={link} href={NPM_URL}>
          npm
        </a>
      </nav>
    </footer>
  );
}
