"use client";

import * as React from "react";
import { ScrollArea } from "@/registry/components/scroll-area";
import { Button } from "@/registry/components/button";
import { Ripple } from "@/registry/components/ripple";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { useComposedRef, useFluidPress } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Conversation: the scrolling log of a chat. It sticks to the bottom while a
 * reply streams in, lets go as soon as the reader scrolls up, and offers a
 * button back down to the latest message.
 *
 *   <Conversation status={status}>
 *     <ConversationContent>
 *       {messages.map((m) => <Message key={m.id} from={m.role}>…</Message>)}
 *     </ConversationContent>
 *     <ConversationScrollButton />
 *   </Conversation>
 *
 * `status` uses the AI SDK's chat statuses ("submitted" | "streaming" |
 * "ready" | "error"). It drives one polite announcement per change ("Thinking",
 * "Responding", "Response ready") instead of reading out every streamed token;
 * screen reader users then move into the log to read the reply.
 */

export type ChatStatus = "submitted" | "streaming" | "ready" | "error";

export interface ConversationLabels {
  /** Accessible name of the log. */
  log?: string;
  submitted?: string;
  streaming?: string;
  ready?: string;
  error?: string;
}

const defaultLabels: Required<ConversationLabels> = {
  log: "Conversation",
  submitted: "Thinking",
  streaming: "Responding",
  ready: "Response ready",
  error: "Something went wrong",
};

interface ConversationContextValue {
  atBottom: boolean;
  scrollToBottom: (behavior?: ScrollBehavior) => void;
}

const ConversationContext = React.createContext<ConversationContextValue | null>(null);

/** Read the scroll state from inside a <Conversation>, e.g. for a custom scroll button. */
export function useConversation() {
  const context = React.useContext(ConversationContext);
  if (!context) throw new Error("useConversation must be used inside <Conversation>.");
  return context;
}

export interface ConversationProps extends Omit<React.ComponentProps<"div">, "children"> {
  children?: React.ReactNode;
  status?: ChatStatus;
  labels?: ConversationLabels;
  /** Distance from the bottom, in px, that still counts as "at the latest message". */
  threshold?: number;
}

// Keys that scroll the log up: pressing one means the reader wants to look back.
const upKeys = new Set(["ArrowUp", "PageUp", "Home"]);

export function Conversation({ className, children, status = "ready", labels, threshold = 48, ...props }: ConversationProps) {
  const text = { ...defaultLabels, ...labels };
  const viewport = React.useRef<HTMLDivElement>(null);
  const content = React.useRef<HTMLDivElement>(null);
  const root = React.useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  // Pinned: follow new content to the bottom. A ref, not state: it changes on
  // every scroll and nothing renders from it.
  const pinned = React.useRef(true);
  // When the reader last touched, wheeled, dragged or pressed a key. Scroll
  // events shortly after are theirs; any other scroll (content shrinking, our
  // own scrollTo) must not unpin.
  const intentAt = React.useRef(0);
  const [atBottom, setAtBottom] = React.useState(true);

  const scrollToBottom = React.useCallback(
    (behavior: ScrollBehavior = "smooth") => {
      const el = viewport.current;
      if (!el) return;
      pinned.current = true;
      el.scrollTo({ top: el.scrollHeight, behavior: reducedMotion ? "auto" : behavior });
    },
    [reducedMotion],
  );

  React.useEffect(() => {
    const el = viewport.current;
    const inner = content.current;
    const area = root.current;
    if (!el || !inner || !area) return;

    // Open at the latest message.
    el.scrollTop = el.scrollHeight;

    const markIntent = () => {
      intentAt.current = performance.now();
    };
    const onWheel = (event: WheelEvent) => {
      markIntent();
      if (event.deltaY < 0) pinned.current = false;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      markIntent();
      if (upKeys.has(event.key)) pinned.current = false;
    };
    const onScroll = () => {
      const near = el.scrollHeight - el.scrollTop - el.clientHeight <= threshold;
      setAtBottom(near);
      if (near) pinned.current = true;
      else if (performance.now() - intentAt.current < 250) pinned.current = false;
    };
    // Jump, don't smooth-scroll: streaming adds content many times a second
    // and a smooth scroll per chunk rubber-bands.
    const follow = () => {
      if (pinned.current) el.scrollTop = el.scrollHeight;
    };

    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(follow);
    observer?.observe(inner);
    observer?.observe(el);
    el.addEventListener("wheel", onWheel, { passive: true });
    el.addEventListener("touchmove", markIntent, { passive: true });
    el.addEventListener("keydown", onKeyDown);
    el.addEventListener("scroll", onScroll, { passive: true });
    // Dragging the scrollbar (a sibling of the viewport).
    area.addEventListener("pointerdown", markIntent);
    // Pressing something that goes to an older message, however slowly.
    area.addEventListener("click", markIntent);
    return () => {
      observer?.disconnect();
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchmove", markIntent);
      el.removeEventListener("keydown", onKeyDown);
      el.removeEventListener("scroll", onScroll);
      area.removeEventListener("pointerdown", markIntent);
      area.removeEventListener("click", markIntent);
    };
  }, [threshold]);

  // One announcement per status change, never for the initial status.
  const [announcement, setAnnouncement] = React.useState("");
  const previous = React.useRef(status);
  React.useEffect(() => {
    if (previous.current === status) return;
    previous.current = status;
    setAnnouncement(text[status]);
  }, [status, text]);

  const value = React.useMemo(() => ({ atBottom, scrollToBottom }), [atBottom, scrollToBottom]);

  return (
    <ConversationContext value={value}>
      <div ref={root} data-slot="conversation" data-status={status} className={cn("relative flex min-h-0 flex-1 flex-col", className)} {...props}>
        <ScrollArea
          fade
          className="flex-1"
          viewportRef={viewport}
          contentRef={content}
          viewportProps={{
            // A log, but not a live one: streamed tokens would flood screen readers.
            role: "log",
            "aria-live": "off",
            "aria-label": text.log,
            className: "[&>[data-slot=scroll-area-content]]:flex [&>[data-slot=scroll-area-content]]:min-h-full [&>[data-slot=scroll-area-content]]:flex-col",
          }}
        >
          {children}
        </ScrollArea>
        <span aria-live="polite" className="sr-only">
          {announcement}
        </span>
      </div>
    </ConversationContext>
  );
}

