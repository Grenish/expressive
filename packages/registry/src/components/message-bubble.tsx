"use client";

import * as React from "react";
import type { Button as BaseButton } from "@base-ui/react/button";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { Button } from "@/registry/components/button";
import { Morphing } from "@/registry/components/morphing";
import { ReactionButton, type ReactionButtonProps } from "@/registry/components/reaction-button";
import { Tooltip } from "@/registry/components/tooltip";
import { type MediaItem, MediaPicture, MediaViewer, type MediaViewerLabels } from "@/registry/lib/media-viewer";
import { useComposedRef } from "@/registry/lib/use-fluid";
import { type MotionProp, useMotion } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Message bubbles, for people talking to each other.
 *
 *   <BubbleThread aria-label="Chat with Maya">
 *     <BubbleGroup name="Maya Chen" time="18:20" avatar={<Avatar size="sm" alt="Maya Chen" />}>
 *       <Bubble>
 *         <BubbleContent>He's at the door again.</BubbleContent>
 *         <BubbleReactions others={{ laugh: 2 }} />
 *       </Bubble>
 *     </BubbleGroup>
 *     <BubbleGroup align="end" footer={<BubbleStatus status="seen" />}>
 *       <Bubble><BubbleContent>That's the pizza. I think.</BubbleContent></Bubble>
 *     </BubbleGroup>
 *   </BubbleThread>
 *
 * A group is what one person says in a row: its bubbles sit close, with small
 * corners where they meet. In a thread, a new bubble springs up at the end and
 * the ones above make room. The thread doesn't scroll by itself: put it in a
 * <Conversation>, which keeps to the latest message.
 *
 * Talking to an assistant? <Message> is made for long, streamed replies.
 */

type Align = "start" | "end";

/** Whether the thread had bubbles before this one. Only what comes after moves. */
const ThreadContext = React.createContext<React.RefObject<boolean> | null>(null);
const GroupContext = React.createContext<{ align: Align; name?: string; mounted: React.RefObject<boolean> } | null>(null);
const BubbleContext = React.createContext<{ align: Align; variant: BubbleVariant; bubble: React.RefObject<HTMLDivElement | null> }>({
  align: "start",
  variant: "surface",
  bubble: { current: null },
});

/** Its size in px, or 0. */
const px = (value: string) => Number.parseFloat(value) || 0;

/** Something new at the end of the thread takes its room on a spring, so what's above glides up. */
const makeRoom = (element: HTMLElement) => {
  const gap = px(getComputedStyle(element.parentElement!).rowGap);
  return { marginBottom: [`${-element.offsetHeight - gap}px`, getComputedStyle(element).marginBottom] };
};

const isLast = (element: HTMLElement) => {
  const bubbles = element.closest("[data-slot=bubble-thread]")?.querySelectorAll("[data-slot=bubble]");
  const last = bubbles?.[bubbles.length - 1];
  return !!last && element.contains(last);
};

/* ---------------------------------------------------------------- thread -- */

/** The conversation. With an `aria-label` it's a log that screen readers can find, and new messages are read out. */
export function BubbleThread({ className, ...props }: React.ComponentProps<"div">) {
  const live = React.useRef(false);
  return (
    <ThreadContext value={live}>
      <div
        data-slot="bubble-thread"
        role={props["aria-label"] || props["aria-labelledby"] ? "log" : undefined}
        aria-live="polite"
        className={cn("flex w-full min-w-0 flex-col gap-6", className)}
        {...props}
      />
    </ThreadContext>
  );
}

