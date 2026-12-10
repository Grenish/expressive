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
 * carry slug ids). A thin rail with one indicator that rides the spatial
 * spring to the current section as you scroll.
 */
export function OnThisPage() {
  const pathname = usePathname();
  const [items, setItems] = React.useState<Item[]>([]);
  const [active, setActive] = React.useState<string | null>(null);
  const list = React.useRef<HTMLUListElement>(null);
  const [bar, setBar] = React.useState<{ top: number; height: number } | null>(null);

  React.useEffect(() => {
    const article = document.querySelector("#content [data-pagefind-body]");
    const headings = article ? [...article.querySelectorAll<HTMLElement>("h2[id], h3[id]")] : [];
    setItems(
      headings.map((heading) => ({
        id: heading.id,
        // H2s end with a hidden "#" anchor glyph.
        text: (heading.textContent ?? "").replace(/#\s*$/, "").trim(),
        level: heading.tagName === "H3" ? 3 : 2,
      })),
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

  // Measure the current link so the indicator can travel to it.
  React.useLayoutEffect(() => {
    const link = active ? list.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(active)}"]`) : null;
    setBar(link ? { top: link.offsetTop, height: link.offsetHeight } : null);
  }, [active, items]);

  if (!items.length) return null;

  return (
    <nav aria-label="On this page" className="flex flex-col gap-3">
      <span className="flex items-center gap-2 text-label-large text-on-surface">
        <Icon name="menu" className="size-4 text-on-surface-variant" />
        On this page
      </span>
      <ul ref={list} className="relative flex flex-col border-s border-outline-variant">
        <span
          aria-hidden="true"
          className={cn(
            "absolute -start-px top-0 w-0.5 rounded-shape-full bg-primary transition-[transform,height,opacity] spring-spatial-fast",
            bar ? "opacity-100" : "opacity-0",
          )}
          style={{ transform: `translateY(${bar?.top ?? 0}px)`, height: bar?.height ?? 0 }}
        />
        {items.map((item) => {
          const current = active === item.id;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                data-id={item.id}
                aria-current={current ? "location" : undefined}
                className={cn(
                  "focus-ring block rounded-shape-extra-small py-1 pe-2 text-body-small transition-colors hover:text-on-surface",
                  item.level === 3 ? "ps-7" : "ps-4",
                  current ? "font-medium text-primary" : "text-on-surface-variant",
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
        className="focus-ring mt-1 flex items-center gap-1.5 self-start rounded-shape-extra-small text-label-medium text-on-surface-variant hover:text-on-surface"
      >
        <Icon name="arrow" className="size-3.5 -rotate-90" />
        Back to top
      </a>
    </nav>
  );
}
