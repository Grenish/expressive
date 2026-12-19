"use client";

import * as React from "react";
import type { Button as BaseButton } from "@base-ui/react/button";
import { Avatar, type AvatarProps } from "@/registry/components/avatar";
import { Button } from "@/registry/components/button";
import { Tooltip } from "@/registry/components/tooltip";
import { useCopy } from "@/registry/lib/use-copy";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Message: one turn in a chat. The user's turns sit in a tonal bubble at the
 * end of the line; the assistant's read as flat prose across the column, so
 * code blocks, tables and tool cards aren't squeezed into a bubble. Either can
 * switch with `variant`.
 *
 *   <Message from="assistant" streaming={status === "streaming"}>
 *     <MessageAvatar />
 *     <MessageContent>
 *       <Markdown>{text}</Markdown>
 *     </MessageContent>
 *     <MessageActions>
 *       <MessageCopyAction text={text} />
 *     </MessageActions>
 *   </Message>
 *
 * MessageContent doesn't parse markdown. Render the text with whatever you
 * already use (streamdown, react-markdown, MDX) and it styles the result with
 * Expressive's type scale and colors. While `streaming`, a caret follows the
 * text and the message is `aria-busy`, so screen readers wait for the whole
 * reply instead of reading every token.
 */

export type MessageFrom = "user" | "assistant" | "system";
export type MessageVariant = "bubble" | "flat";

interface MessageContextValue {
  from: MessageFrom;
  variant: MessageVariant;
  streaming: boolean;
}

const MessageContext = React.createContext<MessageContextValue>({ from: "assistant", variant: "flat", streaming: false });

export interface MessageProps extends React.ComponentProps<"div"> {
  from: MessageFrom;
  /** Defaults to `bubble` for the user and `flat` for everyone else. */
  variant?: MessageVariant;
  /** The reply is still arriving: shows a caret and sets `aria-busy`. */
  streaming?: boolean;
}

// An avatar, when present, takes its own column beside the rest of the message.
const layout = {
  start: [
    "has-[>[data-slot=message-avatar]]:grid-cols-[auto_minmax(0,1fr)]",
    "[&>[data-slot=message-avatar]]:col-start-1 [&>[data-slot=message-avatar]]:row-start-1",
    "has-[>[data-slot=message-avatar]]:[&>:not([data-slot=message-avatar])]:col-start-2",
  ],
  end: [
    "justify-items-end",
    "has-[>[data-slot=message-avatar]]:grid-cols-[minmax(0,1fr)_auto]",
    "[&>[data-slot=message-avatar]]:col-start-2 [&>[data-slot=message-avatar]]:row-start-1",
    "has-[>[data-slot=message-avatar]]:[&>:not([data-slot=message-avatar])]:col-start-1",
  ],
};

export function Message({ className, from, variant, streaming = false, children, ...props }: MessageProps) {
  const resolved = variant ?? (from === "user" ? "bubble" : "flat");
  const value = React.useMemo(() => ({ from, variant: resolved, streaming }), [from, resolved, streaming]);
  return (
    <MessageContext value={value}>
      <div
        data-slot="message"
        data-from={from}
        data-variant={resolved}
        data-streaming={streaming ? "" : undefined}
        aria-busy={streaming || undefined}
        className={cn(
          "group/message grid w-full grid-cols-[minmax(0,1fr)] items-start gap-x-3 gap-y-2.5",
          from === "user" ? layout.end : layout.start,
          className,
        )}
        {...props}
      >
        {children}
      </div>
    </MessageContext>
  );
}

export interface MessageAvatarProps extends Omit<AvatarProps, "alt"> {
  /** Defaults to "You" or "Assistant". */
  alt?: string;
}

/**
 * The speaker's avatar. The assistant's defaults to a tertiary soft-burst
 * shape: give it your own `fallback` icon, or a `src`.
 */
