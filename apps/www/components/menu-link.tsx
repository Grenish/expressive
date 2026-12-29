"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

/** Long enough that a pointer on its way somewhere else loads nothing, in ms. */
const REST = 100;
/** Pages already asked for, by any link. */
const requested = new Set<string>();

/**
 * A link in a menu that's on every page. Next.js loads a page as soon as a link to it is on screen, so every visit
 * would load the whole menu. This one loads its page once a mouse or the keyboard focus rests on it. Touch has no such
 * moment: the page loads on the tap.
 */
export function MenuLink({ href, ...props }: { href: string; className?: string; children: React.ReactNode; "aria-current"?: "page" }) {
  const router = useRouter();
  const pathname = usePathname();
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const stop = () => clearTimeout(timer.current);
  const start = () => {
    stop();
    if (href === pathname || requested.has(href)) return;
    timer.current = setTimeout(() => {
      requested.add(href);
      router.prefetch(href);
    }, REST);
  };
  React.useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <Link
      href={href}
      prefetch={false}
      onPointerEnter={(event) => event.pointerType === "mouse" && start()}
      onPointerLeave={stop}
      onFocus={(event) => event.currentTarget.matches(":focus-visible") && start()}
      onBlur={stop}
      onClick={stop}
      {...props}
    />
  );
}
