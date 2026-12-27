"use client";

import * as React from "react";
import { Autocomplete } from "@base-ui/react/autocomplete";
import { Dialog } from "@base-ui/react/dialog";
import { ScrollArea } from "@/registry/components/scroll-area";
import { FittedScroll, SearchList, fitsWidth, listItems } from "@/registry/lib/search-list";
import { type SearchItem as BaseItem, type SearchItems, flatten, rank } from "@/registry/lib/search-match";
import { Shortcut, useShortcut } from "@/registry/lib/shortcut";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * M3 Expressive search: a bar that opens into a view with results.
 *
 *   <Search label="Search mail" items={messages} suggestions={recent} onSearch={showResults} />
 *
 * On larger screens the view hangs under the bar, a small gap away, and the
 * corners where the two meet tighten so they read as one. On phones the bar
 * grows into a full-screen view. Base UI's Autocomplete owns the keyboard, the
 * highlight and the ARIA wiring.
 */

export interface SearchItem extends BaseItem {
  /** Makes the row a link. Picking it goes there and leaves the text alone. */
  href?: string;
  /** Called when the row is picked. Call `event.preventDefault()` to use your router instead of `href`. */
  onSelect?: (event: React.MouseEvent) => void;
}

export interface SearchProps {
  /** Accessible name, e.g. "Search mail". Also the placeholder, unless you set one. */
  label: string;
  /** What to search: a flat list, or groups with a heading each. */
  items?: SearchItems<SearchItem>;
  /** Shown before anything is typed: recent searches, popular pages. */
  suggestions?: SearchItems<SearchItem>;
  value?: string;
  defaultValue?: string;
  onValueChange?: (query: string) => void;
  /** A row was picked. */
  onSelect?: (item: SearchItem) => void;
  /** Enter was pressed with no row highlighted: show a page of results. */
  onSearch?: (query: string) => void;
  /** Match and sort `items` here. Turn it off when your server already does. */
  filter?: boolean;
  /** Highlight the best match while typing, so Enter opens it. */
  autoHighlight?: boolean;
  loading?: boolean;
  /** Shown while loading with nothing to list. */
  loadingText?: React.ReactNode;
  /** Shown when nothing matches. */
  emptyText?: React.ReactNode;
  /** `auto` is a full-screen view on phones and a docked one elsewhere. */
  view?: "auto" | "docked" | "fullscreen";
  size?: "sm" | "md";
  placeholder?: string;
  /** Replaces the magnifying glass. */
  leadingIcon?: React.ReactNode;
  /** At the end of the bar: an avatar, a voice button. */
  trailing?: React.ReactNode;
  /** Keys that focus the bar from anywhere on the page, like "/" or "mod+k". Shown as a hint. */
  shortcut?: string;
  /** Above the results in the open view: filter chips, for example. */
  children?: React.ReactNode;
  name?: string;
  disabled?: boolean;
  clearLabel?: string;
  /** Names the back button of the full-screen view. */
  backLabel?: string;
  /** Mount the results inside a scoped theme or dialog. */
  portalContainer?: Autocomplete.Portal.Props["container"];
  motion?: MotionProp;
  className?: string;
}

/** M3 calls windows under 600px compact. */
const COMPACT = "(max-width: 599.98px)";

function useCompact() {
  return React.useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia?.(COMPACT);
      media?.addEventListener("change", onChange);
      return () => media?.removeEventListener("change", onChange);
    },
    () => window.matchMedia?.(COMPACT).matches ?? false,
    () => false,
  );
}

const iconButton =
  "state-layer focus-ring flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-on-surface-variant after:absolute after:-inset-1";

function Icon({ d, className }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cn("size-6 shrink-0", className)}>
      <path d={d} />
    </svg>
  );
}

const glass = "m20 20-4.6-4.6M17.5 10.75a6.75 6.75 0 1 1-13.5 0 6.75 6.75 0 0 1 13.5 0Z";