export function MessageAvatar({ alt, shape, color, size = "sm", className, ...props }: MessageAvatarProps) {
  const { from } = React.useContext(MessageContext);
  const assistant = from !== "user";
  return (
    <Avatar
      data-slot="message-avatar"
      alt={alt ?? (assistant ? "Assistant" : "You")}
      shape={shape ?? (assistant ? "soft-burst" : "circle")}
      color={color ?? (assistant ? "tertiary" : "secondary")}
      size={size}
      // Sit on the first line of text rather than the top of a bubble's padding.
      className={cn("mt-1", className)}
      {...props}
    />
  );
}

/*
 * Typography for rendered markdown. Plain element selectors, so it works with
 * any renderer's output. Code blocks rendered with <CodeBlock> keep their own styles.
 */
const prose = [
  "min-w-0 break-words text-body-large",
  "[&>:first-child]:mt-0 [&>:last-child]:mb-0",
  "[&_p]:my-3",
  "[&_h1]:mt-6 [&_h1]:mb-3 [&_h1]:text-headline-small [&_h2]:mt-6 [&_h2]:mb-3 [&_h2]:text-title-large",
  "[&_h3]:mt-5 [&_h3]:mb-2 [&_h3]:text-title-medium [&_h4]:mt-4 [&_h4]:mb-2 [&_h4]:text-title-small",
  "[&_ul]:my-3 [&_ul]:list-disc [&_ul]:ps-6 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:ps-6 [&_li]:my-1 [&_li]:ps-1 [&_li::marker]:text-on-surface-variant",
  "[&_a:not([data-slot=inline-citation])]:text-primary [&_a:not([data-slot=inline-citation])]:underline [&_a:not([data-slot=inline-citation])]:underline-offset-2 [&_a:not([data-slot=inline-citation]):hover]:decoration-2",
  "[&_strong]:font-semibold",
  "[&_blockquote]:my-3 [&_blockquote]:border-s-4 [&_blockquote]:border-outline-variant [&_blockquote]:ps-4 [&_blockquote]:text-on-surface-variant",
  "[&_hr]:my-6 [&_hr]:border-outline-variant",
  "[&_:not(pre)>code]:rounded-shape-extra-small [&_:not(pre)>code]:border [&_:not(pre)>code]:border-outline-variant/50 [&_:not(pre)>code]:bg-surface-container-high [&_:not(pre)>code]:px-1.5 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.85em]",
  "[&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_th]:border-b [&_th]:border-outline-variant [&_th]:px-3 [&_th]:py-2 [&_th]:text-start [&_th]:text-title-small [&_td]:border-b [&_td]:border-outline-variant [&_td]:px-3 [&_td]:py-2",
  "[&_figure]:my-3 [&_img]:my-3 [&_img]:rounded-shape-large",
];

/*
 * The streaming caret: a tertiary dot that breathes after the last line. It
 * hangs off the last element (a paragraph, list…), or the content itself when
 * it's plain text.
 */
const caret = [
  "[&>:last-child]:after:ms-1.5 [&>:last-child]:after:inline-block [&>:last-child]:after:size-2.5 [&>:last-child]:after:-translate-y-[0.06em] [&>:last-child]:after:rounded-shape-full [&>:last-child]:after:bg-tertiary [&>:last-child]:after:shadow-[0_0_0_3px_color-mix(in_oklab,var(--ex-color-tertiary)_24%,transparent)] [&>:last-child]:after:align-middle [&>:last-child]:after:animate-pulse [&>:last-child]:after:content-['']",
  "[&:not(:has(>*))]:after:ms-1.5 [&:not(:has(>*))]:after:inline-block [&:not(:has(>*))]:after:size-2.5 [&:not(:has(>*))]:after:-translate-y-[0.06em] [&:not(:has(>*))]:after:rounded-shape-full [&:not(:has(>*))]:after:bg-tertiary [&:not(:has(>*))]:after:shadow-[0_0_0_3px_color-mix(in_oklab,var(--ex-color-tertiary)_24%,transparent)] [&:not(:has(>*))]:after:align-middle [&:not(:has(>*))]:after:animate-pulse [&:not(:has(>*))]:after:content-['']",
  "motion-reduce:[&>:last-child]:after:animate-none motion-reduce:[&:not(:has(>*))]:after:animate-none",
];

