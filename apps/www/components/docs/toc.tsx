"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons";
import { cn } from "@/registry/lib/utils";

interface Item {
  id: string;
  text: string;
  level: 2 | 3;
}

/** The header offset (sticky header plus breathing room) at which a heading counts as "current". */
const OFFSET = 140;

/*
 * "On this page": built from the article's own H2/H3 headings (they already
 * carry slug ids), with the current section tracked while scrolling.
 */
export function OnThisPage() {
  const pathname = usePathname();
  const [items, setItems] = React.useState<Item[]>([]);
  const [active, setActive] = React.useState<string | null>(null);

  React.useEffect(() => {
    const article = document.querySelector("#content [data-pagefind-body]");
    const headings = article ? [...article.querySelectorAll<HTMLElement>("h2[id], h3[id]")] : [];
    setItems(
      headings.map((heading) => {
        const level = heading.tagName === "H3" ? 3 : 2;
        return {
          id: heading.id,
          // H2s end with a hidden "#" anchor glyph.
          text: (heading.textContent ?? "").replace(/#\s*$/, "").trim(),
          level,
        };
      }),
    );
    if (!headings.length) return;

    let frame = 0;
    const update = () => {
      let current = headings[0]!.id;
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top <= OFFSET) current = heading.id;
        else break;
      }
      // At the very bottom, the last section is current even if its heading never reached the offset.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = headings.at(-1)!.id;
      setActive(current);
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [pathname]);

  if (!items.length) return null;

  return (
    <nav aria-label="On this page" className="flex flex-col gap-2 rounded-shape-extra-large bg-surface-container-low p-3">
      <span className="px-3 pt-2 pb-1 text-title-small text-on-surface">On this page</span>
      <ul className="flex flex-col gap-0.5">
        {items.map((item) => {
          const current = active === item.id;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-current={current ? "location" : undefined}
                className={cn(
                  "state-layer focus-ring flex rounded-shape-full py-1.5 pe-3 text-body-medium transition-colors",
                  item.level === 3 ? "ps-7" : "ps-3",
                  current ? "bg-secondary-container font-medium text-on-secondary-container" : "text-on-surface-variant",
                )}
              >
                {item.text}
              </a>
            </li>
          );
        })}
      </ul>
      <a
        href="#"
        onClick={() => window.scrollTo({ top: 0 })}
        className="state-layer focus-ring flex items-center gap-1.5 self-start rounded-shape-full px-3 py-1.5 text-label-large text-on-surface-variant"
      >
        <Icon name="arrow" className="size-4 -rotate-90" />
        Back to top
      </a>
    </nav>
  );
}