function Spinner() {
  return <Icon d="M12 3a9 9 0 0 1 9 9" className="mx-2 size-5 text-primary motion-safe:animate-spin" />;
}

export function Search({
  label,
  items = [],
  suggestions,
  value,
  defaultValue = "",
  onValueChange,
  onSelect,
  onSearch,
  filter = true,
  autoHighlight = false,
  loading = false,
  loadingText = "Searching…",
  emptyText = "No results",
  view = "auto",
  size = "md",
  placeholder = label,
  leadingIcon,
  trailing,
  shortcut,
  children,
  name,
  disabled = false,
  clearLabel = "Clear search",
  backLabel = "Close search",
  portalContainer,
  motion,
  className,
}: SearchProps) {
  const [typed, setTyped] = React.useState(defaultValue);
  const query = value ?? typed;
  const setQuery = (next: string) => {
    setTyped(next);
    onValueChange?.(next);
  };

  const compact = useCompact();
  const fullscreen = view === "fullscreen" || (view === "auto" && compact);
  const [open, setOpen] = React.useState(false);
  const input = React.useRef<HTMLInputElement>(null);
  const bar = React.useRef<HTMLDivElement>(null);
  const highlighted = React.useRef(false);

  useShortcut(disabled ? undefined : shortcut, () => {
    if (fullscreen) return openFullscreen();
    input.current?.focus();
    input.current?.select();
    setOpen(true);
  });

  const blank = !query.trim();
  const shown = React.useMemo(
    () => (blank ? (suggestions ?? items) : filter ? rank(items, query) : items),
    [blank, suggestions, items, filter, query],
  );
  // Before typing, a view with nothing in it stays closed.
  const worthOpening = !blank || flatten(shown).length > 0 || Boolean(children);

  const pick = (item: SearchItem, event: React.MouseEvent) => {
    item.onSelect?.(event);
    onSelect?.(item);
    if (!item.href) setQuery(item.label);
    setOpen(false);
  };

  // Where the full-screen view grows from.
  const [from, setFrom] = React.useState<React.CSSProperties>();
  function openFullscreen() {
    const box = bar.current?.getBoundingClientRect();
    if (box) {
      setFrom({
        "--search-top": `${box.top}px`,
        "--search-bottom": `${window.innerHeight - box.bottom}px`,
        "--search-left": `${box.left}px`,
        "--search-right": `${document.documentElement.clientWidth - box.right}px`,
      } as React.CSSProperties);
    }
    setOpen(true);
  }

  const root = {
    items: listItems(shown),
    // Matching, sorting and picking happen here, so Base UI shows what it's given.
    mode: "none" as const,
    value: query,
    onValueChange: (next: string, { reason }: Autocomplete.Root.ChangeEventDetails) => reason !== "item-press" && setQuery(next),
    itemToStringValue: (item: SearchItem) => item.label,
    autoHighlight: autoHighlight && !blank,
    onItemHighlighted: (item: SearchItem | undefined) => void (highlighted.current = item !== undefined),
    disabled,
  };

  const field = (props?: Autocomplete.Input.Props) => (
    <Autocomplete.Input
      ref={input}
      data-slot="search-input"
      aria-label={label}
      placeholder={placeholder}
      enterKeyHint="search"
      autoCapitalize="none"
      onKeyDown={(event) => {
        if (event.key !== "Enter" || event.nativeEvent.isComposing || highlighted.current || !onSearch) return;
        event.preventDefault();
        onSearch(query);
        setOpen(false);
      }}
      className={cn(
        "h-full min-w-0 flex-1 truncate bg-transparent text-on-surface caret-primary outline-none placeholder:text-on-surface-variant",
        size === "sm" ? "text-body-medium" : "text-body-large",
      )}
      {...props}
    />
  );

  const clear = query && (
    <button
      type="button"
      data-slot="search-clear"
      aria-label={clearLabel}
      // Keeps the focus, and with it the phone's keyboard, in the field.
      onPointerDown={(event) => event.preventDefault()}
      onClick={() => {
        setQuery("");
        input.current?.focus();
      }}
      className={cn(iconButton, "animate-pop", size === "sm" && "size-8")}
    >
      <Icon d="M18 6 6 18M6 6l12 12" className="size-5" />
    </button>
  );

  const list = (
    <>
      <Autocomplete.Empty data-slot="search-empty" className="px-3 py-3 text-body-medium text-on-surface-variant empty:p-0">
        {blank ? null : loading ? loadingText : emptyText}
      </Autocomplete.Empty>
      <SearchList<SearchItem> query={query} onPick={pick} href={(item) => item.href} />
    </>
  );

  const leading = (
    <span aria-hidden="true" className={cn("flex shrink-0 items-center justify-center text-on-surface-variant", size === "sm" ? "w-6 [&_svg]:size-5" : "w-6 [&_svg]:size-6")}>
      {leadingIcon ?? <Icon d={glass} />}
    </span>
  );

  const barClass = cn(
    "relative flex w-full min-w-0 items-center rounded-pill bg-surface-container-high text-on-surface",
    size === "sm" ? "h-10 gap-2 ps-3 pe-1 [--ex-control-height:2.5rem]" : "h-14 gap-3 ps-5 pe-2 [--ex-control-height:3.5rem]",
    disabled && "pointer-events-none opacity-(--ex-disabled-content)",
  );
  const hint = shortcut && !query && <Shortcut keys={shortcut} className="me-2 pointer-coarse:hidden" />;

  if (fullscreen) {
    return (
      <Dialog.Root open={open} onOpenChange={(next) => (next ? openFullscreen() : setOpen(false))}>
        <div role="search" ref={bar} data-slot="search" data-view="fullscreen" data-motion={motion} className={cn(barClass, className)}>
          {leading}
          {/* The whole bar is the button; the avatar or voice button at its end stays its own. */}
          <Dialog.Trigger
            data-slot="search-trigger"
            disabled={disabled}
            aria-label={query ? `${label}: ${query}` : label}
            className={cn(
              "h-full min-w-0 flex-1 cursor-pointer truncate text-start outline-none",
              "after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:[outline:var(--ex-focus-ring-width)_solid_var(--ex-focus-ring-color)]",
              size === "sm" ? "text-body-medium" : "text-body-large",
              !query && "text-on-surface-variant",
            )}
          >
            {query || placeholder}
          </Dialog.Trigger>
          <span className="relative z-1 flex items-center">
            {hint}
            {clear}
            {trailing}
          </span>
        </div>
        {name && <input type="hidden" name={name} value={query} disabled={disabled} />}
        <Dialog.Portal container={portalContainer}>
          <Dialog.Popup
            data-slot="search-view"
            data-motion={motion}
            initialFocus={input}
            aria-label={label}
            style={from}
            className={cn(
              "group/view fixed inset-0 z-50 flex flex-col bg-surface-container-low text-on-surface outline-none",
              // Opens from the bar's own outline, and closes back into it without a bounce, which would shut it completely.
              "[clip-path:inset(0_0_0_0_round_0px)] transition-[clip-path] spring-spatial-default",
              "data-starting-style:[clip-path:inset(var(--search-top)_var(--search-right)_var(--search-bottom)_var(--search-left)_round_1.75rem)]",
              "data-ending-style:[clip-path:inset(var(--search-top)_var(--search-right)_var(--search-bottom)_var(--search-left)_round_1.75rem)] data-ending-style:spring-effects-default",
            )}
          >
            <Autocomplete.Root {...root} inline open>
              {/*
                * The bar starts where it was and the results travel under it. All of it moves on padding, in
                * step with the clip above: a transform runs on another thread and drifts away from the edge.
                */}
              <div
                className={cn(
                  "flex min-h-0 flex-1 flex-col px-2 pt-[max(0.5rem,env(safe-area-inset-top))] transition-[padding] spring-spatial-default group-data-ending-style/view:spring-effects-default",
                  "group-data-starting-style/view:pt-(--search-top) group-data-starting-style/view:pr-(--search-right) group-data-starting-style/view:pl-(--search-left)",
                  "group-data-ending-style/view:pt-(--search-top) group-data-ending-style/view:pr-(--search-right) group-data-ending-style/view:pl-(--search-left)",
                )}
              >
                <Autocomplete.InputGroup className="mx-auto flex h-14 w-full max-w-180 shrink-0 items-center gap-1 rounded-pill bg-surface-container-highest px-2 [--ex-control-height:3.5rem]">
                  <Dialog.Close aria-label={backLabel} className={iconButton}>
                    <Icon d="M19 12H5m6-6-6 6 6 6" className="rtl:-scale-x-100" />
                  </Dialog.Close>
                  {/* Focus on mount: iOS only opens its keyboard while the tap is still being handled. */}
                  {field({ autoFocus: true })}
                  {loading && <Spinner />}
                  {clear}
                </Autocomplete.InputGroup>
                <ScrollArea className={cn("-mx-2 mt-2 flex-1 transition-opacity spring-effects-default group-data-ending-style/view:opacity-0 group-data-starting-style/view:opacity-0", fitsWidth)}>
                  <div className="mx-auto max-w-184 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
                    {children && <div className="px-2 py-2">{children}</div>}
                    {list}
                  </div>
                </ScrollArea>
              </div>
            </Autocomplete.Root>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }

  return (
    <Autocomplete.Root {...root} name={name} openOnInputClick open={open && worthOpening} onOpenChange={setOpen}>
      <div role="search" ref={bar} data-slot="search" data-view="docked" data-motion={motion} className={cn("w-full min-w-0", className)}>
        <Autocomplete.InputGroup
          data-slot="search-bar"
          className={cn(
            barClass,
            "cursor-text transition-[border-radius,background-color,box-shadow] spring-spatial-fast hover:bg-surface-container-highest data-popup-open:bg-surface-container-high",
            // Bar and results float as one: each is clipped so its shadow stays out of the gap between them.
            "data-popup-open:shadow-elevation-2! data-popup-open:data-[popup-side=bottom]:[clip-path:inset(-2rem_-2rem_0)] data-popup-open:data-[popup-side=top]:[clip-path:inset(0_-2rem_-2rem)]",
            // Where they meet, both corners tighten.
            "data-popup-open:data-[popup-side=bottom]:rounded-b-shape-extra-small data-popup-open:data-[popup-side=top]:rounded-t-shape-extra-small",
            "has-[[data-slot=search-input]:focus-visible]:shadow-[inset_0_0_0_2px_var(--ex-color-primary)]",
          )}
        >
          {leading}
          {field()}
          {loading && <Spinner />}
          {hint}
          {clear}
          {trailing}
        </Autocomplete.InputGroup>
      </div>
      <Autocomplete.Portal container={portalContainer}>
        <Autocomplete.Positioner sideOffset={2} align="start" collisionPadding={8} className="z-50 outline-none">
          <Autocomplete.Popup
            data-slot="search-view"
            data-motion={motion}
            className={cn(
              "flex w-(--anchor-width) max-w-(--available-width) flex-col overflow-hidden rounded-shape-extra-large bg-surface-container-high text-on-surface shadow-elevation-2 outline-none",
              "data-[side=bottom]:rounded-t-shape-extra-small data-[side=bottom]:[clip-path:inset(0_-2rem_-2rem)]",
              "data-[side=top]:rounded-b-shape-extra-small data-[side=top]:[clip-path:inset(-2rem_-2rem_0)]",
              "origin-(--transform-origin) transition-[scale,opacity] spring-spatial-fast",
              "data-starting-style:scale-y-75 data-starting-style:opacity-0 data-ending-style:scale-y-95 data-ending-style:opacity-0",
            )}
          >
            {children && <div className="px-4 pt-3 pb-1">{children}</div>}
            <FittedScroll className="max-h-[min(28rem,var(--available-height))]">
              <div className="p-2">{list}</div>
            </FittedScroll>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}