const surfaces = {
  user: {
    bubble: "w-fit max-w-[min(85%,40rem)] rounded-shape-large-increased rounded-se-shape-small bg-secondary-container px-4 py-2.5 text-on-secondary-container",
    flat: "w-fit max-w-[min(85%,40rem)] text-on-surface",
  },
  other: {
    bubble: "w-fit max-w-[min(85%,40rem)] rounded-shape-large-increased rounded-ss-shape-small border border-outline-variant/40 bg-surface-container-low px-4 py-2.5 text-on-surface",
    flat: "w-full text-on-surface",
  },
};

export function MessageContent({ className, ...props }: React.ComponentProps<"div">) {
  const { from, variant, streaming } = React.useContext(MessageContext);
  return (
    <div
      data-slot="message-content"
      className={cn(prose, surfaces[from === "user" ? "user" : "other"][variant], from === "system" && "text-on-surface-variant", streaming && caret, className)}
      {...props}
    />
  );
}

export interface MessageActionsProps extends React.ComponentProps<"div"> {
  /** `hover`: hidden until the message is hovered or focused (only where hover exists; always shown on touch). */
  reveal?: "always" | "hover";
}

/** A row of actions under a message: copy, retry, feedback, edit. */
export function MessageActions({ className, reveal = "always", ...props }: MessageActionsProps) {
  const { from } = React.useContext(MessageContext);
  return (
    <div
      role="group"
      aria-label="Message actions"
      data-slot="message-actions"
      className={cn(
        "-mt-1 flex items-center gap-0.5 text-on-surface-variant",
        from === "user" ? "-me-1" : "-ms-1.5",
        reveal === "hover" &&
          "transition-opacity spring-effects-fast pointer-fine:opacity-0 pointer-fine:group-hover/message:opacity-100 pointer-fine:focus-within:opacity-100",
        className,
      )}
      {...props}
    />
  );
}

export interface MessageActionProps extends Omit<BaseButton.Props, "className"> {
  /** Accessible name, also shown as a tooltip. */
  label: string;
  /** Show `label` in a tooltip on hover and focus. */
  tooltip?: boolean;
  motion?: MotionProp;
  className?: string;
}

/** An icon button for <MessageActions>. Pass the icon as children. */
export function MessageAction({ label, tooltip = true, motion, className, children, ...props }: MessageActionProps) {
  const button = (
    <Button size="icon-xs" variant="standard" aria-label={label} motion={motion} className={className} {...props}>
      {children}
    </Button>
  );
  return tooltip ? (
    <Tooltip content={label} motion={motion}>
      {button}
    </Tooltip>
  ) : (
    button
  );
}

export interface MessageCopyActionProps extends Omit<MessageActionProps, "label" | "children" | "onClick"> {
  /** The text to copy, usually the message's markdown. */
  text: string;
  labels?: { copy?: string; copied?: string };
}

/** Copies the message, swaps to a check for a moment, and announces it. */
export function MessageCopyAction({ text, labels, ...props }: MessageCopyActionProps) {
  const { copied, copy } = useCopy();
  const copyLabel = labels?.copy ?? "Copy";
  const copiedLabel = labels?.copied ?? "Copied";
  return (
    <>
      <MessageAction label={copied ? copiedLabel : copyLabel} onClick={() => copy(text)} {...props}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className={cn("transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast", copied && "scale-50 opacity-0")}>
          <path d="M9 18q-.82 0-1.41-.59Q7 16.83 7 16V4q0-.82.59-1.41Q8.18 2 9 2h9q.82 0 1.41.59Q20 3.18 20 4v12q0 .83-.59 1.41Q18.82 18 18 18Zm0-2h9V4H9v12Zm-4 6q-.82 0-1.41-.59Q3 20.83 3 20V6h2v14h11v2Zm4-6V4v12Z" />
        </svg>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className={cn("absolute text-primary transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast", !copied && "scale-50 opacity-0")}>
          <path d="M9.55 17.65 4.2 12.3l1.43-1.4 3.92 3.92 8.82-8.82 1.43 1.4Z" />
        </svg>
      </MessageAction>
      <span aria-live="polite" className="sr-only">
        {copied ? copiedLabel : ""}
      </span>
    </>
  );
}
