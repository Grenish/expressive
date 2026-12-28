"use client";

import * as React from "react";
import { Autocomplete } from "@base-ui/react/autocomplete";
import { Dialog } from "@base-ui/react/dialog";
import { FittedScroll, SearchList, listItems } from "@/registry/lib/search-list";
import { type SearchGroup, type SearchItem, type SearchItems, isGroup, rank } from "@/registry/lib/search-match";
import { Shortcut, useShortcut } from "@/registry/lib/shortcut";
import { useFluidEnter } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Every action and page of an app behind one shortcut: press ⌘K, type a few
 * letters, press Enter.
 *
 *   <CommandPalette
 *     items={[
 *       { value: "new", label: "New file", shortcut: "mod+n", onSelect: createFile },
 *       { value: "theme", label: "Change theme", items: [
 *         { value: "light", label: "Light", onSelect: () => setTheme("light") },
 *         { value: "dark", label: "Dark", onSelect: () => setTheme("dark") },
 *       ] },
 *     ]}
 *   />
 *
 * A command with `items` of its own opens another page of the palette.
 * Backspace in the empty field, or Escape, goes back. Typing on the first page
 * also searches those deeper commands, so "dark" is still one step away.
 */

export interface Command extends SearchItem {
  /** Runs the command. The palette closes, unless `keepOpen` is set. */
  onSelect?: () => void;
  /** Makes the row a link. */
  href?: string;
  /** Shown at the end of the row, like "mod+n". The palette doesn't listen for it: your app does, with `useShortcut`. */
  shortcut?: string;
  /** Opens another page with these commands instead of running. */
  items?: SearchItems<Command>;
  /** The field's placeholder on that page. */
  placeholder?: string;
  /** Leave the palette open, for commands people run several times. */
  keepOpen?: boolean;
}

export type CommandGroup = SearchGroup<Command>;

export interface CommandPaletteProps {
  /** The commands: a flat list, or groups with a heading each. */
  items: SearchItems<Command>;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Opens and closes the palette from anywhere on the page. `null` turns it off. */
  shortcut?: string | null;
  /** A button that opens it too. */
  trigger?: React.ReactElement;
  /** Accessible name of the palette. */
  label?: string;
  placeholder?: string;
  /** Called as people type, e.g. to load more commands. */
  onValueChange?: (query: string) => void;
  loading?: boolean;
  loadingText?: React.ReactNode;
  emptyText?: React.ReactNode;
  /** Names of the keys in the footer, and of the back button. */
  labels?: { move?: string; run?: string; back?: string; close?: string };
  motion?: MotionProp;
  className?: string;
}

/** A nested command, remembering which command it's under. */
type Found = Command & { path?: string };

/** The commands, with every nested one listed after its parent. */
function withNested(items: SearchItems<Command>): SearchItems<Found> {
  const deep = (command: Command, path?: string): Found[] => {
    const here: Found = path ? { ...command, path, keywords: [...(command.keywords ?? []), path] } : command;
    if (!command.items) return [here];
    const below = (command.items as ReadonlyArray<Command | CommandGroup>).flatMap((entry) => (isGroup<Command>(entry) ? entry.items : [entry]));
    return [here, ...below.flatMap((child) => deep(child, path ? `${path} › ${command.label}` : command.label))];
  };
  return (items as ReadonlyArray<Command | CommandGroup>).flatMap((entry): Array<Found | SearchGroup<Found>> =>
    isGroup<Command>(entry) ? [{ ...entry, items: entry.items.flatMap((command) => deep(command)) }] : deep(entry),
  ) as SearchItems<Found>;
}

function Icon({ d, className }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cn("size-5 shrink-0", className)}>
      <path d={d} />
    </svg>
  );
}

