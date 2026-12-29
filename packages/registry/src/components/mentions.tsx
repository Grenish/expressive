"use client";

import * as React from "react";
import type { Button as BaseButton } from "@base-ui/react/button";
import { Popover } from "@base-ui/react/popover";
import { Button } from "@/registry/components/button";
import { PromptInputContext } from "@/registry/components/prompt-input";
import { FittedScroll, Glide, RowContent, headingClass, rowClass } from "@/registry/lib/search-list";
import { type SearchGroup, type SearchItem, type SearchItems, flatten, isGroup, rank } from "@/registry/lib/search-match";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Type "@" to bring a file, a person or a page into a prompt, or "/" to run a
 * command. Wrap the prompt's textarea:
 *
 *   <PromptInput onSubmit={send}>
 *     <Mentions sources={[{ trigger: "@", items: files }, { trigger: "/", items: commands }]} onMentionsChange={setContext}>
 *       <PromptInputTextarea />
 *     </Mentions>
 *     …
 *   </PromptInput>
 *
 * The text stays plain text ("Compare @checkout.tsx with…"), so copying, undo
 * and sending need nothing special. Mentions are found by reading it, and get a
 * tint drawn over the textarea.
 */

export interface MentionItem extends SearchItem {
  /** Runs this and takes the typed text away instead of inserting the label, for commands like /clear. */
  onSelect?: () => void;
}

export interface MentionSource {
  /** The character that opens the list. */
  trigger: string;
  /** What can be mentioned: a flat list, or groups with a heading each. */
  items: SearchItems<MentionItem>;
  /** Names the list for screen readers, e.g. "Files". */
  label?: string;
  /** Where the trigger counts: after any space, or only at the start of the text. "/" defaults to the start. */
  at?: "anywhere" | "start";
  /** Called as people type after the trigger, to load `items` from a server. */
  onQueryChange?: (query: string) => void;
  /** Match and sort `items` here. Turn it off when your server already does. */
  filter?: boolean;
  loading?: boolean;
}

/** A mention in the text, and where it is. */
export interface Mention {
  trigger: string;
  item: MentionItem;
  start: number;
  end: number;
}