/** Between the messages: a date, or that someone joined. */
export function BubbleNotice({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="bubble-notice" className={cn("self-center px-4 text-center text-label-medium text-balance text-on-surface-variant", className)} {...props} />;
}

/* ----------------------------------------------------------------- group -- */

export interface BubbleGroupProps extends React.ComponentProps<"div"> {
  /** `end` for the person using the app, `start` for everyone else. */
  align?: Align;
  /** Who wrote it. Shown above the bubbles, and only read out for the person's own. */
  name?: string;
  /** Beside the name, such as when it was sent. */
  time?: React.ReactNode;
  /** Usually an <Avatar size="sm">. It keeps to the last bubble in view. */
  avatar?: React.ReactNode;
  /** Under the last bubble, such as a <BubbleStatus>. */
  footer?: React.ReactNode;
  motion?: MotionProp;
}

/** Everything one person says in a row. */
export function BubbleGroup({ align = "start", name, time, avatar, footer, motion, className, children, ref, ...props }: BubbleGroupProps) {
  const root = React.useRef<HTMLDivElement>(null);
  const mounted = React.useRef(false);
  const header = React.useId();
  const live = React.use(ThreadContext);
  // Read while rendering: once effects run, the thread counts this one too.
  const [arriving] = React.useState(() => !!live?.current);
  const { animate } = useMotion(motion);
  const value = React.useMemo(() => ({ align, name, mounted }), [align, name]);
  const mine = align === "end";

  React.useLayoutEffect(() => {
    if (!arriving || !isLast(root.current!)) return;
    const room = animate(root.current, makeRoom(root.current!));
    void room.finished.then(room.cancel);
    return room.cancel;
    // It arrives once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  React.useEffect(() => void (mounted.current = true), []);

  return (
    <GroupContext value={value}>
      <div
        ref={useComposedRef(root, ref)}
        role="group"
        aria-labelledby={name || time ? header : undefined}
        data-slot="bubble-group"
        data-align={align}
        data-motion={motion}
        className={cn("group/run grid w-full min-w-0 gap-x-2", avatar ? (mine ? "grid-cols-[minmax(0,1fr)_auto]" : "grid-cols-[auto_minmax(0,1fr)]") : "grid-cols-[minmax(0,1fr)]", className)}
        {...props}
      >
        {(name || time) && (
          <div id={header} className={cn("flex min-w-0 items-baseline gap-2 px-4 pb-1 text-label-medium text-on-surface-variant", mine ? "col-start-1 justify-end" : "-col-start-2 -col-end-1", mine && !time && "sr-only")}>
            {name && <span className={mine ? "sr-only" : "truncate text-label-large"}>{name}</span>}
            {time && <span className="shrink-0">{time}</span>}
          </div>
        )}
        {avatar && (
          <div
            // The name says it already.
            aria-hidden={name ? true : undefined}
            className={cn(
              "sticky bottom-2 row-start-2 flex self-end transition-[margin] spring-spatial-default",
              // Beside the bubble, not beside the reactions that hang from it.
              "group-has-[[data-slot=bubble]:last-child_:is([data-slot=reaction-button],[data-reactions]):not([data-empty])]/run:mb-5",
              mine ? "col-start-2" : "col-start-1",
            )}
          >
            {avatar}
          </div>
        )}
        <div className={cn("row-start-2 flex min-w-0 flex-col gap-0.5", mine ? "col-start-1 items-end" : "-col-start-2 -col-end-1 items-start")}>{children}</div>
        {footer && <div className={cn("row-start-3 flex min-w-0 px-3 pt-1", mine ? "col-start-1 justify-end" : "-col-start-2 -col-end-1")}>{footer}</div>}
      </div>
    </GroupContext>
  );
}

/* ---------------------------------------------------------------- bubble -- */

const variants = {
  filled: "bg-primary text-on-primary",
  tonal: "bg-secondary-container text-on-secondary-container",
  surface: "bg-surface-container-high text-on-surface",
  outlined: "border border-outline-variant text-on-surface",
  plain: "text-on-surface",
};

export type BubbleVariant = keyof typeof variants;

export interface BubbleProps extends React.ComponentProps<"div"> {
  /** Follows the group. Set it on a bubble by itself. */
  align?: Align;
  /** Defaults to `filled` for the person's own messages and `surface` for everyone else's. */
  variant?: BubbleVariant;
  motion?: MotionProp;
}

/** One message: a <BubbleContent> or a <BubbleGallery>, or both, with what belongs to it. */
export function Bubble({ align: alignProp, variant, motion, className, ref, ...props }: BubbleProps) {
  const group = React.use(GroupContext);
  const live = React.use(ThreadContext);
  const align = alignProp ?? group?.align ?? "start";
  const bubble = React.useRef<HTMLDivElement>(null);
  const [arriving] = React.useState(() => !!live?.current);
  // The first of a new group: the group makes the room.
  const [first] = React.useState(() => !!group && !group.mounted.current);
  const { animate } = useMotion(motion);
  const look = variant ?? (align === "end" ? "filled" : "surface");
  const value = React.useMemo(() => ({ align, variant: look, bubble }), [align, look]);

  React.useLayoutEffect(() => {
    const element = bubble.current!;
    if (!arriving || !isLast(element)) return;
    const moves = [
      animate(element, { transform: ["scale(0.4)", "none"] }),
      animate(element, { opacity: [0, 1] }, { type: "effects" }),
      ...(first ? [] : [animate(element, makeRoom(element))]),
    ];
    for (const move of moves) void move.finished.then(move.cancel);
    return () => moves.forEach((move) => move.cancel());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  React.useEffect(() => {
    if (live) live.current = true;
  }, [live]);

  return (
    <BubbleContext value={value}>
      <div
        ref={useComposedRef(bubble, ref)}
        data-slot="bubble"
        data-align={align}
        data-variant={look}
        data-motion={motion}
        className={cn(
          "group/bubble focus-ring relative flex w-fit min-w-0 scroll-my-16 flex-col gap-0.5 rounded-shape-large-increased transition-[margin,scale] spring-spatial-default focus-visible:z-1 data-highlighted:z-1 motion-safe:data-highlighted:scale-104",
          // Narrower with actions, which need a place beside it.
          "max-w-[80%] has-[[data-slot=bubble-actions]]:max-w-[min(80%,calc(100%-5.5rem))] has-[[data-slot=bubble-actions]>:nth-child(2)]:max-w-[min(80%,calc(100%-7.75rem))]",
          "pointer-coarse:has-[[data-slot=bubble-actions]]:max-w-[min(80%,calc(100%-2.5rem))] pointer-coarse:has-[[data-slot=bubble-actions]>:nth-child(2)]:max-w-[min(80%,calc(100%-4.75rem))]",
          align === "end" ? "origin-bottom-right items-end self-end rtl:origin-bottom-left" : "origin-bottom-left items-start self-start rtl:origin-bottom-right",
          // Once it's hovered, the way to the buttons beside it belongs to it too.
          "before:absolute before:inset-y-0 hover:before:w-11 hover:has-[[data-slot=bubble-actions]]:before:w-20 hover:has-[[data-slot=bubble-actions]>:nth-child(2)]:before:w-28",
          align === "end" ? "before:end-full" : "before:start-full",
          "[--ex-corner-bottom:var(--ex-shape-corner-large-increased)] [--ex-corner-top:var(--ex-shape-corner-large-increased)]",
          // Where two bubbles of a group meet, the corners on the speaker's side are small.
          group && "has-[+[data-slot=bubble]]:[--ex-corner-bottom:var(--ex-shape-corner-extra-small)] [[data-slot=bubble]+&]:[--ex-corner-top:var(--ex-shape-corner-extra-small)]",
          // Reactions hang over the edge.
          "has-[:is([data-slot=reaction-button],[data-reactions]):not([data-empty])]:mb-5",
          // Holding it opens the reactions, not the phone's text selection.
          "has-[[data-slot=reaction-button]]:[-webkit-touch-callout:none] has-[[data-slot=reaction-button]]:pointer-coarse:select-none",
          className,
        )}
        {...props}
      />
    </BubbleContext>
  );
}

/** The shape of anything in a bubble. A photo and its caption meet with small corners, like two bubbles. */
const surface = (align: Align) =>
  cn(
    "min-w-0 max-w-full transition-[border-radius,scale,background-color,border-color,color,outline-width] spring-spatial-fast",
    align === "end"
      ? "rounded-s-shape-large-increased rounded-se-(--ex-corner-top) rounded-ee-(--ex-corner-bottom)"
      : "rounded-e-shape-large-increased rounded-ss-(--ex-corner-top) rounded-es-(--ex-corner-bottom)",
    "has-[+[data-surface]]:rounded-b-shape-extra-small [[data-surface]+&]:rounded-t-shape-extra-small",
    // It gives way under a finger that holds it.
    "[[data-slot=bubble]:has([data-slot=reaction-button])_&]:pointer-coarse:active:scale-97",
  );

/** One to three emoji and nothing else. */
const emoji = /^(?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*\s*){1,3}$/u;

export interface BubbleContentProps extends Omit<useRender.ComponentProps<"div">, "className"> {
  /** They're still writing: shows three dots. Turn it off and the dots grow into the message. */
  typing?: boolean;
  /** What screen readers say for the dots. */
  typingLabel?: string;
  motion?: MotionProp;
  className?: string;
}

/**
 * The text. A few emoji by themselves are shown large. Make it a link or a
 * button, such as a suggested answer, with `render`.
 */
export function BubbleContent({ typing, typingLabel = "Typing", motion, className, render, ref, children, ...props }: BubbleContentProps) {
  const { align, variant } = React.use(BubbleContext);
  const root = React.useRef<HTMLDivElement>(null);
  const text = React.useRef<HTMLDivElement>(null);
  const before = React.useRef<{ width: number; height: number } | null>(null);
  /** The dots stay while the message grows, and fade. */
  const [dotted, setDotted] = React.useState(false);
  const { animate } = useMotion(motion);
  // Without what a condition left out, like a reply that isn't there.
  const parts = React.Children.toArray(children);
  const large = !typing && parts.length === 1 && typeof parts[0] === "string" && emoji.test(parts[0]);

  React.useLayoutEffect(() => {
    const element = root.current!;
    const inner = text.current;
    const from = before.current;
    before.current = typing ? { width: element.offsetWidth, height: element.offsetHeight } : null;
    if (typing) setDotted(true);
    if (typing || !from || !inner) return;
    const { offsetWidth: width, offsetHeight: height } = element;
    // The lines break where they will in the end, and the bubble opens around them.
    inner.style.width = `${inner.offsetWidth}px`;
    element.dataset.growing = "";
    const moves = [
      animate(element, { width: [`${from.width}px`, `${width}px`], height: [`${from.height}px`, `${height}px`] }),
      animate(inner, { opacity: [0, 1] }, { type: "effects" }),
    ];
    const settle = () => {
      for (const move of moves) move.cancel();
      inner.style.width = "";
      delete element.dataset.growing;
      setDotted(false);
    };
    void Promise.all(moves.map(({ finished }) => finished)).then(settle);
    return settle;
  }, [typing, animate]);

  return useRender({
    defaultTagName: "div",
    render,
    ref: useComposedRef(root, ref),
    props: mergeProps<"div">(
      {
        dir: "auto",
        "aria-busy": typing || undefined,
        className: cn(
          surface(align),
          // Everything stacked in one message is equally wide: a photo, files and their caption.
          !large && "has-[+[data-surface]]:self-stretch [[data-surface]+&]:self-stretch",
          "group-data-highlighted/bubble:border-transparent group-data-highlighted/bubble:bg-tertiary-container group-data-highlighted/bubble:text-on-tertiary-container",
          large ? "text-display-medium" : cn("px-4 py-2.5 text-body-large wrap-anywhere whitespace-pre-wrap data-growing:overflow-hidden", variants[variant]),
          "[&_a]:underline [&_a]:underline-offset-2",
          !!render && "state-layer focus-ring relative isolate cursor-pointer text-start",
          className,
        ),
        // Only a bubble that can be typing needs something to grow around.
        children:
          typing === undefined ? (
            children
          ) : (
            <>
              {(typing || dotted) && <Dots label={typing ? typingLabel : undefined} />}
              {!typing && <div ref={text}>{children}</div>}
            </>
          ),
        ...({ "data-slot": "bubble-content", "data-surface": "", "data-typing": typing ? "" : undefined, "data-emoji": large ? "" : undefined } as object),
      },
      props,
    ),
  });
}

/** Without a label they're on their way out. */
function Dots({ label }: { label?: string }) {
  return (
    <span data-leaving={label === undefined ? "" : undefined} className="flex h-6 items-center gap-1.5 transition-opacity spring-effects-default data-leaving:absolute data-leaving:opacity-0">
      {label !== undefined && <span className="sr-only">{label}</span>}
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          aria-hidden="true"
          style={{ animationDelay: `${i * 0.16}s` }}
          className="size-2 rounded-shape-full bg-current motion-safe:[animation:ex-loading-bounce_1.4s_var(--ex-easing-standard)_infinite] motion-reduce:animate-pulse"
        />
      ))}
    </span>
  );
}

const edgeToEdge = "w-72 min-w-full overflow-hidden outline-0 outline-tertiary outline-solid group-data-highlighted/bubble:outline-4";

/** Anything edge to edge, such as a map. Put a <BubbleContent> after it for a caption. For photos and videos there's <BubbleGallery>. */
export function BubbleMedia({ className, ...props }: React.ComponentProps<"div">) {
  const { align } = React.use(BubbleContext);
  return (
    <div
      data-slot="bubble-media"
      data-surface=""
      className={cn(surface(align), edgeToEdge, "bg-surface-container-highest [&>:is(img,video,svg)]:block [&>:is(img,video,svg)]:h-auto [&>:is(img,video,svg)]:w-full [&>:is(img,video)]:object-cover", className)}
      {...props}
    />
  );
}

/** With more photos than this, the last one says how many are left. */
const TILES = 4;

export type { MediaItem };

export interface BubbleGalleryLabels extends MediaViewerLabels {
  /** Read out for the "+3" on the last one. */
  more: (count: number) => string;
}

export interface BubbleGalleryProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** The photos and videos of one message, in order. */
  items: readonly MediaItem[];
  /** Open them yourself, instead of in the full-screen viewer that comes with it. */
  onOpen?: (index: number) => void;
  labels?: Partial<BubbleGalleryLabels>;
  motion?: MotionProp;
}

/** Photos and videos: one as it is, more in a grid of up to four. Pressing one opens it in full screen, with the others beside it. */
export function BubbleGallery({ items, onOpen, labels, motion, className, ref, ...props }: BubbleGalleryProps) {
  const { align } = React.use(BubbleContext);
  const group = React.use(GroupContext);
  const root = React.useRef<HTMLDivElement>(null);
  const [open, setOpen] = React.useState<number | null>(null);
  const shown = items.slice(0, TILES);
  const more = items.length - shown.length;
  return (
    <div
      ref={useComposedRef(root, ref)}
      data-slot="bubble-media"
      data-surface=""
      data-motion={motion}
      className={cn(surface(align), edgeToEdge, "grid gap-0.5", items.length > 1 && "grid-cols-2", className)}
      {...props}
    >
      {shown.map((item, i) => (
        <GalleryTile
          key={i}
          item={item}
          label={more > 0 && i === TILES - 1 ? `${item.alt}, ${(labels?.more ?? ((count) => `${count} more`))(more)}` : item.alt}
          more={i === TILES - 1 ? more : 0}
          onClick={() => (onOpen ? onOpen(i) : setOpen(i))}
          className={items.length === 1 ? "min-h-32 *:max-h-80" : items.length === 3 && i === 0 ? "col-span-2 aspect-2/1" : "aspect-square"}
        />
      ))}
      <MediaViewer items={items} open={open} onClose={() => setOpen(null)} origin={(index) => root.current?.querySelectorAll<HTMLElement>("[data-slot=bubble-tile]")[index]} title={group?.name} labels={labels} motion={motion} />
    </div>
  );
}

function GalleryTile({ item, label, more, className, ...props }: { item: MediaItem; label: string; more: number; className: string; onClick: () => void }) {
  const [seconds, setSeconds] = React.useState<number>();
  return (
    <button
      type="button"
      aria-label={label}
      aria-haspopup="dialog"
      data-slot="bubble-tile"
      className={cn(
        "focus-ring relative block cursor-pointer overflow-hidden rounded-shape-extra-small bg-surface-container-highest focus-visible:-outline-offset-4 [&>:is(img,video)]:block [&>:is(img,video)]:size-full [&>:is(img,video)]:object-cover",
        className,
      )}
      {...props}
    >
      <MediaPicture item={item} onDuration={setSeconds} />
      {item.type === "video" && !more && (
        <span className="absolute start-1.5 bottom-1.5 flex h-6 items-center gap-1 rounded-shape-full bg-surface/85 px-1.5 text-label-medium text-on-surface tabular-nums">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-3.5">
            <path d="M7 5v14a1 1 0 0 0 1.5.87l12-7a1 1 0 0 0 0-1.74l-12-7A1 1 0 0 0 7 5Z" />
          </svg>
          {!!seconds && Number.isFinite(seconds) && `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`}
        </span>
      )}
      {more > 0 && (
        <span dir="ltr" className="absolute inset-0 grid place-items-center bg-surface/70 text-headline-medium text-on-surface">
          +{more}
        </span>
      )}
    </button>
  );
}

/** How long a message stays lit, in ms. */
const LIT = 1600;
const lit = new WeakMap<Element, number>();

/**
 * Goes to a message and lights it up for a moment, like <BubbleReply to>. Takes
 * the `id` of the <Bubble>. False when there's none, so you can load it first.
 */
export function goToBubble(id: string) {
  const bubble = document.getElementById(id);
  if (!bubble) return false;
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  bubble.scrollIntoView?.({ block: "nearest", behavior: calm ? "auto" : "smooth" });
  // Tab and screen readers go on from there.
  if (!bubble.hasAttribute("tabindex")) {
    bubble.tabIndex = -1;
    bubble.addEventListener("blur", () => bubble.removeAttribute("tabindex"), { once: true });
  }
  bubble.focus({ preventScroll: true });

  const light = () => {
    clearTimeout(lit.get(bubble));
    bubble.dataset.highlighted = "";
    lit.set(
      bubble,
      window.setTimeout(() => delete bubble.dataset.highlighted, LIT),
    );
  };
  if (typeof IntersectionObserver === "undefined") light();
  else {
    // Not before it's in view. One that's taller than the chat never quite is.
    const seen = () => {
      observer.disconnect();
      clearTimeout(late);
      light();
    };
    const observer = new IntersectionObserver(([entry]) => entry!.intersectionRatio >= 0.6 && seen(), { threshold: 0.6 });
    const late = window.setTimeout(seen, 800);
    observer.observe(bubble);
  }
  return true;
}

export interface BubbleReplyProps extends Omit<useRender.ComponentProps<"div">, "className" | "onClick"> {
  /** Who is being answered. */
  name?: string;
  /** What that message shows, in small: its photo, or an icon for a file or a voice message. */
  media?: React.ReactNode;
  /** The `id` of the <Bubble> being answered. Makes this a button that goes there and lights it up. */
  to?: string;
  /** Do something else instead, such as loading that message first. Makes it a button too. */
  onClick?: React.MouseEventHandler<HTMLElement>;
  className?: string;
}

/** The message this one answers. Goes first in a <BubbleContent>. */
export function BubbleReply({ name, media, to, className, children, render, ref, ...props }: BubbleReplyProps) {
  const pressable = !!render || !!props.onClick || to !== undefined;
  return useRender({
    defaultTagName: "div",
    render: render ?? (pressable ? <button type="button" /> : undefined),
    ref,
    props: mergeProps<"div">(
      {
        onClick: to === undefined ? undefined : () => void goToBubble(to),
        className: cn(
          "relative isolate -mx-2 mb-2 flex min-w-0 max-w-none items-center gap-2.5 rounded-shape-medium bg-current/10 px-3 py-2 text-start whitespace-normal",
          media && "ps-2",
          pressable && "state-layer focus-ring w-[calc(100%+1rem)] cursor-pointer",
          className,
        ),
        children: (
          <>
            {media && (
              <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-shape-small bg-current/10 *:[grid-area:1/1] [&>:is(img,video)]:size-full [&>:is(img,video)]:object-cover [&>svg]:size-5">
                {media}
              </span>
            )}
            <span className="min-w-0 flex-1">
              {name && <span className="block truncate text-label-large">{name}</span>}
              <span className="line-clamp-2 text-body-medium">{children}</span>
            </span>
          </>
        ),
        ...({ "data-slot": "bubble-reply" } as object),
      },
      props as React.ComponentProps<"div">,
    ),
  });
}

/* ----------------------------------------------------- reactions, actions -- */

export interface BubbleReactionsProps extends Omit<ReactionButtonProps, "holdTarget" | "align" | "size" | "variant" | "showLabel"> {
  /** Your own content instead, such as emoji. It only shows them: give it an `aria-label`. */
  children?: React.ReactNode;
  "aria-label"?: string;
}

/**
 * Reactions, hanging from the edge of the bubble. Until there are any, a
 * button waits beside the bubble: press it, hover it for the others, or hold
 * the message on a phone. The one you choose flies to its place.
 */
export function BubbleReactions({ children, className, "aria-label": label, ...props }: BubbleReactionsProps) {
  const { align, bubble } = React.use(BubbleContext);
  const mine = align === "end";
  if (children !== undefined) {
    return (
      <div
        data-slot="bubble-reactions"
        data-reactions=""
        role={label ? "img" : undefined}
        aria-label={label}
        className={cn("absolute top-[calc(100%-0.5rem)] z-10 flex h-7 items-center gap-1 rounded-shape-full bg-surface-container-highest px-2 text-label-large text-on-surface ring-3 ring-surface", mine ? "end-3" : "start-3", className)}
      >
        {children}
      </div>
    );
  }
  return (
    <div data-slot="bubble-reactions" aria-live="off" className="contents">
      <ReactionButton
        size="xs"
        showLabel={false}
        align={align}
        holdTarget={bubble}
        className={cn(
          "absolute top-[calc(100%-0.5rem)] z-10 transition-[top,inset-inline,opacity,pointer-events] transition-discrete spring-spatial-default data-empty:top-[calc(50%-0.875rem)]",
          // A gap around it, in the color of the page.
          "*:data-[slot=button]:ring-surface *:data-[slot=button]:[--ex-control-height:1.75rem] not-data-empty:*:data-[slot=button]:ring-3",
          mine ? "end-3 data-empty:end-[calc(100%+0.5rem)]" : "start-3 data-empty:start-[calc(100%+0.5rem)]",
          "[[data-slot=bubble]:not(:hover,:has(:focus-visible))_&]:data-empty:not-data-open:pointer-events-none [[data-slot=bubble]:not(:hover,:has(:focus-visible))_&]:data-empty:not-data-open:opacity-0",
          "[[data-slot=bubble]:not(:hover,:has(:focus-visible))_&]:data-empty:not-data-open:delay-150",
          // Holding the message does it on a phone, where the text needs the room.
          "pointer-coarse:data-empty:not-has-focus-visible:pointer-events-none pointer-coarse:data-empty:not-has-focus-visible:opacity-0",
          className,
        )}
        {...props}
      />
    </div>
  );
}

/** Reply, copy, delete: beside the message while it's hovered, tapped or focused. */
export function BubbleActions({ className, "aria-label": label = "Message actions", ...props }: React.ComponentProps<"div">) {
  const { align } = React.use(BubbleContext);
  return (
    <div
      role="group"
      aria-label={label}
      data-slot="bubble-actions"
      className={cn(
        "absolute top-[calc(50%-1rem)] flex gap-0.5 text-on-surface-variant transition-[opacity,margin,pointer-events] transition-discrete spring-spatial-default",
        // After the button that waits for a reaction.
        align === "end"
          ? "end-full me-2 flex-row-reverse not-pointer-coarse:[[data-slot=bubble]:has([data-slot=reaction-button][data-empty])_&]:me-10"
          : "start-full ms-2 not-pointer-coarse:[[data-slot=bubble]:has([data-slot=reaction-button][data-empty])_&]:ms-10",
        // The tray counts as part of the message. They stay a moment, for a pointer that strays on its way.
        "[[data-slot=bubble]:not(:hover,:has(:focus-visible,[data-open]))_&]:pointer-events-none [[data-slot=bubble]:not(:hover,:has(:focus-visible,[data-open]))_&]:opacity-0 [[data-slot=bubble]:not(:hover,:has(:focus-visible,[data-open]))_&]:delay-150",
        className,
      )}
      {...props}
    />
  );
}

export interface BubbleActionProps extends Omit<BaseButton.Props, "className"> {
  /** Accessible name, also shown as a tooltip. */
  label: string;
  motion?: MotionProp;
  className?: string;
}

/** An icon button for <BubbleActions>. Pass the icon as children. */
export function BubbleAction({ label, motion, children, ...props }: BubbleActionProps) {
  return (
    <Tooltip content={label} motion={motion}>
      <Button size="icon-xs" variant="standard" aria-label={label} motion={motion} {...props}>
        {children}
      </Button>
    </Tooltip>
  );
}

/* ---------------------------------------------------------------- status -- */

const words = { sending: "Sending", sent: "Sent", delivered: "Delivered", seen: "Seen", failed: "Not sent" };

export interface BubbleStatusProps extends Omit<React.ComponentProps<"span">, "children"> {
  status: keyof typeof words;
  /** The word, if yours is another one: "Seen at 18:24", or a translation. */
  label?: string;
  /** Show the word beside the ticks. */
  showLabel?: boolean;
  /** Offers to send a failed message again. */
  onRetry?: () => void;
  retryLabel?: string;
  motion?: MotionProp;
}

/** How long one word takes to melt into the next, in ms. */
const MELT = 600;

/** Whether the message got there. The ticks draw themselves as it does. */
export function BubbleStatus({ status, label, showLabel = true, onRetry, retryLabel = "Try again", motion, className, ...props }: BubbleStatusProps) {
  const word = label ?? words[status];
  const failed = status === "failed";
  const twice = status === "delivered" || status === "seen";
  const ring = "fill-(--ex-status-fill) stroke-current transition-[fill,stroke-dasharray] spring-effects-default";
  const tick = "stroke-(--ex-status-tick) transition-[stroke-dashoffset,stroke] spring-effects-slow";
  return (
    <span
      data-slot="bubble-status"
      data-status={status}
      data-motion={motion}
      // Only bad news interrupts.
      aria-live={failed ? "assertive" : "off"}
      className={cn(
        "inline-flex items-center gap-1 text-label-medium text-on-surface-variant transition-colors spring-effects-default",
        "[--ex-status-fill:transparent] [--ex-status-tick:currentColor]",
        "data-[status=seen]:text-primary data-[status=seen]:[--ex-status-fill:currentColor] data-[status=seen]:[--ex-status-tick:var(--ex-color-on-primary)]",
        "data-[status=failed]:text-error data-[status=failed]:[--ex-status-fill:currentColor] data-[status=failed]:[--ex-status-tick:var(--ex-color-on-error)]",
        className,
      )}
      {...props}
    >
      <svg
        viewBox="0 0 16 16"
        aria-hidden="true"
        fill="none"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cn("size-4 shrink-0 overflow-visible transition-[margin] spring-spatial-default", twice && "me-2")}
      >
        {/* The second one comes out from behind the first. */}
        <g className={cn("transition-[transform,opacity] spring-spatial-default", twice ? "translate-x-2 rtl:-translate-x-2" : "opacity-0")}>
          <circle cx="8" cy="8" r="6" className={ring} />
          <path d="M5.4 8.2 7.2 10l3.4-3.8" pathLength="1" strokeDasharray="1 1" strokeDashoffset={twice ? 0 : 1} className={tick} />
        </g>
        <circle cx="8" cy="8" r="6" className={cn("stroke-surface stroke-[4] transition-opacity spring-effects-default", !twice && "opacity-0")} />
        <circle
          cx="8"
          cy="8"
          r="6"
          pathLength="1"
          strokeDasharray={status === "sending" ? "0.7 0.3" : "1 0"}
          className={cn(ring, "origin-center", status === "sending" && "motion-safe:[animation:ex-progress-spin_1.4s_linear_infinite] motion-reduce:animate-pulse")}
        />
        <path d="M5.4 8.2 7.2 10l3.4-3.8" pathLength="1" strokeDasharray="1 1" strokeDashoffset={twice || status === "sent" ? 0 : 1} className={tick} />
        <path d="M8 4.9v3.6M8 11v.01" pathLength="1" strokeDasharray="1 1" strokeDashoffset={failed ? 0 : 1} className={tick} />
      </svg>
      {showLabel ? <Morphing word={word} duration={MELT} motion={motion} /> : <span className="sr-only">{word}</span>}
      {failed && onRetry && (
        <button type="button" onClick={onRetry} className="state-layer focus-ring relative isolate -my-1 cursor-pointer rounded-shape-small px-1.5 py-1 text-label-medium-emphasized underline underline-offset-2">
          {retryLabel}
        </button>
      )}
    </span>
  );
}