export function CommandPalette({
  items,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  shortcut = "mod+k",
  trigger,
  label = "Command palette",
  placeholder = "Type a command or search",
  onValueChange,
  loading = false,
  loadingText = "Loading…",
  emptyText = "No commands found",
  labels,
  motion,
  className,
}: CommandPaletteProps) {
  const { move = "Move", run = "Run", back = "Back", close = "Close" } = labels ?? {};
  const [openState, setOpenState] = React.useState(defaultOpen);
  const open = openProp ?? openState;
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };
  useShortcut(shortcut, () => setOpen(!open));

  const [query, setQueryState] = React.useState("");
  const setQuery = (next: string) => {
    setQueryState(next);
    onValueChange?.(next);
  };
  // The commands opened on the way here, outermost first. IDs, so the page follows changes to `items`.
  const [trail, setTrail] = React.useState<string[]>([]);
  const everything = React.useMemo(() => {
    const known = new Map<string, Command>();
    const visit = (list: SearchItems<Command>) => {
      for (const entry of list as ReadonlyArray<Command | CommandGroup>) {
        if (!isGroup<Command>(entry)) known.set(entry.value, entry);
        if (entry.items) visit(entry.items);
      }
    };
    visit(items);
    return known;
  }, [items]);
  const page = trail.length ? everything.get(trail.at(-1)!) : undefined;
  const commands = page?.items ?? items;
  const shown = React.useMemo<SearchItems<Found>>(() => (query.trim() ? rank(withNested(commands), query) : commands), [commands, query]);

  const input = React.useRef<HTMLInputElement>(null);
  const enter = useFluidEnter({ from: 0.7, motion });

  const goBack = () => {
    setTrail(trail.slice(0, -1));
    setQuery("");
    input.current?.focus();
  };

  const pick = (command: Command) => {
    if (command.items) {
      setTrail([...trail, command.value]);
      setQuery("");
      return;
    }
    if (!command.keepOpen) setOpen(false);
    command.onSelect?.();
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next, details) => {
        if (!next && details.reason === "escape-key" && trail.length) {
          details.cancel();
          goBack();
          return;
        }
        setOpen(next);
      }}
      // Start over next time, once it's out of sight.
      onOpenChangeComplete={(next) => {
        if (next) return;
        setTrail([]);
        setQuery("");
      }}
    >
      {trigger && <Dialog.Trigger render={trigger} />}
      <Dialog.Portal>
        <Dialog.Backdrop
          data-slot="command-palette-backdrop"
          data-motion={motion}
          className="fixed inset-0 z-50 bg-scrim/32 transition-opacity spring-effects-default data-starting-style:opacity-0 data-ending-style:opacity-0"
        />
        {/* Hangs from the top, so the field stays put while the list below it grows and shrinks. */}
        <Dialog.Viewport className="fixed inset-0 z-50 flex items-start justify-center overflow-hidden px-2 pt-[max(0.5rem,12dvh)] pb-2 max-sm:pt-2">
          <Dialog.Popup
            ref={enter}
            data-slot="command-palette"
            data-motion={motion}
            aria-label={label}
            initialFocus={input}
            className={cn(
              "flex max-h-full w-full max-w-160 origin-top flex-col rounded-[calc(var(--ex-shape-corner-extra-large)+0.5rem)] bg-surface-container-low text-on-surface shadow-elevation-3 outline-none",
              "[transition:transform_var(--ex-spring-spatial-default-duration)_var(--ex-spring-spatial-default-easing),translate_var(--ex-spring-spatial-default-duration)_var(--ex-spring-spatial-default-easing),scale_var(--ex-spring-spatial-default-duration)_var(--ex-spring-spatial-default-easing),opacity_var(--ex-spring-effects-default-duration)_var(--ex-spring-effects-default-easing)]",
              "data-starting-style:-translate-y-4 data-starting-style:scale-90 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0",
              "fluid:[transition:opacity_var(--ex-spring-effects-default-duration)_var(--ex-spring-effects-default-easing)] fluid:data-starting-style:translate-none fluid:data-starting-style:scale-100",
              className,
            )}
          >
            <Autocomplete.Root
              inline
              open
              items={listItems(shown)}
              // Matching and sorting happen here, so Base UI shows what it's given.
              mode="none"
              value={query}
              onValueChange={(next, { reason }) => reason !== "item-press" && setQuery(next)}
              itemToStringValue={(command) => command.label}
              autoHighlight="always"
              keepHighlight
            >
              <div className="p-2">
                <Autocomplete.InputGroup className="flex h-14 cursor-text items-center gap-3 rounded-pill bg-surface-container-highest ps-4 pe-2 [--ex-control-height:3.5rem]">
                  {page ? (
                    <button
                      key={page.value}
                      type="button"
                      data-slot="command-palette-page"
                      aria-label={`${back}: ${page.label}`}
                      onClick={goBack}
                      className="state-layer focus-ring -ms-2 flex h-10 max-w-40 shrink-0 animate-pop cursor-pointer items-center gap-1.5 rounded-pill bg-secondary-container ps-2.5 pe-4 text-label-large text-on-secondary-container [--ex-control-height:2.5rem]"
                    >
                      <Icon d="M19 12H5m6-6-6 6 6 6" className="rtl:-scale-x-100" />
                      <span className="truncate">{page.label}</span>
                    </button>
                  ) : (
                    <Icon d="m20 20-4.6-4.6M17.5 10.75a6.75 6.75 0 1 1-13.5 0 6.75 6.75 0 0 1 13.5 0Z" className="size-6 text-on-surface-variant" />
                  )}
                  <Autocomplete.Input
                    ref={input}
                    // Focus on mount: iOS only opens its keyboard while the tap is still being handled.
                    autoFocus
                    aria-label={page ? `${label}: ${page.label}` : label}
                    placeholder={page?.placeholder ?? (page ? "" : placeholder)}
                    enterKeyHint="go"
                    autoCapitalize="none"
                    onKeyDown={(event) => {
                      if (event.key !== "Backspace" || query || !page) return;
                      event.preventDefault();
                      goBack();
                    }}
                    className="h-full min-w-0 flex-1 truncate bg-transparent text-body-large caret-primary outline-none placeholder:text-on-surface-variant"
                  />
                  {loading && <Icon d="M12 3a9 9 0 0 1 9 9" className="me-1 text-primary motion-safe:animate-spin" />}
                  <Dialog.Close aria-label={close} className="state-layer focus-ring flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-on-surface-variant">
                    <Icon d="M18 6 6 18M6 6l12 12" />
                  </Dialog.Close>
                </Autocomplete.InputGroup>
              </div>
              <FittedScroll className="max-h-[min(26rem,60dvh)]">
                {/* Each page slides in a little from the side it lies on. */}
                <div
                  key={trail.join("/")}
                  className={cn("px-2 pb-2", page && "transition-[translate,opacity] spring-spatial-fast starting:translate-x-6 starting:opacity-0 rtl:starting:-translate-x-6")}
                >
                  <Autocomplete.Empty data-slot="command-palette-empty" className="px-3 py-3 text-body-medium text-on-surface-variant empty:p-0">
                    {loading ? loadingText : emptyText}
                  </Autocomplete.Empty>
                  <SearchList<Found>
                    query={query}
                    onPick={pick}
                    href={(command) => command.href}
                    path={(command) => command.path}
                    trailing={(command) =>
                      command.items ? (
                        <Icon d="m9 6 6 6-6 6" className="rtl:-scale-x-100" />
                      ) : command.shortcut ? (
                        <Shortcut keys={command.shortcut} className="in-data-highlighted:text-on-secondary-container" />
                      ) : undefined
                    }
                  />
                </div>
              </FittedScroll>
              <div aria-hidden="true" data-slot="command-palette-keys" className="flex items-center gap-4 px-5 pt-2 pb-4 text-label-medium text-on-surface-variant pointer-coarse:hidden">
                <span className="flex items-center gap-1.5">
                  <Shortcut keys="arrowup" />
                  <Shortcut keys="arrowdown" />
                  {move}
                </span>
                <span className="flex items-center gap-1.5">
                  <Shortcut keys="enter" />
                  {run}
                </span>
                <span className="ms-auto flex items-center gap-1.5">
                  <Shortcut keys="escape" />
                  {page ? back : close}
                </span>
              </div>
            </Autocomplete.Root>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