/** Centers the messages in a readable column. */
export function ConversationContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="conversation-content" className={cn("mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 pt-6 pb-20", className)} {...props} />;
}

export interface ConversationScrollButtonProps {
  /** Accessible name. */
  label?: string;
  motion?: MotionProp;
  className?: string;
}

/** Floats over the bottom of the log while the reader is scrolled away from the latest message. */
export function ConversationScrollButton({ label = "Scroll to latest message", motion, className }: ConversationScrollButtonProps) {
  const { atBottom, scrollToBottom } = useConversation();
  return (
    <div
      data-slot="conversation-scroll-button"
      inert={atBottom}
      className={cn(
        "absolute bottom-4 left-1/2 z-10 -translate-x-1/2 transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast",
        atBottom && "pointer-events-none translate-y-2 scale-75 opacity-0",
        className,
      )}
    >
      <Button
        size="icon"
        variant="tonal"
        motion={motion}
        aria-label={label}
        onClick={() => scrollToBottom()}
        className="border border-outline-variant/60 shadow-elevation-2"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <path d="M11 4h2v12.17l5.6-5.58L20 12l-8 8-8-8 1.4-1.41L11 16.17Z" />
        </svg>
      </Button>
    </div>
  );
}

export interface ConversationEmptyStateProps extends Omit<React.ComponentProps<"div">, "title"> {
  /** A mark above the title, e.g. a Material <Shape>. */
  icon?: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
}

/** What the log shows before the first message: a greeting, and room for suggestions or starters. */
export function ConversationEmptyState({ className, icon, title, description, children, ...props }: ConversationEmptyStateProps) {
  return (
    <div data-slot="conversation-empty-state" className={cn("flex flex-1 flex-col items-center justify-center gap-4 px-4 py-12 text-center", className)} {...props}>
      {icon && <div className="flex text-tertiary">{icon}</div>}
      {title && <h2 className="text-headline-medium text-balance text-on-surface">{title}</h2>}
      {description && <p className="max-w-md text-body-large text-pretty text-on-surface-variant">{description}</p>}
      {children && <div className="mt-4 flex w-full flex-col items-center gap-4">{children}</div>}
    </div>
  );
}

/** A grid of <ConversationStarter> cards. */
export function ConversationStarters({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="conversation-starters" className={cn("grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2", className)} {...props} />;
}

export interface ConversationStarterProps extends Omit<React.ComponentProps<"button">, "title"> {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  motion?: MotionProp;
}

/** A card that starts the conversation with a ready-made prompt. */
export function ConversationStarter({ className, title, description, icon, motion, disabled, children, ref, ...props }: ConversationStarterProps) {
  const local = React.useRef<HTMLButtonElement>(null);
  useFluidPress(local, motion, !disabled);
  return (
    <button
      ref={useComposedRef(local, ref)}
      type="button"
      data-slot="conversation-starter"
      data-motion={motion}
      disabled={disabled}
      className={cn(
        "state-layer focus-ring group/starter relative flex cursor-pointer flex-col items-start gap-1 overflow-hidden rounded-shape-large border border-outline-variant/60 bg-surface-container-low p-4 text-start text-on-surface",
        "transition-[border-radius,border-color,background-color,box-shadow] spring-spatial-fast hover:border-outline-variant hover:bg-surface-container hover:shadow-elevation-1 active:rounded-shape-extra-large",
        "disabled:cursor-default disabled:opacity-(--ex-disabled-content)",
        "[&_svg]:size-5 [&_svg]:shrink-0",
        className,
      )}
      {...props}
    >
      <div className="flex w-full items-start justify-between gap-2">
        {icon ? (
          <span className="mb-2 flex size-9 items-center justify-center rounded-shape-medium bg-tertiary-container/70 text-on-tertiary-container">
            {icon}
          </span>
        ) : (
          <span />
        )}
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill="currentColor"
          className="size-4 text-on-surface-variant/60 transition-transform spring-spatial-fast group-hover/starter:translate-x-0.5 group-hover/starter:-translate-y-0.5 group-hover/starter:text-on-surface"
        >
          <path d="M6.4 18 5 16.6 14.6 7H6V5h12v12h-2V8.4Z" />
        </svg>
      </div>
      <span className="text-title-small">{title}</span>
      {description && <span className="text-body-medium text-on-surface-variant">{description}</span>}
      {children}
      <Ripple motion={motion} disabled={disabled} />
    </button>
  );
}