const beforeTrigger = /[\s([{"'“‘]/;
const inWord = /[\p{L}\p{N}_]/u;

/** The mentions in a text, in order. The longest label wins, so "@Maya Chen" isn't mistaken for "@Maya". */
export function findMentions(text: string, sources: readonly MentionSource[]): Mention[] {
  const names = sources
    .flatMap(({ trigger, items, at = trigger === "/" ? "start" : "anywhere" }) =>
      // A command that runs leaves nothing behind to find.
      flatten(items).filter((item) => !item.onSelect).map((item) => ({ trigger, at, item, name: trigger + item.label })),
    )
    .sort((a, b) => b.name.length - a.name.length);
  const found: Mention[] = [];
  for (let i = 0; i < text.length; i++) {
    if (i > 0 && !beforeTrigger.test(text[i - 1]!)) continue;
    const match = names.find(({ name, at }) => text.startsWith(name, i) && (at === "anywhere" || i === 0) && !inWord.test(text[i + name.length] ?? ""));
    if (!match) continue;
    found.push({ trigger: match.trigger, item: match.item, start: i, end: i + match.name.length });
    i += match.name.length - 1;
  }
  return found;
}

/** The unfinished mention the caret is in: "@che|" is a query for "che". */
function findQuery(text: string, caret: number, sources: readonly MentionSource[]) {
  const line = text.lastIndexOf("\n", caret - 1) + 1;
  for (let i = caret - 1; i >= line && caret - i < 48; i--) {
    const source = sources.find(({ trigger }) => text.startsWith(trigger, i));
    if (!source || (i > 0 && !beforeTrigger.test(text[i - 1]!))) continue;
    if (i > 0 && (source.at ?? (source.trigger === "/" ? "start" : "anywhere")) === "start") return null;
    const query = text.slice(i + source.trigger.length, caret);
    return /^\s/.test(query) ? null : { source, query, start: i };
  }
  return null;
}

/** Replaces part of the text as if it were typed, so undo works and React hears about it. */
export function typeText(textarea: HTMLTextAreaElement, start: number, end: number, text: string) {
  textarea.focus();
  textarea.setSelectionRange(start, end);
  const done = text ? document.execCommand?.("insertText", false, text) : document.execCommand?.("delete");
  if (done) return;
  textarea.setRangeText(text, start, end, "end");
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

/** Everything that decides where a textarea breaks its lines. */
const copied = [
  "fontFamily", "fontSize", "fontWeight", "fontStyle", "fontStretch", "fontVariantNumeric", "fontFeatureSettings", "letterSpacing", "wordSpacing", "lineHeight",
  "textTransform", "textIndent", "textAlign", "direction", "tabSize", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
] as const;

export interface MentionsProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** One entry per trigger character. */
  sources: readonly MentionSource[];
  /** The mentions in the text whenever they change: send their files along with the prompt. */
  onMentionsChange?: (mentions: Mention[]) => void;
  /** The text, for a textarea outside a PromptInput that your code also changes. */
  value?: string;
  side?: "top" | "bottom";
  /** Announced when the list opens. */
  countLabel?: (count: number) => string;
  loadingText?: React.ReactNode;
  /** Mount the list inside a scoped theme or dialog. */
  portalContainer?: Popover.Portal.Props["container"];
  motion?: MotionProp;
  /** The textarea. */
  children: React.ReactNode;
}

export function Mentions({
  sources,
  onMentionsChange,
  value,
  side = "top",
  countLabel = (count) => `${count} ${count === 1 ? "suggestion" : "suggestions"}`,
  loadingText = "Searching…",
  portalContainer,
  motion,
  className,
  children,
  ...props
}: MentionsProps) {
  const prompt = React.useContext(PromptInputContext);
  const [typed, setTyped] = React.useState("");
  const text = value ?? prompt?.value ?? typed;

  const wrapper = React.useRef<HTMLDivElement>(null);
  const mirror = React.useRef<HTMLDivElement>(null);
  const marker = React.useRef<HTMLSpanElement>(null);
  const textarea = React.useRef<HTMLTextAreaElement | null>(null);
  const id = React.useId();

  // Results from a server come and go. What was listed once can still be mentioned.
  const [seen] = React.useState(() => new Map<string, Map<string, MentionItem>>());
  const known = sources.map((source) => {
    // Your own list is complete: a file taken out of it is no longer a mention.
    if (!source.onQueryChange) return source;
    const items = seen.get(source.trigger) ?? new Map<string, MentionItem>();
    seen.set(source.trigger, items);
    for (const item of flatten(source.items)) items.set(item.value, item);
    return { ...source, items: [...items.values()] };
  });
  const mentions = findMentions(text, known);

  const summary = mentions.map(({ trigger, item, start }) => `${start}${trigger}${item.value}`).join();
  const report = React.useRef(onMentionsChange);
  React.useEffect(() => {
    report.current = onMentionsChange;
  });
  const reported = React.useRef("");
  React.useEffect(() => {
    if (reported.current === summary) return;
    reported.current = summary;
    report.current?.(mentions);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `summary` stands for the mentions
  }, [summary]);

  /* ---------------------------------------------------------- the list -- */

  /** Where the caret is, while the textarea has focus and nothing is selected. */
  const [caret, setCaret] = React.useState<number | null>(null);
  /** Escape closes the list for this mention only: the place it starts. */
  const [dismissed, setDismissed] = React.useState<number | null>(null);
  const [active, setActive] = React.useState(0);

  const query = caret === null || caret > text.length ? null : findQuery(text, caret, sources);
  const matches = query ? (query.source.filter === false ? query.source.items : rank(query.source.items, query.query)) : [];
  const options = flatten(matches).filter((item) => !item.disabled);
  // A whole mention, and what's typed after it, needs no list. Unless it's also the start of a longer one.
  const whole = query && mentions.find(({ start, end }) => start === query.start && end <= caret!);
  const finished = whole && (query.source.filter === false || options.every((item) => item === whole.item));
  const loading = Boolean(query?.source.loading);
  const open = Boolean(query && !finished && query.start !== dismissed && (options.length || loading));
  const current = Math.min(active, options.length - 1);
  // While the list fades out it keeps showing what it had, where it was.
  const [anchor, setAnchor] = React.useState(0);
  if (query && query.start !== anchor) setAnchor(query.start);
  const now = { matches, options, current, loading, query: query?.query ?? "", label: query?.source.label ?? "Suggestions" };
  const last = React.useRef(now);
  React.useEffect(() => {
    if (open) last.current = now;
  });
  const listed = open ? now : last.current;

  const search = query && !finished ? `${query.source.trigger}${query.query}` : null;
  React.useEffect(() => {
    setActive(0);
    if (search === null) setDismissed(null);
    else query?.source.onQueryChange?.(query.query);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per query, not per new `sources`
  }, [search]);

  React.useEffect(() => {
    if (open) document.getElementById(`${id}-${current}`)?.scrollIntoView?.({ block: "nearest" });
  }, [open, current, id]);

  const pick = (item: MentionItem) => {
    if (!textarea.current || !query || caret === null) return;
    // The rest of a word the caret was in the middle of goes too.
    const rest = text.slice(caret).match(/^[\p{L}\p{N}_.-]*/u)?.[0].length ?? 0;
    const spaced = /^\s/.test(text.slice(caret + rest));
    typeText(textarea.current, query.start, caret + rest, item.onSelect ? "" : `${query.source.trigger}${item.label}${spaced ? "" : " "}`);
    item.onSelect?.();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const field = textarea.current;
    if (!field || event.target !== field || event.nativeEvent.isComposing || event.keyCode === 229) return;
    const plain = !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey;
    const handled = () => {
      event.preventDefault();
      // The prompt would send on Enter.
      event.stopPropagation();
    };
    if (open && plain) {
      if (event.key === "Escape") {
        handled();
        setDismissed(query!.start);
        return;
      }
      if (options.length && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
        handled();
        setActive((current + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
        return;
      }
      if (options.length && (event.key === "Enter" || event.key === "Tab")) {
        handled();
        pick(options[current]!);
        return;
      }
    }
    // Backspace takes a whole mention, not its last letter.
    if (event.key === "Backspace" && plain && field.selectionStart === field.selectionEnd) {
      const mention = mentions.find(({ end }) => end === field.selectionStart);
      if (!mention) return;
      handled();
      typeText(field, mention.start, mention.end, "");
    }
  };

  /* -------------------------------------------------------- the textarea -- */

  const track = () => {
    const field = textarea.current;
    if (!field) return;
    setTyped(field.value);
    setCaret(document.activeElement === field && field.selectionStart === field.selectionEnd ? field.selectionStart : null);
  };

  /** Lays the mirror over the textarea, line for line. */
  const measure = React.useCallback(() => {
    const [field, copy, frame] = [textarea.current, mirror.current, wrapper.current];
    if (!field || !copy || !frame) return;
    const style = getComputedStyle(field);
    const [box, own] = [frame.getBoundingClientRect(), field.getBoundingClientRect()];
    for (const property of copied) copy.style[property] = style[property];
    copy.style.left = `${own.left - box.left}px`;
    copy.style.top = `${own.top - box.top}px`;
    copy.style.height = `${field.offsetHeight}px`;
    // Without the scrollbar, which takes room from the text.
    copy.style.width = `${field.clientWidth + parseFloat(style.borderLeftWidth || "0") + parseFloat(style.borderRightWidth || "0")}px`;
    copy.scrollTop = field.scrollTop;
  }, []);

  React.useLayoutEffect(() => {
    const field = wrapper.current?.querySelector("textarea") ?? null;
    textarea.current = field;
    if (!field) return;
    setTyped(field.value);
    const follow = () => void (mirror.current!.scrollTop = field.scrollTop);
    field.addEventListener("scroll", follow, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
    observer?.observe(field);
    return () => {
      field.removeEventListener("scroll", follow);
      observer?.disconnect();
    };
  }, [measure]);

  // With every change: a growing field gets a scrollbar, and with dir="auto" the text decides its direction.
  React.useLayoutEffect(measure);

  // The textarea belongs to the child, so its ARIA is set from outside. It stays a
  // textbox: `combobox` isn't allowed on a <textarea>.
  React.useEffect(() => {
    const field = textarea.current;
    if (!field) return;
    const set = (name: string, content: string | null) => (content === null ? field.removeAttribute(name) : field.setAttribute(name, content));
    set("aria-autocomplete", "list");
    set("aria-haspopup", "listbox");
    set("aria-controls", open ? `${id}-list` : null);
    set("aria-activedescendant", open && options.length ? `${id}-${current}` : null);
  }, [open, options.length, current, id]);

  /* ------------------------------------------------------------ drawing -- */

  const parts: React.ReactNode[] = [];
  let end = 0;
  let marked = false;
  // The list hangs from the trigger, marked by an empty element.
  const mark = () => {
    parts.push(<span key="marker" ref={marker} />);
    marked = true;
  };
  const plain = (to: number) => {
    if (!marked && anchor >= end && anchor < to) {
      parts.push(text.slice(end, anchor));
      mark();
      end = anchor;
    }
    parts.push(text.slice(end, to));
    end = to;
  };
  mentions.forEach((mention, index) => {
    plain(mention.start);
    if (!marked && anchor < mention.end) mark();
    parts.push(
      <mark
        key={`${index}${mention.item.value}`}
        data-slot="mention"
        className={cn(
          // Reaches past the letters without moving them. The tint sweeps in from the start.
          "-mx-0.5 rounded-shape-extra-small box-decoration-clone px-0.5 text-transparent",
          "bg-transparent bg-linear-to-r from-primary/20 to-primary/20 bg-size-[100%_100%] bg-no-repeat transition-[background-size] spring-spatial-default starting:bg-size-[0%_100%] rtl:bg-right",
        )}
      >
        {text.slice(mention.start, mention.end)}
      </mark>,
    );
    end = mention.end;
  });
  plain(text.length);
  if (!marked) mark();

  const row = (item: MentionItem) => {
    const index = listed.options.indexOf(item);
    const highlighted = index !== -1 && index === listed.current;
    return (
      <div
        key={item.value}
        id={item.disabled ? undefined : `${id}-${index}`}
        role="option"
        aria-selected={highlighted}
        aria-disabled={item.disabled || undefined}
        data-slot="mention-option"
        data-highlighted={highlighted ? "" : undefined}
        data-disabled={item.disabled ? "" : undefined}
        onPointerMove={() => index !== -1 && !highlighted && setActive(index)}
        onClick={() => !item.disabled && pick(item)}
        className={cn(rowClass, "min-h-11 text-body-medium")}
      >
        <RowContent item={item} query={listed.query} />
      </div>
    );
  };

  return (
    <div
      ref={wrapper}
      data-slot="mentions"
      className={cn("relative", className)}
      {...props}
      onKeyDownCapture={onKeyDown}
      onInput={track}
      onSelect={track}
      onFocus={track}
      onBlur={() => setCaret(null)}
    >
      {children}
      <div ref={mirror} aria-hidden="true" data-slot="mentions-mirror" className="pointer-events-none absolute overflow-hidden border-transparent text-transparent wrap-break-word whitespace-pre-wrap select-none">
        {parts}
        {/* A last empty line only counts when something is on it. */}
        {"\u200b"}
      </div>
      <span role="status" className="sr-only">
        {open && options.length ? countLabel(options.length) : ""}
      </span>
      <Popover.Root
        open={open}
        onOpenChange={(next, { event }) => {
          if (!next && query && !wrapper.current?.contains(event.target as Node)) setDismissed(query.start);
        }}
      >
        <Popover.Portal container={portalContainer}>
          <Popover.Positioner
            anchor={marker}
            side={side}
            align="start"
            sideOffset={8}
            alignOffset={-12}
            collisionPadding={8}
            // Short of room, get shorter instead of moving beside the caret, over the text.
            collisionAvoidance={{ fallbackAxisSide: "none" }}
            className="z-50 outline-none"
          >
            <Popover.Popup
              id={`${id}-list`}
              role="listbox"
              aria-label={listed.label}
              aria-busy={loading || undefined}
              initialFocus={false}
              finalFocus={false}
              data-slot="mentions-list"
              data-motion={motion}
              // The textarea keeps the focus, and the caret its place.
              onMouseDown={(event) => event.preventDefault()}
              className={cn(
                "w-72 max-w-(--available-width) overflow-hidden rounded-shape-extra-large bg-surface-container text-on-surface shadow-elevation-3 outline-none",
                "origin-(--transform-origin) transition-[scale,opacity] spring-spatial-fast data-starting-style:scale-90 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0",
              )}
            >
              <FittedScroll className="max-h-[min(18rem,var(--available-height))]">
                <div className="p-2">
                  <div className="relative isolate flex flex-col">
                    <Glide />
                    {(listed.matches as ReadonlyArray<MentionItem | SearchGroup<MentionItem>>).map((entry) =>
                      isGroup(entry) ? (
                        <div key={entry.label} role="group" aria-label={entry.label} className="flex flex-col">
                          <span aria-hidden="true" className={headingClass}>{entry.label}</span>
                          {entry.items.map(row)}
                        </div>
                      ) : (
                        row(entry)
                      ),
                    )}
                    {listed.loading && !listed.options.length && <span className="px-3 py-2.5 text-body-medium text-on-surface-variant">{loadingText}</span>}
                  </div>
                </div>
              </FittedScroll>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

export interface MentionButtonProps extends Omit<BaseButton.Props, "className" | "onClick"> {
  /** The character it types, which opens the list. */
  trigger: string;
  /** Accessible name, e.g. "Mention a file". */
  label: string;
  /** An icon. Default: the character itself. */
  children?: React.ReactNode;
  motion?: MotionProp;
  className?: string;
}

/** Types the trigger for you, for people who don't know it and phones that hide it. Goes in the prompt's toolbar. */
export function MentionButton({ trigger, label, disabled, children, ...props }: MentionButtonProps) {
  const prompt = React.useContext(PromptInputContext);
  return (
    <Button
      data-slot="mention-button"
      size="icon"
      variant="standard"
      aria-label={label}
      disabled={disabled || prompt?.disabled}
      onClick={() => {
        const field = prompt?.textareaRef.current;
        if (!field) return;
        // Browsers put the caret of a field nobody has been in yet at the start. People expect the end.
        const at = field.selectionEnd || field.value.length;
        const before = field.value[at - 1];
        typeText(field, at, at, before && !/\s/.test(before) ? ` ${trigger}` : trigger);
      }}
      {...props}
    >
      {children ?? <span aria-hidden="true" className="text-title-medium">{trigger}</span>}
    </Button>
  );
}
