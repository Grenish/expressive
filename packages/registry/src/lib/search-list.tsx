"use client";

import * as React from "react";
import { Autocomplete } from "@base-ui/react/autocomplete";
import { ScrollArea } from "@/registry/components/scroll-area";
import { type SearchGroup, type SearchItem, type SearchItems, isGroup, matchRanges } from "@/registry/lib/search-match";
import { cn } from "@/registry/lib/utils";

/*
 * The list under a search field, shared by Search, Command palette and Mentions.
 * One highlight belongs to the whole list and slides to the active row, and the
 * list springs to its new height as the results change.
 */

/** Classes for a row. Whoever draws it sets `data-highlighted` on the active one. */
export const rowClass = cn(
  "relative flex min-h-12 shrink-0 cursor-pointer select-none scroll-my-10 items-center gap-3 rounded-shape-large px-3 py-2 text-body-large text-on-surface outline-none",
  "transition-colors spring-effects-fast data-highlighted:text-on-secondary-container",
  "data-disabled:cursor-default data-disabled:opacity-(--ex-disabled-content)",
);

/** Classes for a group's heading. */
export const headingClass = "px-3 pt-3 pb-1 text-label-medium text-on-surface-variant select-none";

/** The label with the letters that matched in bold. */
export function Matched({ label, query }: { label: string; query: string }) {
  const parts: React.ReactNode[] = [];
  let end = 0;
  for (const [from, to] of matchRanges(label, query)) {
    parts.push(label.slice(end, from), <b key={from} className="font-bold">{label.slice(from, to)}</b>);
    end = to;
  }
  return <>{parts}{label.slice(end)}</>;
}

/** What a row shows: icon, label, a second line and something at the end. */
export function RowContent({ item, query, path, trailing }: { item: SearchItem; query: string; path?: string; trailing?: React.ReactNode }) {
  const end = trailing ?? item.trailing;
  return (
    <>
      {item.icon && (
        <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center text-on-surface-variant in-data-highlighted:text-on-secondary-container [&_svg]:size-5 [&>[data-slot=avatar]]:size-6 [&>[data-slot=avatar]]:text-[0.625rem]">
          {item.icon}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">
          {path && <span className="text-on-surface-variant">{path} › </span>}
          <Matched label={item.label} query={query} />
        </span>
        {item.supportingText && <span className="truncate text-body-small text-on-surface-variant">{item.supportingText}</span>}
      </span>
      {end && <span className="flex shrink-0 items-center gap-1 text-label-medium text-on-surface-variant [&_svg]:size-5">{end}</span>}
    </>
  );
}

/**
 * The highlight behind the rows. Put it in a `relative isolate` element with
 * them: it finds the row marked `data-highlighted` and glides there.
 */
export function Glide() {
  const ref = React.useRef<HTMLSpanElement>(null);
  React.useLayoutEffect(() => {
    const glide = ref.current;
    const list = glide?.parentElement;
    if (!glide || !list) return;
    const place = () => {
      const row = list.querySelector<HTMLElement>("[data-highlighted]");
      if (!row) {
        delete glide.dataset.shown;
        return;
      }
      // The first row to light up does so in place. From then on it travels.
      const appears = !("shown" in glide.dataset);
      if (appears) glide.style.transition = "none";
      glide.style.translate = `0 ${row.offsetTop}px`;
      glide.style.height = `${row.offsetHeight}px`;
      if (appears) {
        void glide.offsetHeight;
        glide.style.transition = "";
      }
      glide.dataset.shown = "";
    };
    place();
    if (typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(place);
    observer.observe(list, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-highlighted"] });
    return () => observer.disconnect();
  }, []);
  return (
    <span
      ref={ref}
      aria-hidden="true"
      data-slot="search-glide"
      className="pointer-events-none absolute inset-x-0 top-0 -z-1 rounded-shape-large bg-secondary-container opacity-0 transition-[translate,height,opacity] spring-spatial-fast data-shown:opacity-100"
    />
  );
}

/** Base UI lets scrolling content grow wider than its box. Rows stay inside theirs, so long labels end in "…". */
export const fitsWidth = "[&_[data-slot=scroll-area-content]]:min-w-0!";

/** Scrolls when it has to, and springs to the height of what's inside when that changes. */
export function FittedScroll({ className, children, ...props }: { className?: string; children: React.ReactNode }) {
  const content = React.useRef<HTMLDivElement>(null);
  const [height, setHeight] = React.useState<number>();
  React.useLayoutEffect(() => {
    const element = content.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setHeight(element.offsetHeight));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <ScrollArea fade contentRef={content} className={cn("transition-[height] spring-spatial-fast", fitsWidth, className)} style={{ height }} {...props}>
      {children}
    </ScrollArea>
  );
}

export interface SearchListProps<Item extends SearchItem> {
  query: string;
  onPick: (item: Item, event: React.MouseEvent) => void;
  /** A row that goes somewhere is a real link. */
  href?: (item: Item) => string | undefined;
  /** Shown before the label, for an item from deeper down. */
  path?: (item: Item) => string | undefined;
  trailing?: (item: Item) => React.ReactNode;
}

/** The rows of an `<Autocomplete.Root>`. */
export function SearchList<Item extends SearchItem>({ query, onPick, href, path, trailing }: SearchListProps<Item>) {
  const row = (item: Item) => {
    const link = href?.(item);
    return (
      <Autocomplete.Item
        key={item.value}
        value={item}
        disabled={item.disabled}
        data-slot="search-item"
        // eslint-disable-next-line jsx-a11y/anchor-has-content -- Base UI fills it
        render={link && !item.disabled ? <a href={link} tabIndex={-1} /> : undefined}
        onClick={(event) => !item.disabled && onPick(item, event)}
        className={rowClass}
      >
        <RowContent item={item} query={query} path={path?.(item)} trailing={trailing?.(item)} />
      </Autocomplete.Item>
    );
  };
  return (
    <div className="relative isolate">
      <Glide />
      <Autocomplete.List data-slot="search-list" className="flex flex-col outline-none">
        {(entry: Item | SearchGroup<Item>) =>
          isGroup(entry) ? (
            <Autocomplete.Group key={entry.label} items={entry.items} data-slot="search-group" className="flex flex-col [&:first-child>:first-child]:pt-1">
              <Autocomplete.GroupLabel className={headingClass}>{entry.label}</Autocomplete.GroupLabel>
              <Autocomplete.Collection>{row}</Autocomplete.Collection>
            </Autocomplete.Group>
          ) : (
            row(entry)
          )
        }
      </Autocomplete.List>
    </div>
  );
}

/** Base UI's types want its own shape of groups; ours is the same one. */
export const listItems = <Item extends SearchItem>(items: SearchItems<Item>) => items as readonly Item[];
