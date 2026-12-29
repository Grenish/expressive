"use client";

import * as React from "react";
import { Radio as BaseRadio } from "@base-ui/react/radio";
import { AlertDialog, AlertDialogActions, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@/registry/components/alert-dialog";
import { Avatar } from "@/registry/components/avatar";
import { Badge } from "@/registry/components/badge";
import { createDemo, demoChats, demoMe, demoPeople, demoStart } from "@/registry/components/blocks/messenger-demo";
import { Button, ToggleButton } from "@/registry/components/button";
import { ButtonGroup } from "@/registry/components/button-group";
import { Checkbox } from "@/registry/components/checkbox";
import { FilterChip } from "@/registry/components/chip";
import { ColorDial } from "@/registry/components/color-picker";
import { type Command, type CommandGroup, CommandPalette } from "@/registry/components/command-palette";
import { Conversation, ConversationScrollButton } from "@/registry/components/conversation";
import { Dialog, DialogActions, DialogClose, DialogContent, DialogTitle } from "@/registry/components/dialog";
import { EmptyState } from "@/registry/components/empty-state";
import { Fab } from "@/registry/components/fab";
import { List, ListItem } from "@/registry/components/list";
import type { MentionSource } from "@/registry/components/mentions";
import { Menu, MenuContent, MenuItem, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuTrigger } from "@/registry/components/menu";
import {
  Bubble,
  BubbleAction,
  BubbleActions,
  BubbleContent,
  BubbleGallery,
  BubbleGroup,
  BubbleNotice,
  BubbleReactions,
  BubbleReply,
  BubbleStatus,
  type BubbleStatusProps,
  BubbleThread,
  goToBubble,
} from "@/registry/components/message-bubble";
import { MessageInput, type OutgoingMessage, useMessageInput } from "@/registry/components/message-input";
import { NavigationBar, NavigationBarItem } from "@/registry/components/navigation-bar";
import { NavigationRail, NavigationRailItem } from "@/registry/components/navigation-rail";
import { Popover, PopoverContent, PopoverTrigger } from "@/registry/components/popover";
import { RadioGroup } from "@/registry/components/radio-group";
import { RollingNumber } from "@/registry/components/rolling-number";
import { ScrollArea } from "@/registry/components/scroll-area";
import { Search, type SearchItem } from "@/registry/components/search";
import { Shape } from "@/registry/components/shape";
import { SideSheet, SideSheetClose, SideSheetContent, SideSheetTitle } from "@/registry/components/side-sheet";
import { SnackbarProvider, useSnackbar } from "@/registry/components/snackbar";
import { SwipeActions, SwipeActionsGroup } from "@/registry/components/swipe-actions";
import { Switch } from "@/registry/components/switch";
import { TextField } from "@/registry/components/text-field";
import { Tooltip } from "@/registry/components/tooltip";
import { extension, formatSize, isPicture } from "@/registry/lib/files";
import { type MediaItem, MediaViewer } from "@/registry/lib/media-viewer";
import { useLeaving } from "@/registry/lib/use-leaving";
import { useMotion } from "@/registry/lib/use-motion";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";
import { type ColorScheme, colorRoles, generateScheme, toKebab } from "@/registry/tokens/colors";
import { type MaterialShapeName, shapeMask } from "@/registry/tokens/material-shapes";

/*
 * Messenger block: chats, groups, calls and contacts, as one app.
 *
 * Every person has a color and a Material shape. A chat wears its color from
 * edge to edge, and an avatar opens from a circle into its shape while that
 * person is online. On phones the list and the chat take turns; from a tablet
 * up they sit side by side, and on wide screens the details join them.
 *
 * Without `chats` it runs on the sample in messenger-demo.ts, where people
 * write back. To connect your own:
 *
 *   <MessengerBlock
 *     me={me}
 *     people={people}
 *     chats={chats}
 *     onSend={(chatId, message, { files, voice }) => api.send(chatId, message, files, voice)}
 *     connect={(live) => {
 *       socket.on("message", ({ chatId, message }) => live.message(chatId, message));
 *       socket.on("typing", ({ chatId, personId, on }) => live.typing(chatId, personId, on));
 *       return () => socket.close();
 *     }}
 *   />
 *
 * The block keeps its own copy of the chats and tells you what changed.
 */

/* ----------------------------------------------------------------- types -- */

export interface Person {
  id: string;
  name: string;
  /** Any color. Their avatar and the chat with them get a whole scheme from it. */
  color?: string;
  shape?: MaterialShapeName;
  photo?: string;
  about?: string;
  phone?: string;
  /** Online, away, or when they were last seen, in ms since 1970. */
  presence?: "online" | "away" | number;
}

export interface Poll {
  question: string;
  options: Array<{ id: string; label: string; votes: string[] }>;
  /** More than one answer each. */
  multiple?: boolean;
}

export interface ChatMessage {
  id: string;
  /** The id of who wrote it. */
  from: string;
  /** When, in ms since 1970. */
  at: number;
  text?: string;
  /** The ids of everyone `text` mentions. */
  mentions?: string[];
  /** Photos and videos. */
  media?: MediaItem[];
  files?: Array<{ name: string; size: number; url?: string }>;
  /** `src` can also be a function that gets the recording once it's played, such as from a signed address. */
  voice?: { src: string | (() => string | Promise<string>); duration: number; levels: number[] };
  poll?: Poll;
  /** The id of a person, passed on as a card. */
  contact?: string;
  /** A call. Without `seconds` nobody picked up. */
  call?: { kind: CallKind; seconds?: number };
  /** Something that happened, such as someone joining. Shown between the messages. */
  note?: string;
  /** Answers to press while this is the last message. */
  answers?: string[];
  replyTo?: string;
  forwarded?: boolean;
  /** Who reacted, and with what: `{ maya: "love" }`. */
  reactions?: Record<string, string>;
  /** For your own messages. */
  status?: BubbleStatusProps["status"];
}

export interface Chat {
  id: string;
  /** Everyone in it but you. */
  people: string[];
  /** A name makes it a group. */
  name?: string;
  /** A group's emoji or initials. */
  icon?: string;
  shape?: MaterialShapeName;
  /** The color this chat wears. Otherwise it's the person's. */
  color?: string;
  messages: ChatMessage[];
  unread?: number;
  pinned?: boolean;
  muted?: boolean;
  archived?: boolean;
  draft?: string;
}

export type CallKind = "voice" | "video";

/** What your server can tell the block while it's open. */
export interface MessengerLive {
  /** A new message, or a new version of one with the same `id`. Without `at` it's from now. */
  message: (chatId: string, message: Omit<ChatMessage, "at"> & { at?: number }) => void;
  typing: (chatId: string, personId: string, on: boolean) => void;
  /** Whether one of your messages was delivered or seen. */
  status: (chatId: string, messageId: string, status: NonNullable<ChatMessage["status"]>) => void;
  reaction: (chatId: string, messageId: string, personId: string, reaction: string | null) => void;
  /** Someone came online or changed their name. An unknown id with a name adds them. */
  person: (id: string, change: Partial<Person>) => void;
  /** A chat someone else started or changed. */
  chat: (chat: Chat) => void;
}

export interface MessengerBlockProps {
  /** You. */
  me?: Person;
  people?: Person[];
  /** The chats to start with. Without them the block shows a sample that writes back. */
  chats?: Chat[];
  /** The chat that's open first on larger screens. Phones start with the list. */
  defaultChatId?: string;
  /**
   * Send a message. It counts as sent once the promise resolves. If it rejects, the message says so and offers to
   * try again. `files` and `voice` are what to upload; the message already shows them.
   */
  onSend?: (chatId: string, message: ChatMessage, attachments: { files: File[]; voice?: File }) => void | Promise<unknown>;
  /** Called once, with functions for what comes in. Return a function that disconnects. */
  connect?: (live: MessengerLive) => void | (() => void);
  /**
   * Place a call. The screen says "Calling" until the promise resolves; give it the other side's stream to play it.
   * `signal` aborts when you hang up. Without this, a sample call connects to nobody.
   */
  onCall?: (chat: Chat, call: { kind: CallKind; signal: AbortSignal }) => Promise<MediaStream | void>;
  /** A call is over. `message` is what the chat remembers of it. */
  onCallEnd?: (chatId: string, message: ChatMessage) => void;
  /** The microphone or camera was turned on or off during a call. */
  onCallToggle?: (device: "microphone" | "camera", on: boolean) => void;
  /** A chat was started, read, pinned, muted, archived, renamed or recolored. */
  onChatChange?: (chat: Chat, change: Partial<Chat>) => void;
  onChatDelete?: (chatId: string) => void;
  /** You reacted or voted. */
  onMessageChange?: (chatId: string, message: ChatMessage) => void;
  onMessageDelete?: (chatId: string, messageId: string) => void;
  onPersonAdd?: (person: Person) => void;
  /** You chose to be online, away or, with `undefined`, invisible. */
  onPresenceChange?: (presence: Person["presence"]) => void;
  className?: string;
}

/** A message as the list holds it. `key` stays the same when typing turns into the message. */
type Entry = ChatMessage & { key?: string; typing?: boolean };
type OpenChat = Omit<Chat, "messages"> & { messages: Entry[] };
type Section = "chats" | "calls" | "people";
type DialogState = { kind: "chat" | "group" | "person" } | { kind: "poll" | "share" | "delete"; chatId: string } | { kind: "forward"; message: ChatMessage };

/* ---------------------------------------------------------------- colors -- */

const schemes = new Map<string, ColorScheme>();
function schemeOf(seed: string) {
  let scheme = schemes.get(seed);
  if (!scheme) {
    // The color wheel goes through hundreds.
    if (schemes.size > 60) schemes.clear();
    schemes.set(seed, (scheme = generateScheme({ seed })));
  }
  return scheme;
}
const role = (scheme: ColorScheme, name: (typeof colorRoles)[number]) => `light-dark(${scheme.light[name]}, ${scheme.dark[name]})`;

/** All color roles from one color. Everything inside the element wears them, in light and dark mode. */
function wear(seed?: string): React.CSSProperties | undefined {
  if (!seed) return;
  const scheme = schemeOf(seed);
  return Object.fromEntries(colorRoles.map((name) => [`--ex-color-${toKebab(name)}`, role(scheme, name)]));
}

const palette = [
  { name: "Coral", seed: "#e8604c" },
  { name: "Pink", seed: "#d9468f" },
  { name: "Violet", seed: "#7a5cf0" },
  { name: "Blue", seed: "#2f7de1" },
  { name: "Teal", seed: "#00a0a0" },
  { name: "Green", seed: "#1f9d5b" },
  { name: "Lime", seed: "#7aa000" },
];
const shapes: MaterialShapeName[] = ["clover-4", "sunny", "cookie-9", "flower", "gem", "puffy", "heart", "soft-burst"];

/* ----------------------------------------------------------------- icons -- */

const icons = {
  chats: "M4.5 5.5h15a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H11L6.5 21v-3.5h-2A1.5 1.5 0 0 1 3 16V7a1.5 1.5 0 0 1 1.5-1.5Z",
  phone: "M7 3.5h2.5l1.5 4.5-2 1.5a11.5 11.5 0 0 0 5.5 5.5l1.5-2 4.5 1.5V17a3.5 3.5 0 0 1-3.5 3.5A13.5 13.5 0 0 1 3.5 7 3.5 3.5 0 0 1 7 3.5Z",
  people: "M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 19.5c.4-3.3 3-5 6.5-5s6.1 1.7 6.5 5M16 4.9a3.5 3.5 0 0 1 0 6.2M18 14.9c2 .7 3.2 2.3 3.5 4.6",
  person: "M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c.5-3.8 3.5-5.8 7.5-5.8s7 2 7.5 5.8",
  video: "M5 6.5h9A1.5 1.5 0 0 1 15.5 8v8a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 16V8A1.5 1.5 0 0 1 5 6.5ZM15.5 10.5l5-3v9l-5-3",
  videoOff: "M10 6.5h4A1.5 1.5 0 0 1 15.5 8v5M15.5 10.5l5-3v9l-2.5-1.5M14.5 17.3 14 17.5H5A1.5 1.5 0 0 1 3.5 16V8c0-.6.3-1.1.8-1.3M3.5 3.5l17 17",
  more: "M12 5.5v.01M12 12v.01M12 18.5v.01",
  back: "M19.5 12h-15m6-6-6 6 6 6",
  close: "m6.5 6.5 11 11m0-11-11 11",
  edit: "M12 5H6.5A2.5 2.5 0 0 0 4 7.5v10A2.5 2.5 0 0 0 6.5 20h10a2.5 2.5 0 0 0 2.5-2.5V12M10 14l.5-3L18 3.5 20.5 6 13 13.5Z",
  plus: "M12 5v14M5 12h14",
  pin: "M9 3.5h6l-.8 6 3.3 3.5v1.5h-11V13L9.8 9.5ZM12 14.5v6",
  mute: "M9.5 18.5a2.5 2.5 0 0 0 5 0M8.5 5.2A5.5 5.5 0 0 1 17.5 9.5c0 2.3.4 3.9 1 5M15.5 15.5H4.5c1.2-1.3 2-3 2-6 0-.5.1-1 .2-1.5M3.5 3.5l17 17",
  bell: "M9.5 18.5a2.5 2.5 0 0 0 5 0M6.5 9.5a5.5 5.5 0 0 1 11 0c0 3 .8 4.7 2 6h-15c1.2-1.3 2-3 2-6Z",
  archive: "M3.5 5h17v4h-17ZM5 9v9.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V9M10 13h4",
  read: "M3.5 12.5 7.5 17l8-10M11.5 16l1 1 8-10",
  unread: "M19.5 11.5V16a1.5 1.5 0 0 1-1.5 1.5h-7L6.5 21v-3.5H5A1.5 1.5 0 0 1 3.5 16V7A1.5 1.5 0 0 1 5 5.5h8.5M19 6.5a1 1 0 1 1 0-.01",
  trash: "M4.5 6.5h15M9.5 6.5v-2h5v2M6.5 6.5l.8 13h9.4l.8-13M10 10.5v5M14 10.5v5",
  reply: "M9.5 7 4.5 12l5 5M5 12h9.5a5 5 0 0 1 5 5v.5",
  forward: "m14.5 7 5 5-5 5M19 12H9.5a5 5 0 0 0-5 5v.5",
  copy: "M9 8.5h9.5A1.5 1.5 0 0 1 20 10v9.5a1.5 1.5 0 0 1-1.5 1.5H9A1.5 1.5 0 0 1 7.5 19.5V10A1.5 1.5 0 0 1 9 8.5ZM4 15V4.5A1.5 1.5 0 0 1 5.5 3H15",
  poll: "M4 6h16M4 12h10M4 18h6",
  play: "M8 5.5v13l10.5-6.5Z",
  pause: "M8.5 5.5v13M15.5 5.5v13",
  mic: "M12 14.5a3 3 0 0 0 3-3v-5a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3ZM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3",
  micOff: "M9 9.5v2a3 3 0 0 0 4.5 2.6M15 11V6.5a3 3 0 0 0-5.8-1M5.5 11.5a6.5 6.5 0 0 0 10 5.5M18.5 11.5c0 1-.2 1.9-.6 2.7M12 18v3M3.5 3.5l17 17",
  image: "M7 4.5h10A2.5 2.5 0 0 1 19.5 7v10a2.5 2.5 0 0 1-2.5 2.5H7A2.5 2.5 0 0 1 4.5 17V7A2.5 2.5 0 0 1 7 4.5ZM5 16.5l4-4.5 5.5 7M13 16.5l2.5-2.5 3.5 3.5M15 8.7v.01",
  file: "M13.5 3.5h-6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8.5ZM13.5 3.5v5h5",
  smile: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM8.5 14c.8 1.3 2 2 3.5 2s2.7-.7 3.5-2M9.3 9.7v.01M14.7 9.7v.01",
  incoming: "M17.5 6.5l-11 11M7 9v8.5h8.5",
  outgoing: "M6.5 17.5l11-11M17 15V6.5H8.5",
  minimize: "m6 9.5 6 6 6-6",
  check: "m5.5 12.5 4.5 4.5 9-10",
  search: "m20 20-4.6-4.6M17.5 10.75a6.75 6.75 0 1 1-13.5 0 6.75 6.75 0 0 1 13.5 0Z",
  palette: "M12 3.5a8.5 8.5 0 1 0 0 17c1.5 0 2-1 1.6-2.2-.6-1.6.3-2.8 2-2.8h2.4c1.6 0 2.5-1.3 2.5-3.5 0-4.7-3.8-8.5-8.5-8.5ZM7.5 12v.01M9.5 8v.01M14.5 8v.01",
};
type IconName = keyof typeof icons;
/** These point somewhere, so they turn around where people read from right to left. */
const directional = new Set<IconName>(["back", "reply", "forward", "incoming", "outgoing"]);

/** Swap these for your icon set. */
function Icon({ name, filled, className }: { name: IconName; filled?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={name === "more" ? 3 : 1.9} strokeLinecap="round" strokeLinejoin="round" className={cn("size-6 shrink-0", directional.has(name) && "rtl:-scale-x-100", className)}>
      <path d={icons[name]} />
    </svg>
  );
}

/* ----------------------------------------------------------------- clock -- */

const DAY = 86_400_000;

/** Times in the reader's language. The server can't know their time zone, so that comes once the page is live. */
function useClock(demo: boolean, latest: number) {
  const [now, setNow] = React.useState(demo ? demoStart : latest);
  const [here, setHere] = React.useState(false);
  const opened = React.useRef(0);
  const read = React.useCallback(() => (demo ? demoStart + performance.now() - opened.current : Date.now()), [demo]);
  React.useEffect(() => {
    opened.current = performance.now();
    setHere(true);
    if (!demo) setNow(read());
    const timer = setInterval(() => setNow(read()), 20_000);
    return () => clearInterval(timer);
  }, [demo, read]);

  return React.useMemo(() => {
    const language = here ? undefined : "en-US";
    const timeZone = demo || !here ? "UTC" : undefined;
    const format = (options: Intl.DateTimeFormatOptions) => {
      const formatter = new Intl.DateTimeFormat(language, { ...options, timeZone });
      return (at: number) => formatter.format(at);
    };
    const [time, weekday, short, date] = [format({ hour: "numeric", minute: "2-digit" }), format({ weekday: "long" }), format({ day: "numeric", month: "short" }), format({ day: "numeric", month: "long" })];
    const calendar = new Intl.DateTimeFormat("en-CA", { timeZone });
    const dayOf = (at: number) => Date.parse(calendar.format(at));
    const days = (at: number) => Math.round((dayOf(now) - dayOf(at)) / DAY);
    /** "Today", "Yesterday", "Sunday", "20 December" */
    const day = (at: number) => (days(at) <= 0 ? "Today" : days(at) === 1 ? "Yesterday" : days(at) < 7 ? weekday(at) : date(at));
    return {
      read,
      time,
      day,
      dayOf,
      /** For lists: the time today, then the day. */
      when: (at: number) => (days(at) <= 0 ? time(at) : days(at) < 7 ? day(at) : short(at)),
      seen: (at: number) => `Last seen ${days(at) <= 1 ? day(at).toLowerCase() : `on ${day(at)}`} at ${time(at)}`,
    };
  }, [demo, here, now, read]);
}

/** 1:05 */
const length = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/* ----------------------------------------------------------------- store -- */

let count = 0;
const newId = (kind: string) => `${kind}-${Date.now().toString(36)}-${++count}`;
/** How far a message has come. It never goes back, whatever order the news arrives in. */
const progress = ["failed", "sending", "sent", "delivered", "seen"];
const further = (now: ChatMessage["status"], next: ChatMessage["status"]) => (next === "failed" ? now === "sending" : progress.indexOf(next!) > progress.indexOf(now ?? "sending")) ? next : now;

function useStore(props: MessengerBlockProps, { measured, compact, wide }: { measured: boolean; compact: boolean; wide: boolean }) {
  const demo = props.chats === undefined;
  const [server] = React.useState(() => (demo ? createDemo() : undefined));
  const [me, setMe] = React.useState<Person>(props.me ?? demoMe);
  const [people, setPeople] = React.useState<Person[]>(props.people ?? (demo ? demoPeople : []));
  const [chats, setChats] = React.useState<OpenChat[]>(props.chats ?? demoChats);
  const clock = useClock(demo, React.useMemo(() => Math.max(0, ...(props.chats ?? []).flatMap(({ messages }) => messages.map(({ at }) => at))), [props.chats]));
  const snackbar = useSnackbar();

  const [section, setSection] = React.useState<Section>("chats");
  const [chatId, setChatId] = React.useState<string | null>(() => props.defaultChatId ?? chats.find(({ archived, unread }) => !archived && !unread)?.id ?? null);
  const [personId, setPersonId] = React.useState<string | null>(null);
  /** On phones: whether the chat or person covers the list. */
  const [open, setOpen] = React.useState(false);
  /** Opened beside the chat or over it. One that was beside it doesn't jump over it when the window gets narrow. */
  const [opened, setOpened] = React.useState<false | "beside" | "over">(false);
  const details = wide ? opened !== false : opened === "over";
  const setDetails = React.useCallback((next: boolean) => setOpened(next && (wide ? "beside" : "over")), [wide]);
  React.useLayoutEffect(() => {
    if (wide) setOpened((now) => now && "beside");
  }, [wide]);
  const [dialog, setDialog] = React.useState<DialogState | null>(null);
  const [jump, setJump] = React.useState<{ id: string } | null>(null);

  // For what outlives a render: timers, sockets and promises.
  const latest = React.useRef({ props, chats, me, clock });
  React.useLayoutEffect(() => {
    latest.current = { props, chats, me, clock };
  });

  const edit = React.useCallback((id: string, change: (chat: OpenChat) => OpenChat) => setChats((now) => now.map((chat) => (chat.id === id ? change(chat) : chat))), []);
  const editMessage = React.useCallback(
    (id: string, messageId: string, change: (message: Entry) => Entry) => edit(id, (chat) => ({ ...chat, messages: chat.messages.map((message) => (message.id === messageId ? change(message) : message)) })),
    [edit],
  );
  /** Puts it last, but above anyone who's still typing. */
  const append = React.useCallback(
    (id: string, message: Entry, change?: Partial<OpenChat>) =>
      edit(id, (chat) => {
        const typing = chat.messages.filter((other) => other.typing);
        return { ...chat, ...change, messages: [...chat.messages.filter((other) => !other.typing), message, ...typing] };
      }),
    [edit],
  );

  const live = React.useMemo<MessengerLive>(
    () => ({
      message: (id, incoming) => {
        const message: Entry = { ...incoming, at: incoming.at ?? latest.current.clock.read() };
        const mine = message.from === latest.current.me.id;
        edit(id, (chat) => {
          if (chat.messages.some((other) => other.id === message.id)) return { ...chat, messages: chat.messages.map((other) => (other.id === message.id ? { ...other, ...message, status: further(other.status, message.status) } : other)) };
          const dots = chat.messages.find(({ typing, from }) => typing && from === message.from);
          const others = chat.messages.filter((other) => other !== dots);
          // The dots at the end grow into the message.
          const last = dots === chat.messages.at(-1);
          return { ...chat, archived: chat.archived && chat.muted, unread: (chat.unread ?? 0) + (mine ? 0 : 1), messages: [...others, { ...message, key: last ? dots?.key : undefined }] };
        });
      },
      typing: (id, from, on) =>
        edit(id, (chat) => {
          const others = chat.messages.filter((message) => !(message.typing && message.from === from));
          // Servers repeat it while someone keeps typing.
          if (on && others.length < chat.messages.length) return chat;
          const key = newId("typing");
          return { ...chat, messages: on ? [...others, { id: key, key, from, at: latest.current.clock.read(), typing: true }] : others };
        }),
      status: (id, messageId, status) =>
        editMessage(id, messageId, (message) => ({ ...message, status: further(message.status, status) })),
      reaction: (id, messageId, person, reaction) =>
        editMessage(id, messageId, (message) => {
          const { [person]: _, ...reactions } = message.reactions ?? {};
          return { ...message, reactions: reaction ? { ...reactions, [person]: reaction } : reactions };
        }),
      person: (id, change) =>
        setPeople((now) => (now.some((person) => person.id === id) ? now.map((person) => (person.id === id ? { ...person, ...change } : person)) : change.name ? [...now, { ...change, id, name: change.name }] : now)),
      chat: (chat) => setChats((now) => (now.some(({ id }) => id === chat.id) ? now.map((other) => (other.id === chat.id ? chat : other)) : [chat, ...now])),
    }),
    [edit, editMessage],
  );

  React.useEffect(() => {
    const { connect } = latest.current.props;
    return (connect ?? server?.connect)?.(live) ?? undefined;
  }, [live, server]);

  /* ----------------------------------------------------------- sending -- */

  const attached = React.useRef(new Map<string, { files: File[]; voice?: File }>());
  const made = React.useRef<string[]>([]);
  React.useEffect(() => () => made.current.splice(0).forEach((url) => URL.revokeObjectURL(url)), []);
  const urlOf = (file: File) => {
    const url = URL.createObjectURL(file);
    made.current.push(url);
    return url;
  };

  const underway = React.useRef(new Set<string>());
  const deliver = async (id: string, message: ChatMessage) => {
    const { onSend } = latest.current.props;
    if (underway.current.has(message.id)) return;
    underway.current.add(message.id);
    try {
      if (onSend) await onSend(id, message, attached.current.get(message.id) ?? { files: [] });
      else await server?.send(id, message, latest.current.chats.find((chat) => chat.id === id)?.people ?? []);
      live.status(id, message.id, "sent");
      attached.current.delete(message.id);
    } catch {
      live.status(id, message.id, "failed");
    } finally {
      underway.current.delete(message.id);
    }
  };
  const retry = (id: string, message: ChatMessage) => {
    if (message.status !== "failed") return;
    const again: ChatMessage = { ...message, status: "sending" };
    editMessage(id, message.id, (now) => ({ ...now, status: "sending" }));
    void deliver(id, again);
  };
  const send = (id: string, content: Partial<ChatMessage>, attachments?: { files: File[]; voice?: File }) => {
    const message: ChatMessage = { ...content, id: newId("message"), from: me.id, at: clock.read(), status: "sending" };
    if (attachments) attached.current.set(message.id, attachments);
    append(id, message, { draft: undefined, archived: false });
    void deliver(id, message);
  };

  /* ---------------------------------------------------------- changing -- */

  const later = React.useRef(new Map<number, () => void>());
  React.useEffect(() => {
    const { current } = later;
    return () =>
      current.forEach((commit, timer) => {
        clearTimeout(timer);
        current.delete(timer);
        commit();
      });
  }, []);
  /** Done on screen right away, and for good once there's no way back. */
  const undoable = (message: string, undo: () => void, commit: () => void) => {
    const timer = window.setTimeout(() => {
      later.current.delete(timer);
      commit();
    }, 10_000);
    later.current.set(timer, commit);
    snackbar.show({
      message,
      action: {
        label: "Undo",
        onClick: () => {
          if (!later.current.delete(timer)) return;
          clearTimeout(timer);
          undo();
        },
      },
    });
  };

  const changeChat = (id: string, change: Partial<Chat>) => {
    const chat = latest.current.chats.find((other) => other.id === id);
    if (!chat) return;
    edit(id, (now) => ({ ...now, ...change }));
    props.onChatChange?.({ ...chat, ...change }, change);
  };
  const addChat = (chat: Chat) => {
    setChats((now) => [chat, ...now]);
    props.onChatChange?.(chat, chat);
    openChat(chat.id);
  };
  const removeChat = (chat: OpenChat) => {
    setChats((now) => now.filter(({ id }) => id !== chat.id));
    if (chatId === chat.id) {
      setChatId(null);
      setOpen(false);
      setDetails(false);
    }
    undoable(chat.name ? "You left the group" : "Chat deleted", () => setChats((now) => (now.some(({ id }) => id === chat.id) ? now : [...now, chat])), () => latest.current.props.onChatDelete?.(chat.id));
  };
  const archive = (chat: OpenChat) => {
    const archived = !chat.archived;
    const change: Partial<Chat> = archived && chat.pinned ? { archived, pinned: false } : { archived };
    edit(chat.id, (now) => ({ ...now, ...change }));
    undoable(
      archived ? "Chat archived" : "Back in your chats",
      () => edit(chat.id, (now) => ({ ...now, archived: chat.archived, pinned: chat.pinned })),
      () => latest.current.props.onChatChange?.({ ...(latest.current.chats.find(({ id }) => id === chat.id) ?? chat), ...change }, change),
    );
  };
  const removeMessage = (id: string, message: Entry) => {
    const index = latest.current.chats.find((chat) => chat.id === id)?.messages.findIndex((other) => other.id === message.id) ?? -1;
    if (index < 0) return;
    edit(id, (chat) => ({ ...chat, messages: chat.messages.filter((other) => other.id !== message.id) }));
    undoable(
      "Message deleted",
      () => edit(id, (chat) => (chat.messages.some((other) => other.id === message.id) ? chat : { ...chat, messages: [...chat.messages.slice(0, index), message, ...chat.messages.slice(index)] })),
      () => latest.current.props.onMessageDelete?.(id, message.id),
    );
  };
  const changeMessage = (id: string, message: ChatMessage) => {
    editMessage(id, message.id, (now) => ({ ...now, ...message }));
    props.onMessageChange?.(id, message);
  };

  /* -------------------------------------------------------- navigation -- */

  function openChat(id: string, message?: string) {
    setSection("chats");
    setChatId(id);
    setOpen(true);
    setJump(message ? { id: message } : null);
  }
  const openPerson = (id: string) => {
    if (id === me.id) return;
    setSection((now) => (now === "chats" ? "people" : now));
    setPersonId(id);
    setOpen(true);
    if (!wide) setDetails(false);
  };
  const chatWith = (id: string) => chats.find((chat) => !chat.name && chat.people[0] === id);
  /** The chat with someone, started if there's none yet. */
  const startChat = (id: string): Chat => {
    const known = chatWith(id);
    if (known) {
      openChat(known.id);
      return known;
    }
    const chat: Chat = { id: newId("chat"), people: [id], messages: [] };
    addChat(chat);
    return chat;
  };

  const chat = chats.find(({ id }) => id === chatId);
  // What's on screen has been read.
  const reading = measured && section === "chats" && !!chat?.unread && (!compact || open);
  React.useLayoutEffect(() => {
    if (reading && chatId) changeChat(chatId, { unread: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reading, chatId, chat?.unread]);

  const person = React.useCallback((id: string) => (id === me.id ? me : (people.find((other) => other.id === id) ?? { id, name: "Someone" })), [me, people]);
  /** Name and face of a chat: the group's own, or the other person's. */
  const look = (of: Chat) => {
    if (of.name) return { title: of.name, face: of as FaceProps["of"], color: of.color };
    const other = person(of.people[0]!);
    return { title: other.name, face: other as FaceProps["of"], color: of.color ?? other.color };
  };

  return {
    ...{ me, setMe, people, chats, chat, clock, compact, live },
    ...{ section, setSection, chatId, personId, open, setOpen, details, setDetails, setOpened, dialog, setDialog, jump },
    ...{ person, look, chatWith, openChat, openPerson, startChat },
    ...{ send, urlOf, append, changeChat, addChat, removeChat, archive, removeMessage, changeMessage, retry, edit, setPeople },
    ...{ onCall: props.onCall, onCallEnd: props.onCallEnd, onCallToggle: props.onCallToggle, onPersonAdd: props.onPersonAdd, onPresenceChange: props.onPresenceChange },
  };
}

type Store = ReturnType<typeof useStore> & ReturnType<typeof useCalls>;
const StoreContext = React.createContext<Store | null>(null);
const useMessenger = () => React.use(StoreContext)!;

/* ----------------------------------------------------------------- calls -- */

interface ActiveCall {
  id: string;
  chatId: string;
  kind: CallKind;
  state: "calling" | "live" | "ended";
  /** When it was picked up, by `performance.now()`. */
  since?: number;
  stream?: MediaStream;
  muted: boolean;
  camera: boolean;
  /** The browser doesn't let us have the camera. */
  blocked?: boolean;
}

function useCalls({ chats, append, onCall, onCallEnd, onCallToggle, me, clock }: ReturnType<typeof useStore>) {
  const [call, setCall] = React.useState<ActiveCall | null>(null);
  const [small, setSmall] = React.useState(false);
  const line = React.useRef<AbortController>(undefined);
  React.useEffect(() => () => line.current?.abort(), []);
  // The chat was deleted, and the call goes with it.
  const gone = !!call && !chats.some(({ id }) => id === call.chatId);
  React.useEffect(() => {
    if (!gone) return;
    line.current?.abort();
    setCall(null);
  }, [gone]);

  /** What the chat remembers of it. */
  const log = (chatId: string, entry: NonNullable<ChatMessage["call"]>) => {
    const message: ChatMessage = { id: newId("call"), from: me.id, at: clock.read(), call: entry };
    append(chatId, message);
    onCallEnd?.(chatId, message);
  };
  const toggle = (what: "muted" | "camera", on: boolean, change?: Partial<ActiveCall>) => {
    setCall((now) => now && { ...now, ...change, [what]: on });
    onCallToggle?.(what === "muted" ? "microphone" : "camera", what === "muted" ? !on : on);
  };

  const hangUp = () => {
    if (!call || call.state === "ended") return;
    line.current?.abort();
    const seconds = call.since === undefined ? undefined : Math.max(1, Math.round((performance.now() - call.since) / 1000));
    log(call.chatId, { kind: call.kind, seconds });
    setCall({ ...call, state: "ended" });
    setTimeout(() => setCall((now) => (now?.id === call.id ? null : now)), small ? 0 : 900);
  };
  const startCall = async (chat: Chat, kind: CallKind) => {
    if (call && call.state !== "ended") return setSmall(false);
    const controller = (line.current = new AbortController());
    const next: ActiveCall = { id: newId("line"), chatId: chat.id, kind, state: "calling", muted: false, camera: kind === "video" };
    setSmall(false);
    setCall(next);
    try {
      const stream = onCall ? await onCall(chat, { kind, signal: controller.signal }) : await new Promise<void>((resolve) => setTimeout(resolve, 3200));
      if (!controller.signal.aborted) setCall((now) => ({ ...(now?.id === next.id ? now : next), state: "live", since: performance.now(), stream: stream ?? undefined }));
    } catch {
      if (controller.signal.aborted) return;
      log(chat.id, { kind });
      setCall({ ...next, state: "ended" });
      setTimeout(() => setCall((now) => (now?.id === next.id ? null : now)), 1600);
    }
  };
  return { call: gone ? null : call, startCall, hangUp, toggle, small, setSmall };
}

/* ----------------------------------------------------------------- faces -- */

const faces = {
  xs: "size-6 text-label-small",
  sm: "size-8 text-label-medium",
  md: "size-10 text-title-medium",
  lg: "size-12 text-title-medium",
  xl: "size-16 text-title-large",
  hero: "size-32 text-display-medium",
};

interface FaceProps {
  of: Partial<Pick<Person, "color" | "shape" | "photo" | "presence">> & Pick<Chat, "icon"> & { name: string };
  size?: keyof typeof faces;
  /** A dot for who's online or away. */
  dot?: boolean;
  /** Draws this shape instead of their own. */
  shape?: MaterialShapeName;
  className?: string;
}

/** "Ines" for Ines Duarte. Anything longer or shorter than two words is said in full: Mum, Fern Street Dental. */
const firstName = (name: string) => {
  const words = name.trim().split(/\s+/);
  return words.length === 2 ? words[0]! : name;
};
const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return ((words[0]?.[0] ?? "") + (words.length > 1 ? words.at(-1)![0] : "")).toUpperCase();
};

/** A person or group. Someone who's online opens into their own shape, and folds back into a circle when they leave. */
function Face({ of, size = "md", dot, shape, className }: FaceProps) {
  const scheme = of.color ? schemeOf(of.color) : undefined;
  const here = of.icon !== undefined || of.presence === "online" || of.presence === "away";
  const name = shape ?? (here ? (of.shape ?? "cookie-7") : "circle");
  return (
    <span
      aria-hidden="true"
      data-slot="messenger-face"
      style={scheme && ({ "--face": role(scheme, "primaryContainer"), "--on-face": role(scheme, "onPrimaryContainer") } as React.CSSProperties)}
      className={cn("relative inline-grid shrink-0 place-items-center text-(--on-face) select-none [--face:var(--ex-color-primary-container)] [--on-face:var(--ex-color-on-primary-container)]", faces[size], className)}
    >
      {of.photo ? (
        <Avatar src={of.photo} alt="" shape={name} className="size-full" />
      ) : (
        <>
          <Shape name={name} speed="slow" className="absolute inset-0 size-full! text-(--face)" />
          <span className={cn("relative", of.icon ? "text-[1.25em]" : "font-semibold tracking-normal")}>{of.icon ?? initials(of.name)}</span>
        </>
      )}
      {dot && here && !of.icon && (
        <span
          className={cn(
            "absolute end-[7%] bottom-[7%] size-3 rounded-shape-full ring-2 ring-(--pane,var(--ex-color-surface)) transition-[scale] spring-spatial-fast starting:scale-0",
            of.presence === "online" ? "bg-primary" : "bg-outline",
          )}
        />
      )}
    </span>
  );
}

/* ---------------------------------------------------------- small pieces -- */

const lastOf = (chat: OpenChat) => chat.messages.filter(({ typing }) => !typing).at(-1);

/** What a message shows, in a few words. */
function useGist() {
  const { person, me } = useMessenger();
  return ({ text, media, files, voice, poll, contact, call, note, from }: ChatMessage): { icon?: IconName; text: string } => {
    if (note) return { text: note };
    if (call) return { icon: call.kind === "video" ? "video" : "phone", text: describeCall(call, from === me.id) };
    if (media) return { icon: "image", text: text || (media.length === 1 ? (media[0]!.type === "video" ? "Video" : "Photo") : `${media.length} photos`) };
    if (voice) return { icon: "mic", text: `Voice message, ${length(voice.duration)}` };
    if (poll) return { icon: "poll", text: poll.question };
    if (contact) return { icon: "person", text: person(contact).name };
    if (files?.length) return { icon: "file", text: text || files[0]!.name };
    return { text: text ?? "" };
  };
}

function describeCall({ kind, seconds }: NonNullable<ChatMessage["call"]>, mine: boolean) {
  const word = kind === "video" ? "video call" : "call";
  if (seconds === undefined) return mine ? `${word === "call" ? "Call" : "Video call"}, no answer` : `Missed ${word}`;
  return `${kind === "video" ? "Video call" : "Call"}, ${length(seconds)}`;
}

function usePresence() {
  const { clock } = useMessenger();
  return ({ presence, about }: Person) => (presence === "online" ? "Online" : presence === "away" ? "Away" : presence ? clock.seen(presence) : (about ?? ""));
}

function IconButton({ label, icon, ...props }: { label: string; icon: IconName } & Omit<React.ComponentProps<typeof Button>, "children" | "size" | "aria-label" | "icon">) {
  return (
    <Tooltip content={label}>
      <Button size="icon" variant="standard" {...props} aria-label={label}>
        <Icon name={icon} />
      </Button>
    </Tooltip>
  );
}

function Title({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-2 ps-2">
      <h2 className="truncate text-headline-medium-emphasized">{children}</h2>
      {action}
    </header>
  );
}

/** Rows that trade places glide there. Call `measure` when something else moved them. */
function useGlide(order: string) {
  const root = React.useRef<HTMLDivElement>(null);
  const tops = React.useRef(new Map<string, number>());
  const { animate } = useMotion();
  const measure = () => {
    const before = tops.current;
    tops.current = new Map();
    root.current?.querySelectorAll<HTMLElement>("[data-row]").forEach((row) => tops.current.set(row.dataset.row!, row.offsetTop));
    return before;
  };
  React.useLayoutEffect(() => {
    const before = measure();
    root.current?.querySelectorAll<HTMLElement>("[data-row]").forEach((row) => {
      const by = (before.get(row.dataset.row!) ?? row.offsetTop) - row.offsetTop;
      if (!by) return;
      const move = animate(row, { transform: [`translateY(${by}px)`, "translateY(0px)"] });
      void move.finished.then(move.cancel, () => {});
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order]);
  return { root, measure };
}

/* ------------------------------------------------------------- chat list -- */

type Filter = "all" | "unread" | "groups" | "archived";

function ChatList() {
  const store = useMessenger();
  const { chats, setDialog, me } = store;
  const [filter, setFilter] = React.useState<Filter>("all");
  const at = (chat: OpenChat) => lastOf(chat)?.at ?? Infinity;
  const current = chats.filter(({ archived }) => !archived);
  const unread = current.filter((chat) => chat.unread);
  const archived = chats.length - current.length;
  const shown = { all: current, unread, groups: current.filter(({ name }) => name), archived: chats.filter(({ archived }) => archived) }[filter].slice().sort((a, b) => at(b) - at(a));
  const pinned = filter === "all" ? chats.filter((chat) => chat.pinned && !chat.archived) : [];
  const rows = shown.filter((chat) => !pinned.includes(chat));
  const { root, measure } = useGlide(rows.map(({ id }) => id).join());

  return (
    <>
      <div className="flex shrink-0 flex-col gap-3 px-3 pb-2">
        {filter === "archived" ? (
          <header className="flex h-16 shrink-0 items-center gap-1">
            <IconButton label="Back to your chats" icon="back" onClick={() => setFilter("all")} />
            <h2 className="truncate text-headline-medium-emphasized">Archive</h2>
          </header>
        ) : (
          <>
            <Title action={store.compact && <MeButton />}>Chats</Title>
            <ChatSearch />
            <div role="group" aria-label="Show" className="flex gap-2 pb-1">
              {(["all", "unread", "groups"] as const).map((one) => (
                <FilterChip key={one} pressed={filter === one} onPressedChange={() => setFilter(one)}>
                  {{ all: "All", unread: "Unread", groups: "Groups" }[one]}
                  {one === "unread" && unread.length > 0 && <RollingNumber value={unread.length} className="ms-1 tabular-nums" />}
                </FilterChip>
              ))}
            </div>
          </>
        )}
      </div>
      <ScrollArea fade className="min-h-0 flex-1 [&_[data-slot=scroll-area-content]]:min-w-0!">
        <div ref={root} className="relative px-3 pt-1 pb-24 @2xl/shell:pb-4">
          {pinned.length > 0 && (
            <ul role="list" aria-label="Pinned" className="mb-3 grid grid-cols-4 gap-1">
              {pinned.map((chat) => (
                <PinnedChat key={chat.id} chat={chat} />
              ))}
            </ul>
          )}
          {rows.length > 0 && (
            <SwipeActionsGroup aria-label={filter === "archived" ? "Archive" : "Chats"}>
              {rows.map((chat) => (
                <ChatRow key={chat.id} chat={chat} onLeave={measure} />
              ))}
            </SwipeActionsGroup>
          )}
          {filter === "all" && archived > 0 && (
            <button type="button" onClick={() => setFilter("archived")} className={cn(pressable, "mt-2 flex h-12 w-full items-center gap-3 rounded-shape-large px-6 text-label-large text-on-surface-variant")}>
              <Icon name="archive" className="size-5" />
              <span className="flex-1">Archive</span>
              {archived}
            </button>
          )}
          {!shown.length && (
            <EmptyState
              scene={filter === "unread" ? "done" : "nothing"}
              title={{ all: "No chats yet", unread: "All caught up", groups: "No groups yet", archived: "Nothing archived" }[filter]}
              description={{ all: `Say hello to someone, ${firstName(me.name)}.`, unread: "You’ve read everything.", groups: "Bring a few people together.", archived: "Swipe a chat aside to put it away." }[filter]}
            >
              {filter === "groups" || filter === "all" ? (
                <Button variant="tonal" onClick={() => setDialog({ kind: filter === "all" ? "chat" : "group" })}>
                  {filter === "all" ? "New chat" : "New group"}
                </Button>
              ) : (
                <Button variant="tonal" onClick={() => setFilter("all")}>
                  Show all chats
                </Button>
              )}
            </EmptyState>
          )}
        </div>
      </ScrollArea>
    </>
  );
}

/** Long messages are cut, so start near what was found. */
function snippet(text: string, query: string) {
  const at = text.toLowerCase().indexOf(query.trim().toLowerCase());
  return at > 16 ? `…${text.slice(text.lastIndexOf(" ", at - 8) + 1)}` : text;
}

const pressable = "state-layer focus-ring relative isolate cursor-pointer text-start";

function PinnedChat({ chat }: { chat: OpenChat }) {
  const { look, openChat, chatId, compact } = useMessenger();
  const { title, face } = look(chat);
  const typing = chat.messages.some((message) => message.typing);
  const selected = chat.id === chatId && !compact;
  return (
    <li className="min-w-0">
      <button
        type="button"
        aria-current={selected || undefined}
        aria-label={`${title}${chat.unread ? `, ${chat.unread} unread` : ""}`}
        onClick={() => openChat(chat.id)}
        className={cn(
          pressable,
          "flex w-full flex-col items-center gap-1.5 rounded-shape-large px-1 pt-2.5 pb-2 text-label-medium transition-[background-color,border-radius] spring-spatial-fast [--pane:var(--ex-color-surface-container)]",
          "@2xl/shell:aria-[current]:rounded-shape-extra-large @2xl/shell:aria-[current]:bg-secondary-container @2xl/shell:aria-[current]:text-on-secondary-container @2xl/shell:aria-[current]:[--pane:var(--ex-color-secondary-container)]",
        )}
      >
        <span className="relative">
          <Face of={face} size="xl" dot className="transition-[scale] spring-spatial-default @2xl/shell:in-aria-[current]:scale-95" />
          {!!chat.unread && <Badge key={chat.unread} count={chat.unread} className="absolute -top-0.5 -end-1 h-5 min-w-5 animate-pop bg-primary text-on-primary ring-2 ring-(--pane)" />}
        </span>
        <span className="flex max-w-full items-center gap-1">
          {typing ? <Dots /> : <span dir="auto" className="truncate">{chat.name ?? firstName(title)}</span>}
        </span>
      </button>
    </li>
  );
}

function ChatRow({ chat, onLeave }: { chat: OpenChat; onLeave: () => void }) {
  const store = useMessenger();
  const { look, openChat, chatId, compact, clock, archive, changeChat, me, person } = store;
  const gist = useGist();
  const { title, face } = look(chat);
  const last = lastOf(chat);
  const typing = chat.messages.find((message) => message.typing);
  const selected = chat.id === chatId && !compact;
  const said = last && gist(last);
  const who = last && !last.note && !last.call && (last.from === me.id ? undefined : chat.name ? firstName(person(last.from).name) : undefined);

  return (
    <SwipeActions
      data-row={chat.id}
      start={{ label: chat.unread ? "Read" : "Unread", icon: <Icon name={chat.unread ? "read" : "unread"} />, onAction: () => changeChat(chat.id, { unread: chat.unread ? 0 : 1 }) }}
      end={[
        {
          label: chat.archived ? "Unarchive" : "Archive",
          icon: <Icon name="archive" />,
          color: "tertiary",
          dismiss: true,
          onAction: () => {
            onLeave();
            archive(chat);
          },
        },
        { label: chat.muted ? "Unmute" : "Mute", icon: <Icon name={chat.muted ? "bell" : "mute"} />, color: "neutral", onAction: () => changeChat(chat.id, { muted: !chat.muted }) },
      ]}
    >
      <div
        data-selected={selected ? "" : undefined}
        className={cn(
          "relative rounded-shape-extra-small bg-surface transition-[background-color,border-radius] spring-spatial-fast group-first/swipe:rounded-t-shape-large-increased group-last/swipe:rounded-b-shape-large-increased",
          "[--pane:var(--ex-color-surface)] @2xl/shell:data-selected:rounded-shape-extra-large @2xl/shell:data-selected:bg-secondary-container @2xl/shell:data-selected:text-on-secondary-container @2xl/shell:data-selected:[--pane:var(--ex-color-secondary-container)]",
        )}
      >
        <button type="button" aria-current={selected || undefined} onClick={() => openChat(chat.id)} className={cn(pressable, "flex w-full items-center gap-3 rounded-[inherit] px-3 py-2.5")}>
          <Face of={face} size="lg" dot />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex items-baseline gap-2">
              <span className={cn("min-w-0 flex-1 truncate", chat.unread ? "text-title-medium-emphasized" : "text-title-medium")}>{title}</span>
              {last && (
                <span className={cn("shrink-0 text-label-small transition-opacity spring-effects-fast not-pointer-coarse:group-hover/swipe:opacity-0 group-has-data-popup-open/swipe:opacity-0", chat.unread ? "text-primary" : "text-on-surface-variant")}>
                  {clock.when(last.at)}
                </span>
              )}
            </span>
            <span className={cn("flex h-5 items-center gap-1 text-body-medium", chat.unread ? "text-on-surface" : "text-on-surface-variant")}>
              {typing ? (
                <span className="flex min-w-0 flex-1 items-center gap-1.5 text-primary">
                  <Dots />
                  {chat.name && <span className="truncate">{firstName(person(typing.from).name)}</span>}
                </span>
              ) : (
                <>
                  {chat.draft ? (
                    <span className="min-w-0 flex-1 truncate">
                      <span className="text-tertiary">Draft: </span>
                      {chat.draft}
                    </span>
                  ) : (
                    <>
                      {last?.from === me.id && last.status && <BubbleStatus status={last.status} showLabel={false} />}
                      <span className="flex min-w-0 flex-1 items-center gap-1">
                        {who && <span className="shrink-0">{who}:</span>}
                        {said?.icon && <Icon name={said.icon} className={cn("size-4", last?.call && last.from !== me.id && last.call.seconds === undefined && "text-error")} />}
                        <span dir="auto" className="min-w-0 flex-1 truncate rtl:text-right">{said?.text}</span>
                      </span>
                    </>
                  )}
                </>
              )}
              {chat.muted && <Icon name="mute" className="size-4 text-on-surface-variant" />}
              {!!chat.unread && (
                <Badge key={chat.unread} count={chat.unread} label={`${chat.unread} unread`} className={cn("h-5 min-w-5 animate-pop", chat.muted ? "bg-surface-container-highest text-on-surface-variant" : "bg-primary text-on-primary")} />
              )}
            </span>
          </span>
        </button>
        <ChatMenu
          chat={chat}
          trigger={
            <Button
              size="icon-xs"
              variant="standard"
              aria-label={`More for ${title}`}
              className="absolute end-1.5 top-1 opacity-0 transition-opacity spring-effects-fast group-hover/swipe:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100 pointer-coarse:hidden"
            >
              <Icon name="more" />
            </Button>
          }
        />
      </div>
    </SwipeActions>
  );
}

/** Someone is typing. */
function Dots() {
  return (
    <span className="flex h-4 items-center gap-1">
      <span className="sr-only">Typing</span>
      {[0, 1, 2].map((i) => (
        <span key={i} aria-hidden="true" style={{ animationDelay: `${i * 0.16}s` }} className="size-1.5 rounded-shape-full bg-current motion-safe:[animation:ex-loading-bounce_1.4s_var(--ex-easing-standard)_infinite]" />
      ))}
    </span>
  );
}

function ChatMenu({ chat, trigger, children }: { chat: OpenChat; trigger: React.ReactElement; children?: React.ReactNode }) {
  const { changeChat, archive, setDialog } = useMessenger();
  return (
    <Menu>
      <MenuTrigger render={trigger} />
      <MenuContent align="end" className="min-w-52">
        {children}
        <MenuItem icon={<Icon name="pin" />} onClick={() => changeChat(chat.id, { pinned: !chat.pinned, archived: false })}>
          {chat.pinned ? "Unpin" : "Pin"}
        </MenuItem>
        <MenuItem icon={<Icon name={chat.muted ? "bell" : "mute"} />} onClick={() => changeChat(chat.id, { muted: !chat.muted })}>
          {chat.muted ? "Unmute" : "Mute"}
        </MenuItem>
        <MenuItem icon={<Icon name="archive" />} onClick={() => archive(chat)}>
          {chat.archived ? "Unarchive" : "Archive"}
        </MenuItem>
        <MenuSeparator />
        <MenuItem icon={<Icon name="trash" />} className="text-error" onClick={() => setDialog({ kind: "delete", chatId: chat.id })}>
          {chat.name ? "Leave group" : "Delete chat"}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

/** Finds chats, people and anything that was ever said. */
function ChatSearch() {
  const { chats, people, look, openChat, startChat, chatWith, person, me, clock } = useMessenger();
  const [query, setQuery] = React.useState("");
  const chosen = React.useRef(false);
  const items = React.useMemo(() => {
    if (!query.trim()) return [];
    return [
      { label: "Chats", items: chats.map((chat): SearchItem => ({ value: `chat ${chat.id}`, label: look(chat).title, icon: <Face of={look(chat).face} size="xs" />, onSelect: () => openChat(chat.id) })) },
      { label: "People", items: people.filter(({ id }) => !chatWith(id)).map((one): SearchItem => ({ value: `person ${one.id}`, label: one.name, supportingText: one.about, icon: <Face of={one} size="xs" />, onSelect: () => startChat(one.id) })) },
      {
        label: "Messages",
        items: chats.flatMap((chat) =>
          [...chat.messages].reverse().flatMap((message): SearchItem[] => {
            const text = message.text ?? message.poll?.question ?? message.files?.[0]?.name;
            if (!text || message.typing) return [];
            const by = message.from === me.id ? "You" : person(message.from).name;
            return [{ value: `message ${message.id}`, label: snippet(text, query), supportingText: chat.name ? `${by} in ${chat.name}` : message.from === me.id ? `You to ${look(chat).title}` : by, trailing: clock.when(message.at), icon: <Face of={look(chat).face} size="xs" />, onSelect: () => openChat(chat.id, message.id) }];
          }),
        ),
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, chats, people]);
  return (
    <Search
      label="Search chats"
      size="sm"
      items={items}
      autoHighlight
      value={query}
      onValueChange={(next) => {
        // Choosing one would leave its name in the field.
        setQuery(chosen.current ? "" : next);
        chosen.current = false;
      }}
      onSelect={() => (chosen.current = true)}
      emptyText="Nobody and nothing by that name"
      className="[&_[data-slot=search-bar]]:bg-surface"
    />
  );
}

/* ---------------------------------------------------------- calls, people -- */

const tileButton = "group-data-[variant=segmented]/list:bg-surface group-data-[variant=segmented]/list:data-selected:rounded-shape-extra-large";

function CallList() {
  const { chats, look, me, clock, personId, openPerson, openChat, compact, startCall } = useMessenger();
  const [missed, setMissed] = React.useState(false);
  const calls = chats
    .flatMap((chat) => chat.messages.flatMap((message) => (message.call ? [{ chat, ...message, call: message.call }] : [])))
    .filter(({ from, call }) => !missed || (from !== me.id && call.seconds === undefined))
    .sort((a, b) => b.at - a.at);
  return (
    <>
      <div className="flex shrink-0 flex-col gap-3 px-3 pb-2">
        <Title action={compact && <MeButton />}>Calls</Title>
        <div role="group" aria-label="Show" className="flex gap-2 pb-1">
          <FilterChip pressed={!missed} onPressedChange={() => setMissed(false)}>
            All
          </FilterChip>
          <FilterChip pressed={missed} onPressedChange={() => setMissed(true)}>
            Missed
          </FilterChip>
        </div>
      </div>
      <ScrollArea fade className="min-h-0 flex-1 [&_[data-slot=scroll-area-content]]:min-w-0!">
        <div className="px-3 pt-1 pb-24 @2xl/shell:pb-4">
          {calls.length ? (
            <ul role="list" aria-label="Calls" className="flex flex-col gap-0.5">
              {calls.map(({ id, chat, from, at, call }) => {
                const { title, face } = look(chat);
                const mine = from === me.id;
                const lost = !mine && call.seconds === undefined;
                const selected = !compact && !chat.name && chat.people[0] === personId;
                return (
                  <li
                    key={id}
                    data-selected={selected ? "" : undefined}
                    className="flex items-center rounded-shape-extra-small bg-surface pe-2 transition-[background-color,border-radius] spring-spatial-fast [--pane:var(--ex-color-surface)] first:rounded-t-shape-large-increased last:rounded-b-shape-large-increased data-selected:rounded-shape-extra-large data-selected:bg-secondary-container"
                  >
                    <button type="button" onClick={() => (chat.name ? openChat(chat.id) : openPerson(chat.people[0]!))} className={cn(pressable, "flex min-w-0 flex-1 items-center gap-3 rounded-[inherit] py-2.5 ps-3")}>
                      <Face of={face} size="lg" />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className={cn("truncate text-title-medium", lost && "text-error")}>{title}</span>
                        <span className="flex items-center gap-1 text-body-medium text-on-surface-variant">
                          <Icon name={mine ? "outgoing" : "incoming"} className={cn("size-4", lost && "text-error")} />
                          <span className="sr-only">{lost ? "Missed," : mine ? "Outgoing," : "Incoming,"}</span>
                          <span className="truncate">
                            {clock.day(at)}, {clock.time(at)}
                            {call.seconds !== undefined && ` · ${length(call.seconds)}`}
                          </span>
                        </span>
                      </span>
                    </button>
                    <IconButton label={`Call ${title}`} icon={call.kind === "video" ? "video" : "phone"} onClick={() => void startCall(chat, call.kind)} />
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState scene={missed ? "done" : "nothing"} title={missed ? "None missed" : "No calls yet"} description={missed ? "You picked up every time." : "Calls you make and get show up here."} />
          )}
        </div>
      </ScrollArea>
    </>
  );
}

const byName = (a: Person, b: Person) => a.name.localeCompare(b.name);
const letterOf = ({ name }: Person) => name.trim()[0]?.toUpperCase() ?? "#";

function PeopleList() {
  const { people, personId, openPerson, compact, setDialog } = useMessenger();
  const presence = usePresence();
  const [query, setQuery] = React.useState("");
  const found = people.filter(({ name, phone }) => `${name} ${phone ?? ""}`.toLowerCase().includes(query.trim().toLowerCase())).sort(byName);
  const letters = [...new Set(found.map(letterOf))].map((letter) => ({ letter, those: found.filter((one) => letterOf(one) === letter) }));
  return (
    <>
      <div className="flex shrink-0 flex-col gap-3 px-3 pb-2">
        <Title action={compact && <MeButton />}>Contacts</Title>
        <TextField label="Search contacts" labelPlacement="outside" placeholder="Search contacts" variant="pill" size="sm" leadingIcon={<Icon name="search" />} clearable value={query} onValueChange={setQuery} onClear={() => setQuery("")} className="[&_label]:sr-only [&_[data-slot=text-field-container]]:border-transparent [&_[data-slot=text-field-container]]:bg-surface" />
      </div>
      <ScrollArea fade className="min-h-0 flex-1 [&_[data-slot=scroll-area-content]]:min-w-0!">
        <div className="flex flex-col gap-3 px-3 pt-1 pb-24 @2xl/shell:pb-4">
          {letters.map(({ letter, those }) => (
            <section key={letter} aria-label={letter}>
              <h3 aria-hidden="true" className="px-3 pb-1 text-title-small text-primary">
                {letter}
              </h3>
              <List variant="segmented">
                {those.map((one) => (
                  <ListItem
                    key={one.id}
                    render={<button type="button" />}
                    selected={one.id === personId && !compact}
                    onClick={() => openPerson(one.id)}
                    leading={<Face of={one} dot />}
                    headline={one.name}
                    supportingText={presence(one)}
                    className={cn(tileButton, "min-h-16 gap-3 ps-3 [--pane:var(--ex-color-surface)] data-selected:[--pane:var(--ex-color-secondary-container)]")}
                  />
                ))}
              </List>
            </section>
          ))}
          {!found.length && (
            <EmptyState scene="search" announce title="Nobody by that name" description="Try another spelling, or add them.">
              <Button variant="tonal" onClick={() => setDialog({ kind: "person" })}>
                New contact
              </Button>
            </EmptyState>
          )}
        </div>
      </ScrollArea>
    </>
  );
}

/* ------------------------------------------------------------------ chat -- */

/** Messages someone sends within this time go together, in ms. */
const RUN = 10 * 60_000;

function ChatPane({ chat, focus }: { chat: OpenChat; focus: React.RefObject<boolean> }) {
  const store = useMessenger();
  const { look, person, clock, me, jump, setOpen, details, setDetails, startCall, compact, changeChat, send, retry, urlOf, setDialog } = store;
  const gist = useGist();
  const presence = usePresence();
  const { title } = look(chat);
  const pane = React.useRef<HTMLElement>(null);
  const field = React.useRef<HTMLTextAreaElement>(null);
  const id = React.useId();
  const [answering, setAnswering] = React.useState<ChatMessage | null>(null);
  /** Where the unread ones began when this was opened. */
  const [newFrom] = React.useState(() => (chat.unread ? chat.messages.filter(({ typing, from }) => !typing && from !== me.id).at(-chat.unread)?.id : undefined));
  const [newCount] = React.useState(chat.unread);

  // What was typed waits in the list.
  const draft = React.useRef(chat.draft);
  const keep = React.useRef(() => {});
  React.useEffect(() => {
    keep.current = () => draft.current !== chat.draft && changeChat(chat.id, { draft: draft.current || undefined });
  });
  React.useEffect(() => () => keep.current(), []);

  React.useEffect(() => {
    if (focus.current) field.current?.focus();
    focus.current = false;
  }, [focus]);
  React.useEffect(() => {
    if (!jump) return;
    const timer = setTimeout(() => {
      // A press lets go of the end of the chat, which it otherwise keeps to.
      pane.current?.querySelector<HTMLElement>("[data-slot=conversation]")?.click();
      goToBubble(id + jump.id);
    }, 80);
    return () => clearTimeout(timer);
  }, [jump, id]);

  const typing = chat.messages.filter((message) => message.typing).map(({ from }) => firstName(person(from).name));
  const members = [...chat.people.map((one) => firstName(person(one).name)), "you"];
  const subtitle = typing.length ? `${typing.join(" and ")} ${typing.length > 1 ? "are" : "is"} typing` : chat.name ? members.join(", ") : presence(person(chat.people[0]!));

  const mentions = React.useMemo<MentionSource[] | undefined>(
    () => (chat.name ? [{ trigger: "@", label: "People", items: chat.people.map(person).map((one) => ({ value: one.id, label: one.name, supportingText: one.about, icon: <Face of={one} size="xs" /> })) }] : undefined),
    [chat.name, chat.people, person],
  );
  const submit = ({ text, files, voice, mentions: named }: OutgoingMessage) => {
    const seen = files.filter((file) => isPicture(file) || file.type.startsWith("video/"));
    const others = files.filter((file) => !seen.includes(file));
    send(
      chat.id,
      {
        text: text || undefined,
        mentions: named.length ? [...new Set(named.map(({ item }) => item.value))] : undefined,
        replyTo: answering?.id,
        media: seen.length ? seen.map((file) => ({ src: urlOf(file), alt: file.name, type: isPicture(file) ? "image" : "video" })) : undefined,
        files: others.length ? others.map((file) => ({ name: file.name, size: file.size, url: urlOf(file) })) : undefined,
        voice: voice && { src: urlOf(voice.file), duration: voice.duration, levels: voice.levels },
      },
      { files, voice: voice?.file },
    );
    draft.current = "";
    setAnswering(null);
  };

  /* Days, notes and calls stand between the messages; the rest goes in runs. */
  const blocks: Array<{ key: string; notice: React.ReactNode } | { key: string; run: Entry[] }> = [];
  let before: Entry | undefined;
  for (const message of chat.messages) {
    const key = message.key ?? message.id;
    if (!before || clock.dayOf(before.at) !== clock.dayOf(message.at)) blocks.push({ key: `day ${key}`, notice: clock.day(message.at) });
    if (message.id === newFrom) blocks.push({ key: "new", notice: <span className="flex h-7 items-center rounded-shape-full bg-tertiary-container px-3 text-on-tertiary-container">{newCount === 1 ? "New message" : `${newCount} new messages`}</span> });
    const last = blocks.at(-1);
    if (message.note) blocks.push({ key, notice: message.note });
    else if (message.call) blocks.push({ key, notice: <CallNotice message={message} onCall={() => void startCall(chat, message.call!.kind)} /> });
    else if (last && "run" in last && last.run[0]!.from === message.from && message.at - last.run.at(-1)!.at < RUN) last.run.push(message);
    else blocks.push({ key, run: [message] });
    before = message;
  }
  const lastOfMine = chat.messages.filter(({ from, call }) => from === me.id && !call).at(-1)?.id;
  const answers = lastOf(chat)?.answers;

  return (
    <section ref={pane} aria-label={title} className="flex min-h-0 min-w-0 flex-1 animate-fade-in flex-col [--pane:var(--ex-color-surface)]">
      <header className="flex h-18 shrink-0 items-center px-1.5 @2xl/shell:gap-1 @2xl/shell:px-3">
        {compact && <IconButton label="Back to the chats" icon="back" onClick={() => setOpen(false)} />}
        <button type="button" data-details="" aria-expanded={details} aria-label={`${title}, details`} onClick={() => setDetails(!details)} className={cn(pressable, "flex min-w-0 flex-1 items-center gap-2.5 rounded-shape-large p-1.5 @2xl/shell:gap-3 @2xl/shell:p-2")}>
          <Face of={look(chat).face} size="lg" className="max-@2xl/shell:size-10" />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-title-medium @2xl/shell:text-title-large">{title}</span>
            <span className={cn("truncate text-body-medium transition-colors spring-effects-default", typing.length ? "text-primary" : "text-on-surface-variant")}>{subtitle}</span>
          </span>
        </button>
        <IconButton label="Video call" icon="video" onClick={() => void startCall(chat, "video")} />
        <IconButton label="Voice call" icon="phone" onClick={() => void startCall(chat, "voice")} />
        <ChatMenu
          chat={chat}
          trigger={
            <Button size="icon" variant="standard" aria-label="More">
              <Icon name="more" />
            </Button>
          }
        >
          <MenuItem icon={<Icon name={chat.name ? "people" : "person"} />} onClick={() => setDetails(true)}>
            Details
          </MenuItem>
        </ChatMenu>
      </header>

      <Conversation labels={{ log: title }}>
        <BubbleThread className="@container/chat mx-auto mt-auto max-w-3xl gap-4 px-4 pt-6 pb-3">
          {!chat.messages.length && (
            <EmptyState media={<Face of={look(chat).face} size="hero" />} title={chat.name ? `${title} is ready` : `Say hello to ${firstName(title)}`} description={chat.name ? members.join(", ") : person(chat.people[0]!).about} />
          )}
          {blocks.map((block) => {
            if ("notice" in block) return <BubbleNotice key={block.key}>{block.notice}</BubbleNotice>;
            const { from, at } = block.run[0]!;
            const mine = from === me.id;
            const writer = person(from);
            const mark = block.run.find((message) => message.id === lastOfMine);
            return (
              <BubbleGroup
                key={block.key}
                align={mine ? "end" : "start"}
                name={chat.name || mine ? writer.name : undefined}
                time={
                  <>
                    {!chat.name && !mine && <span className="sr-only">{writer.name} </span>}
                    {clock.time(at)}
                  </>
                }
                avatar={chat.name && !mine ? <Face of={writer} size="sm" /> : undefined}
                footer={mark?.status && <BubbleStatus status={mark.status} onRetry={() => retry(chat.id, mark)} />}
              >
                {block.run.map((message) => (
                  <MessageBubble key={message.key ?? message.id} chat={chat} message={message} id={id} onReply={() => setAnswering(message)} />
                ))}
              </BubbleGroup>
            );
          })}
          {answers && (
            <div role="group" aria-label="Answers" className="flex flex-wrap justify-end gap-2">
              {answers.map((text) => (
                <Bubble key={text} align="end" variant="outlined">
                  <BubbleContent render={<button type="button" onClick={() => send(chat.id, { text })} />}>{text}</BubbleContent>
                </Bubble>
              ))}
            </div>
          )}
        </BubbleThread>
        <ConversationScrollButton />
      </Conversation>

      <MessageInput
        ref={field}
        className="mx-auto max-w-3xl px-3 pt-1 pb-3 @2xl/shell:px-4 @2xl/shell:pb-4"
        placeholder={`Message ${chat.name ?? firstName(title)}`}
        defaultValue={chat.draft}
        onValueChange={(value) => void (draft.current = value)}
        onSend={submit}
        maxSize={50e6}
        maxFiles={20}
        dropTarget={pane}
        mentions={mentions}
        reply={answering && { name: answering.from === me.id ? "You" : person(answering.from).name, text: gist(answering).text, media: thumbnail(answering, gist(answering).icon) }}
        onReplyDismiss={() => setAnswering(null)}
        voice
        menu={
          <>
            <MenuItem icon={<Icon name="poll" />} onClick={() => setDialog({ kind: "poll", chatId: chat.id })}>
              Poll
            </MenuItem>
            <MenuItem icon={<Icon name="person" />} onClick={() => setDialog({ kind: "share", chatId: chat.id })}>
              Contact
            </MenuItem>
          </>
        }
        tools={<EmojiButton />}
      />
    </section>
  );
}

function CallNotice({ message, onCall }: { message: ChatMessage; onCall: () => void }) {
  const { me, clock } = useMessenger();
  const { call, from, at } = message;
  const missed = from !== me.id && call!.seconds === undefined;
  return (
    <button type="button" onClick={onCall} aria-label={`${describeCall(call!, from === me.id)} at ${clock.time(at)}. Call back`} className={cn(pressable, "flex h-9 items-center gap-2 rounded-shape-full bg-surface-container-high ps-3 pe-4 text-label-large", missed ? "text-error" : "text-on-surface")}>
      <Icon name={call!.kind === "video" ? "video" : "phone"} className="size-4.5" />
      {describeCall(call!, from === me.id)}
      <span className="text-label-small text-on-surface-variant">{clock.time(at)}</span>
    </button>
  );
}

/** What a message shows, in small, for the reply that quotes it. Plain text has nothing to show. */
function thumbnail({ media }: ChatMessage, icon?: IconName) {
  const first = media?.[0];
  if (first && first.type !== "video") return <img src={first.thumbnail ?? first.src} alt="" />;
  return icon && <Icon name={icon} />;
}

/** Beside the list on a tablet there's room for one button next to a bubble. The menu behind it has the others. */
const narrow = { bubble: "@max-md/chat:not-pointer-coarse:max-w-[calc(100%-5.5rem)]!", action: "@max-md/chat:not-pointer-coarse:hidden" };

function MessageBubble({ chat, message, id, onReply }: { chat: OpenChat; message: Entry; id: string; onReply: () => void }) {
  const { person, me, changeMessage, removeMessage, setDialog } = useMessenger();
  const gist = useGist();
  const [menu, setMenu] = React.useState(false);
  const { from, text, media, files, voice, poll, contact, typing, reactions = {}, forwarded } = message;
  const mine = from === me.id;
  const answered = message.replyTo ? chat.messages.find((other) => other.id === message.replyTo) : undefined;
  const others: Record<string, number> = {};
  for (const [who, reaction] of Object.entries(reactions)) if (who !== me.id) others[reaction] = (others[reaction] ?? 0) + 1;
  const { [me.id]: ownReaction = null, ...theirs } = reactions;
  const names = chat.people.map((one) => person(one).name).concat(me.name);

  return (
    <Bubble id={id + message.id} className={narrow.bubble}>
      {media && <BubbleGallery items={media} />}
      {files?.map((file, i) => (
        <BubbleContent key={i} render={file.url ? <a href={file.url} download={file.name} /> : undefined} className="no-underline!">
          <span className="flex items-center gap-3">
            <span className="grid h-11 w-9 shrink-0 place-items-center rounded-shape-small bg-current/12 text-[0.625rem] font-bold">{extension(file.name)}</span>
            <span className="min-w-0">
              <span className="block text-title-small wrap-anywhere">{file.name}</span>
              <span className="block text-body-small opacity-80">{formatSize(file.size)}</span>
            </span>
          </span>
        </BubbleContent>
      ))}
      {contact && <ContactCard person={person(contact)} />}
      {poll && <PollCard poll={poll} onVote={(next) => changeMessage(chat.id, { ...message, poll: next })} />}
      {(text || typing || voice || (answered && !media)) && (
        <BubbleContent typing={mine ? undefined : !!typing} typingLabel={`${person(from).name} is typing`}>
          {forwarded && (
            <span className="mb-1 flex items-center gap-1 text-label-medium opacity-80">
              <Icon name="forward" className="size-4" /> Forwarded
            </span>
          )}
          {answered && (
            <BubbleReply name={answered.from === me.id ? "You" : person(answered.from).name} media={thumbnail(answered, gist(answered).icon)} to={id + answered.id}>
              {gist(answered).text}
            </BubbleReply>
          )}
          {voice && <VoiceNote voice={voice} />}
          {text && (/https?:|@/.test(text) ? <Rich text={text} names={names} /> : text)}
        </BubbleContent>
      )}
      {!typing && (
        <>
          <BubbleReactions value={ownReaction} onValueChange={(next) => changeMessage(chat.id, { ...message, reactions: next ? { ...theirs, [me.id]: next } : theirs })} others={others} />
          <BubbleActions>
            <BubbleAction label="Reply" onClick={onReply} className={narrow.action}>
              <Icon name="reply" />
            </BubbleAction>
            <Menu open={menu} onOpenChange={setMenu}>
              {/* data-open keeps the buttons in sight while the menu is. */}
              <MenuTrigger data-open={menu ? "" : undefined} render={<BubbleAction label="More" />}>
                <Icon name="more" />
              </MenuTrigger>
              <MenuContent align={mine ? "end" : "start"} className="min-w-44">
                <MenuItem icon={<Icon name="reply" />} onClick={onReply}>
                  Reply
                </MenuItem>
                <MenuItem icon={<Icon name="forward" />} onClick={() => setDialog({ kind: "forward", message })}>
                  Forward
                </MenuItem>
                {text && (
                  <MenuItem icon={<Icon name="copy" />} onClick={() => void navigator.clipboard?.writeText(text)}>
                    Copy
                  </MenuItem>
                )}
                <MenuItem icon={<Icon name="trash" />} className="text-error" onClick={() => removeMessage(chat.id, message)}>
                  Delete
                </MenuItem>
              </MenuContent>
            </Menu>
          </BubbleActions>
        </>
      )}
    </Bubble>
  );
}

/** Links can be pressed, and mentions stand out. */
function Rich({ text, names }: { text: string; names: string[] }) {
  // The longest first, so "Ana Maria" isn't taken for "Ana".
  const mention = [...names].sort((a, b) => b.length - a.length).map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  return text.split(new RegExp(`(https?://[^\\s]+[^\\s.,;:!?)]|@(?:${mention}))`)).map((part, i) =>
    i % 2 === 0 ? (
      part
    ) : part[0] === "@" ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      <a key={i} href={part} target="_blank" rel="noreferrer">
        {part.replace(/^https?:\/\/(www\.)?/, "")}
      </a>
    ),
  );
}

const speeds = [1, 1.5, 2];
/** Only one plays at a time. */
let playingNow: HTMLAudioElement | undefined;

function VoiceNote({ voice }: { voice: NonNullable<ChatMessage["voice"]> }) {
  const audio = React.useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = React.useState(false);
  const [at, setAt] = React.useState(0);
  const [speed, setSpeed] = React.useState(1);
  const { src, duration, levels } = voice;
  // As many bars as fit, each the loudest moment of its part.
  const bars = React.useMemo(
    () => Array.from({ length: 32 }, (_, i) => Math.max(0.1, ...levels.slice(Math.floor((i / 32) * levels.length), Math.max(Math.ceil(((i + 1) / 32) * levels.length), 1)))),
    [levels],
  );
  React.useEffect(() => {
    if (!playing) return;
    let frame = requestAnimationFrame(function follow() {
      setAt(audio.current?.currentTime ?? 0);
      frame = requestAnimationFrame(follow);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  // Not heard any longer once its chat is closed.
  React.useEffect(() => {
    const element = audio.current;
    return () => {
      element?.pause();
      if (playingNow === element) playingNow = undefined;
    };
  }, []);

  const found = React.useRef<Promise<string>>(undefined);
  const ready = async () => {
    const element = audio.current!;
    if (!element.src) {
      const url = await (found.current ??= Promise.resolve(typeof src === "string" ? src : src()));
      if (!element.src) element.src = url;
    }
    element.playbackRate = speed;
    return element;
  };
  const toggle = async () => {
    const element = await ready();
    if (!element.isConnected) return;
    if (!element.paused) return element.pause();
    if (playingNow !== element) playingNow?.pause();
    playingNow = element;
    await element.play().catch(() => {});
  };

  return (
    <span className="flex items-center gap-3 whitespace-nowrap">
      <audio ref={audio} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setAt(0)} />
      <ToggleButton size="icon" variant="filled" pressed={playing} onPressedChange={() => void toggle()} aria-label="Play the voice message" className="-ms-1.5">
        <Icon name={playing ? "pause" : "play"} filled={!playing} />
      </ToggleButton>
      <span className="relative flex h-8 min-w-0 items-center gap-0.5 rounded-shape-small outline-offset-4 outline-current has-focus-visible:outline-2">
        {bars.map((bar, i) => (
          <span key={i} aria-hidden="true" style={{ height: `${bar * 100}%` }} className={cn("w-0.75 min-w-px rounded-shape-full bg-current transition-opacity spring-effects-fast", i / 32 >= at / duration && at > 0 && "opacity-35")} />
        ))}
        <input
          type="range"
          aria-label="Position"
          aria-valuetext={`${length(at)} of ${length(duration)}`}
          min={0}
          max={duration}
          step={0.1}
          value={at}
          data-swipe-ignore=""
          onChange={async ({ target }) => {
            const to = Number(target.value);
            setAt(to);
            (await ready()).currentTime = to;
          }}
          className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0"
        />
      </span>
      <span className="flex w-9 shrink-0 justify-center text-label-medium tabular-nums">
        {at > 0 ? (
          <button
            type="button"
            aria-label={`Speed ${speed}×`}
            onClick={() => {
              const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length]!;
              setSpeed(next);
              if (audio.current) audio.current.playbackRate = next;
            }}
            className={cn(pressable, "h-6 animate-pop rounded-shape-full bg-current/12 px-2")}
          >
            {speed}×
          </button>
        ) : (
          length(duration)
        )}
      </span>
    </span>
  );
}

function PollCard({ poll, onVote }: { poll: Poll; onVote: (poll: Poll) => void }) {
  const { me, person } = useMessenger();
  const voters = new Set(poll.options.flatMap(({ votes }) => votes)).size;
  const vote = (id: string) =>
    onVote({
      ...poll,
      options: poll.options.map((option) => {
        const had = option.votes.includes(me.id);
        const others = option.votes.filter((who) => who !== me.id);
        if (option.id === id) return { ...option, votes: had ? others : [...others, me.id] };
        return poll.multiple ? option : { ...option, votes: others };
      }),
    });
  return (
    <BubbleContent>
      <span role="group" aria-label={poll.question} className="flex w-72 max-w-full flex-col gap-1.5 whitespace-normal">
        <span className="text-title-medium">{poll.question}</span>
        <span className="mb-1 text-body-small opacity-80">{poll.multiple ? "Choose as many as you like" : "Choose one"}</span>
        {poll.options.map(({ id, label, votes }) => {
          const mine = votes.includes(me.id);
          return (
            <button key={id} type="button" aria-pressed={mine} onClick={() => vote(id)} className={cn(pressable, "flex min-h-11 items-center gap-2.5 overflow-hidden rounded-shape-medium bg-current/8 py-1.5 ps-2.5 pe-3 text-body-medium transition-[border-radius] spring-spatial-fast aria-pressed:rounded-shape-large-increased")}>
              <span aria-hidden="true" style={{ scale: `${voters ? votes.length / voters : 0} 1` }} className="absolute inset-0 -z-1 origin-left bg-current/14 transition-[scale] spring-spatial-default rtl:origin-right" />
              <span aria-hidden="true" className={cn("grid size-5 shrink-0 place-items-center border-2 border-current", poll.multiple ? "rounded-shape-extra-small" : "rounded-shape-full")}>
                <Icon name="check" className={cn("size-3.5 transition-[scale] spring-spatial-fast", !mine && "scale-0")} />
              </span>
              <span className="min-w-0 flex-1">{label}</span>
              <span className="flex -space-x-2 rtl:space-x-reverse">
                {votes.slice(-3).map((who) => (
                  <Face key={who} of={person(who)} shape="circle" size="xs" className="animate-pop" />
                ))}
              </span>
              <span className="text-label-large">
                <RollingNumber value={votes.length} />
                <span className="sr-only"> {votes.length === 1 ? "vote" : "votes"}</span>
              </span>
            </button>
          );
        })}
      </span>
    </BubbleContent>
  );
}

function ContactCard({ person }: { person: Person }) {
  const { openPerson } = useMessenger();
  return (
    <BubbleContent render={<button type="button" onClick={() => openPerson(person.id)} />}>
      <span className="flex min-w-48 items-center gap-3">
        <Face of={person} size="lg" />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-title-medium">{person.name}</span>
          <span className="truncate text-body-medium opacity-80">{person.phone}</span>
        </span>
      </span>
    </BubbleContent>
  );
}

const emoji = "😄 😂 🥲 😍 😘 😎 🤔 😴 😮 😢 😡 🥳 👍 👏 🙏 💪 👀 🫶 ❤️ 🔥 ✨ 🎉 🎂 ☕ 🍕 🌧️ ☀️ 🚲 🏡 🐶".split(" ");

function EmojiButton() {
  const { insert, disabled } = useMessageInput();
  const [open, setOpen] = React.useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button size="icon" variant="standard" aria-label="Emoji" disabled={disabled} />}>
        <Icon name="smile" />
      </PopoverTrigger>
      <PopoverContent side="top" align="end" aria-label="Emoji" className="grid w-auto grid-cols-6 gap-0 p-2">
        {emoji.map((one) => (
          <button
            key={one}
            type="button"
            className={cn(pressable, "grid size-11 place-items-center rounded-shape-medium text-title-large")}
            onClick={() => {
              setOpen(false);
              insert(one);
            }}
          >
            {one}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

/* --------------------------------------------------------------- details -- */

const card = "rounded-shape-large bg-surface-container-low p-4";

/** Everything about a person or a group: beside a chat, or on its own page under Contacts and Calls. */
function Profile({ chat, person: given }: { chat?: OpenChat; person?: Person }) {
  const store = useMessenger();
  const { chats, person, look, startChat, startCall, changeChat, setDialog, openPerson, openChat, compact, section } = store;
  const presence = usePresence();
  const who = given ?? (chat && !chat.name ? person(chat.people[0]!) : undefined);
  const face: FaceProps["of"] = who ?? (chat as FaceProps["of"]);
  const inChat = section === "chats";
  const media = (chat?.messages.flatMap((message) => message.media ?? []) ?? []).reverse();
  const files = (chat?.messages.flatMap((message) => message.files ?? []) ?? []).reverse();
  const shared = who ? chats.filter((other) => other.name && other.people.includes(who.id)) : [];
  const call = (kind: CallKind) => {
    if (chat ?? who) void startCall(chat ?? startChat(who!.id), kind);
  };
  const [pose, setPose] = React.useState(0);

  return (
    <div className="flex flex-col gap-3 p-4 pt-2">
      <div className="flex flex-col items-center gap-1 pb-3 text-center">
        <button type="button" aria-label="Another shape" onClick={() => setPose((now) => now + 1)} className="mb-3 cursor-pointer rounded-shape-extra-large outline-offset-4 transition-[scale] spring-spatial-fast active:scale-90">
          <Face of={face} size="hero" shape={pose ? shapes[pose % shapes.length] : face.shape} />
        </button>
        <h3 className="text-headline-small-emphasized text-balance">{face.name}</h3>
        <p className="text-body-medium text-on-surface-variant">{who ? presence(who) : `${chat!.people.length + 1} people`}</p>
      </div>

      <ButtonGroup aria-label="Reach them" className="justify-center">
        {!inChat && who && (
          <Button icon={<Icon name="chats" />} onClick={() => startChat(who.id)}>
            Message
          </Button>
        )}
        <Button variant="tonal" icon={<Icon name="phone" />} onClick={() => call("voice")}>
          Call
        </Button>
        <Button variant="tonal" icon={<Icon name="video" />} onClick={() => call("video")}>
          Video
        </Button>
      </ButtonGroup>

      {who && (who.about || who.phone) && (
        <dl className={cn(card, "mt-1 flex flex-col gap-3")}>
          {[["About", who.about], ["Phone", who.phone]].map(
            ([term, value]) =>
              value && (
                <div key={term}>
                  <dt className="text-label-medium text-on-surface-variant">{term}</dt>
                  <dd className="text-body-large">{value}</dd>
                </div>
              ),
          )}
        </dl>
      )}

      {chat && inChat && <ChatColor chat={chat} />}

      {chat && inChat && (
        <div className={cn(card, "flex flex-col gap-1 py-2")}>
          {([["pinned", "Pin to the top"], ["muted", "Mute"]] as const).map(([key, label]) => (
            <label key={key} className="flex min-h-12 cursor-pointer items-center justify-between gap-4 text-body-large">
              {label}
              <Switch icons checked={!!chat[key]} onCheckedChange={(on) => changeChat(chat.id, { [key]: on })} />
            </label>
          ))}
        </div>
      )}

      {media.length > 0 && <SharedMedia items={media} title={face.name} />}

      {files.length > 0 && (
        <section className={card}>
          <h4 className="pb-2 text-title-small">Files</h4>
          {files.map((file, i) => (
            <a key={i} href={file.url} download={file.name} className={cn(pressable, "-mx-2 flex items-center gap-3 rounded-shape-medium p-2")}>
              <Icon name="file" className="text-primary" />
              <span className="min-w-0 flex-1 truncate text-body-medium">{file.name}</span>
              <span className="text-body-small text-on-surface-variant">{formatSize(file.size)}</span>
            </a>
          ))}
        </section>
      )}

      {chat?.name && (
        <section aria-label="People">
          <List variant="segmented">
            {chat.people.map(person).map((one) => (
              <ListItem key={one.id} render={<button type="button" />} onClick={() => openPerson(one.id)} leading={<Face of={one} dot />} headline={one.name} supportingText={presence(one)} className="min-h-16 gap-3 ps-3 group-data-[variant=segmented]/list:bg-surface-container-low" />
            ))}
          </List>
        </section>
      )}

      {shared.length > 0 && (
        <section aria-label="Groups you share">
          <h4 className="px-4 pb-1 text-title-small text-on-surface-variant">Groups you share</h4>
          <List variant="segmented">
            {shared.map((group) => (
              <ListItem key={group.id} render={<button type="button" />} onClick={() => openChat(group.id)} leading={<Face of={look(group).face} />} headline={group.name} supportingText={group.people.map((one) => firstName(person(one).name)).join(", ")} className="min-h-16 gap-3 ps-3 group-data-[variant=segmented]/list:bg-surface-container-low" />
            ))}
          </List>
        </section>
      )}

      {chat && inChat && (
        <Button variant="text" icon={<Icon name="trash" />} className="self-start text-error" onClick={() => setDialog({ kind: "delete", chatId: chat.id })}>
          {chat.name ? "Leave group" : "Delete chat"}
        </Button>
      )}
      {!compact && <span className="h-1" />}
    </div>
  );
}

/** Pick a color, and the whole chat changes with it. */
function ChatColor({ chat }: { chat: OpenChat }) {
  const { look, changeChat, edit } = useMessenger();
  const color = look(chat).color;
  const known = palette.some(({ seed }) => seed === color);
  return (
    <section className={card}>
      <h4 id={`color-${chat.id}`} className="pb-3 text-title-small">
        Chat color
      </h4>
      <div className="grid grid-cols-8 items-center gap-1.5">
        <RadioGroup aria-labelledby={`color-${chat.id}`} value={color ?? ""} onValueChange={(seed) => changeChat(chat.id, { color: seed as string })} className="contents">
          {palette.map(({ name, seed }) => {
            const scheme = schemeOf(seed);
            return (
              <BaseRadio.Root key={seed} value={seed} aria-label={name} style={{ "--swatch": role(scheme, "primary"), "--mark": role(scheme, "onPrimary") } as React.CSSProperties} className="focus-ring relative grid aspect-square cursor-pointer place-items-center rounded-shape-full text-(--swatch) transition-[scale] spring-spatial-fast after:absolute after:-inset-x-0.5 after:-inset-y-2 hover:scale-110 active:scale-90">
                <Shape name={seed === color ? "cookie-9" : "circle"} className={cn("absolute inset-0 size-full transition-[scale] spring-spatial-fast", seed === color && "scale-115")} />
                <Icon name="check" className={cn("relative size-5 text-(--mark) transition-[scale] spring-spatial-fast", seed !== color && "scale-0")} />
              </BaseRadio.Root>
            );
          })}
        </RadioGroup>
        <Popover>
          <PopoverTrigger render={<Button size="icon-xs" variant={known || !color ? "outlined" : "filled"} aria-label="Any other color" className="aspect-square size-auto after:absolute after:-inset-x-0.5 after:-inset-y-2" />}>
            <Icon name="palette" />
          </PopoverTrigger>
          <PopoverContent side="bottom" align="end" aria-label="Any other color" className="w-auto">
            {/* The chat follows while you turn the wheel, and is told once you let go. */}
            <ColorDial value={color ?? palette[0]!.seed} onValueChange={(seed) => edit(chat.id, (now) => ({ ...now, color: seed }))} onValueCommitted={(seed) => changeChat(chat.id, { color: seed })} />
          </PopoverContent>
        </Popover>
      </div>
    </section>
  );
}

function SharedMedia({ items, title }: { items: MediaItem[]; title: string }) {
  const grid = React.useRef<HTMLDivElement>(null);
  const [open, setOpen] = React.useState<number | null>(null);
  return (
    <section className={card}>
      <h4 className="pb-3 text-title-small">Photos and videos</h4>
      <div ref={grid} className="grid grid-cols-3 gap-0.5 overflow-hidden rounded-shape-medium">
        {items.map((item, i) => (
          <button key={i} type="button" aria-label={item.alt} aria-haspopup="dialog" onClick={() => setOpen(i)} className="focus-ring aspect-square cursor-pointer overflow-hidden rounded-shape-extra-small focus-visible:-outline-offset-4 *:size-full *:object-cover">
            {item.type === "video" ? <video src={`${item.src}#t=0.1`} muted playsInline preload="metadata" /> : <img src={item.thumbnail ?? item.src} alt="" />}
          </button>
        ))}
      </div>
      <MediaViewer items={items} open={open} onClose={() => setOpen(null)} origin={(i) => grid.current?.children[i] as HTMLElement} title={title} />
    </section>
  );
}

/* ----------------------------------------------------------- call screen -- */

function CallTime({ since }: { since: number }) {
  const [, tick] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => {
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, []);
  return <span className="tabular-nums">{length((performance.now() - since) / 1000)}</span>;
}

/** The microphone and the camera, on whatever color the call wears. */
const device = "bg-on-primary-container/12 text-on-primary-container data-pressed:bg-on-primary-container data-pressed:text-primary-container";

const callText = (call: ActiveCall) => (call.state === "live" ? <CallTime since={call.since!} /> : call.state === "calling" ? "Calling…" : "Call ended");
const ringing: MaterialShapeName[] = ["cookie-4", "cookie-6", "cookie-9", "soft-burst", "cookie-12", "clover-8"];

function CallScreen({ call }: { call: ActiveCall }) {
  const { chats, look, hangUp, setSmall, toggle } = useMessenger();
  const reducedMotion = useReducedMotion();
  const { muted, camera, blocked } = call;
  const chat = chats.find(({ id }) => id === call.chatId);
  const [beat, setBeat] = React.useState(0);
  const own = React.useRef<HTMLVideoElement>(null);
  const end = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    end.current?.focus({ preventScroll: true });
    // Once what's behind it can be reached again.
    return () => void setTimeout(() => before?.focus?.({ preventScroll: true }));
  }, []);

  // Their shape turns over while it rings, and settles when they pick up.
  React.useEffect(() => {
    if (call.state !== "calling" || reducedMotion) return;
    const timer = setInterval(() => setBeat((now) => now + 1), 750);
    return () => clearInterval(timer);
  }, [call.state, reducedMotion]);

  // Your own camera, to see how you look.
  const ended = call.state === "ended";
  React.useEffect(() => {
    if (!camera || ended) return;
    let stream: MediaStream | undefined;
    let gone = false;
    const release = () => stream?.getTracks().forEach((track) => track.stop());
    navigator.mediaDevices?.getUserMedia({ video: true }).then(
      (next) => {
        stream = next;
        if (gone) return release();
        if (own.current) own.current.srcObject = next;
      },
      () => !gone && toggle("camera", false, { blocked: true }),
    );
    return () => {
      gone = true;
      release();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, ended]);

  if (!chat) return null;
  const { title, face, color } = look(chat);
  const shape = call.state === "calling" ? ringing[beat % ringing.length]! : ended ? "circle" : (face.shape ?? "cookie-7");
  const showsThem = !!call.stream?.getVideoTracks().length;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${call.kind === "video" ? "Video call" : "Call"} with ${title}`}
      onKeyDown={(event) => event.key === "Escape" && setSmall(true)}
      style={wear(color)}
      className="absolute inset-0 flex flex-col items-center overflow-hidden bg-primary-container text-on-primary-container"
    >
      {call.stream && <Remote stream={call.stream} shown={showsThem} />}
      <div className="flex w-full p-3">
        <IconButton label="Back to the chats" icon="minimize" onClick={() => setSmall(true)} className="text-inherit" />
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
        {!showsThem && (
          <span className="relative grid size-56 place-items-center">
            {/* Echoes of the shape behind it. Once it stands still they turn, so they're round. */}
            {[1.5, 1.22].map((scale, i) => (
              <span key={scale} style={{ scale: ended ? 0.6 : scale }} className="absolute inset-0 transition-[scale,opacity] spring-spatial-slow">
                <Shape name={call.state === "calling" ? shape : "cookie-12"} speed="slow" className={cn("size-full text-on-primary-container/10 motion-safe:animate-[spin_40s_linear_infinite]", i && "motion-safe:[animation-direction:reverse]")} />
              </span>
            ))}
            <Face of={{ ...face, color: undefined }} size="hero" shape={shape} className="size-44 text-display-large [--face:var(--ex-color-on-primary-container)]! [--on-face:var(--ex-color-primary-container)]!" />
          </span>
        )}
        <span className={cn("flex flex-col gap-1", showsThem && "mt-auto rounded-shape-large bg-surface/80 px-5 py-3 text-on-surface")}>
          <span className="text-headline-large-emphasized text-balance">{title}</span>
          {/* Read out when it changes, but not every second. */}
          <span role={call.state === "live" ? undefined : "status"} className="text-title-medium">
            {callText(call)}
          </span>
          {blocked && <span className="text-body-medium">The camera can’t be used. Allow it in your browser’s settings.</span>}
        </span>
      </div>
      {camera && !ended && (
        <video ref={own} autoPlay muted playsInline aria-label="You" style={{ mask: shapeMask("cookie-9"), WebkitMask: shapeMask("cookie-9") }} className="absolute end-4 bottom-32 size-32 -scale-x-100 animate-pop bg-surface-container-highest object-cover @2xl/shell:size-44" />
      )}
      <ButtonGroup size="md" aria-label="Call" className="p-6 pb-8">
        <ToggleButton
          size="icon-md"
          variant="tonal"
          className={device}
          pressed={muted}
          onPressedChange={(next) => toggle("muted", next)}
          aria-label="Mute"
        >
          <Icon name={muted ? "micOff" : "mic"} />
        </ToggleButton>
        <ToggleButton
          size="icon-md"
          variant="tonal"
          className={device}
          pressed={camera}
          onPressedChange={(next) => toggle("camera", next, { blocked: false })}
          aria-label="Camera"
        >
          <Icon name={camera ? "video" : "videoOff"} />
        </ToggleButton>
        <Button ref={end} size="icon-md" width="wide" onClick={hangUp} aria-label="Hang up" className="bg-error text-on-error">
          <Icon name="phone" filled className="rotate-135" />
        </Button>
      </ButtonGroup>
    </div>
  );
}

/** The other side of the call. */
function Remote({ stream, shown }: { stream: MediaStream; shown: boolean }) {
  const video = React.useRef<HTMLVideoElement>(null);
  React.useEffect(() => {
    if (video.current) video.current.srcObject = stream;
  }, [stream]);
  return <video ref={video} autoPlay playsInline className={shown ? "absolute inset-0 size-full object-cover" : "sr-only"} />;
}

/* --------------------------------------------------------------- dialogs -- */

function Dialogs() {
  const store = useMessenger();
  const { dialog, setDialog, chats, people, look, send, startChat, addChat, openChat, removeChat } = store;
  // Stays the same while it closes.
  const shown = React.useRef(dialog);
  if (dialog) shown.current = dialog;
  const state = shown.current;
  const is = (kind: DialogState["kind"]) => ({ open: dialog?.kind === kind, onOpenChange: (open: boolean) => !open && setDialog(null) });
  const close = () => setDialog(null);
  const doomed = state?.kind === "delete" ? chats.find(({ id }) => id === state.chatId) : undefined;

  const everyone = (choose: (id: string) => void): CommandGroup => ({
    label: "People",
    items: [...people].sort(byName).map((one) => ({ value: one.id, label: one.name, supportingText: one.about, icon: <Face of={one} size="xs" />, onSelect: () => choose(one.id) })),
  });
  const picker = { shortcut: null, emptyText: "Nobody by that name", labels: { run: "Choose" } };

  return (
    <>
      <CommandPalette
        {...picker}
        {...is("chat")}
        label="New chat"
        placeholder="Who do you want to write to?"
        items={[
          {
            label: "New",
            // The palette hands over to the next dialog.
            items: [
              { value: "new group", label: "New group", icon: <Icon name="people" />, onSelect: () => setTimeout(() => setDialog({ kind: "group" })) },
              { value: "new contact", label: "New contact", icon: <Icon name="plus" />, onSelect: () => setTimeout(() => setDialog({ kind: "person" })) },
            ],
          },
          everyone(startChat),
        ]}
      />
      <CommandPalette {...picker} {...is("share")} label="Share a contact" placeholder="Whose number?" items={[everyone((contact) => state?.kind === "share" && send(state.chatId, { contact }))]} />
      <CommandPalette
        {...picker}
        {...is("forward")}
        label="Forward to"
        placeholder="Forward to…"
        items={chats.map((chat): Command => {
          const { title, face } = look(chat);
          return {
            value: chat.id,
            label: title,
            icon: <Face of={face} size="xs" />,
            onSelect: () => {
              if (state?.kind !== "forward") return;
              const { text, media, files, voice, contact, poll } = state.message;
              send(chat.id, { text, media, files, voice, contact, poll: poll && { ...poll, options: poll.options.map((option) => ({ ...option, votes: [] })) }, forwarded: true });
              openChat(chat.id);
            },
          };
        })}
      />
      <Dialog {...is("group")}>
        <DialogContent>
          <GroupForm
            onDone={(group) => {
              close();
              addChat(group);
            }}
          />
        </DialogContent>
      </Dialog>
      <Dialog {...is("person")}>
        <DialogContent className="max-w-100">
          <PersonForm onDone={close} />
        </DialogContent>
      </Dialog>
      <Dialog {...is("poll")}>
        <DialogContent className="max-w-110">
          <PollForm
            onDone={(poll) => {
              if (state?.kind === "poll") send(state.chatId, { poll });
              close();
            }}
          />
        </DialogContent>
      </Dialog>
      <AlertDialog {...is("delete")}>
        <AlertDialogContent>
          <AlertDialogTitle>{doomed?.name ? `Leave ${doomed.name}?` : "Delete this chat?"}</AlertDialogTitle>
          <AlertDialogDescription>{doomed?.name ? "You won’t get its messages anymore. Someone has to add you to come back." : "Its messages, photos and files go with it, for you only."}</AlertDialogDescription>
          <AlertDialogActions>
            <AlertDialogClose render={<Button variant="text" />}>Cancel</AlertDialogClose>
            <Button
              className="bg-error text-on-error"
              onClick={() => {
                close();
                if (doomed) removeChat(doomed);
              }}
            >
              {doomed?.name ? "Leave" : "Delete"}
            </Button>
          </AlertDialogActions>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function GroupForm({ onDone }: { onDone: (group: Chat) => void }) {
  const { people } = useMessenger();
  const [name, setName] = React.useState("");
  const [shape, setShape] = React.useState(shapes[0]!);
  const [chosen, setChosen] = React.useState<string[]>([]);
  const [tried, setTried] = React.useState(false);
  const color = palette[(chosen.length + shapes.indexOf(shape)) % palette.length]!.seed;
  return (
    <form
      noValidate
      className="flex min-h-0 flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (name.trim() && chosen.length) onDone({ id: newId("group"), name: name.trim(), icon: initials(name), shape, color, people: chosen, messages: [] });
      }}
    >
      <DialogTitle>New group</DialogTitle>
      <div className="flex items-center gap-4">
        <Face of={{ name: name || "?", icon: name ? initials(name) : "?", color, shape }} size="xl" />
        <TextField label="Name" variant="outlined" value={name} onValueChange={setName} invalid={tried && !name.trim()} errorText="Give it a name" autoComplete="off" className="flex-1" />
      </div>
      <RadioGroup aria-label="Shape" value={shape} onValueChange={(next) => setShape(next as MaterialShapeName)} className="flex-row justify-between gap-0">
        {shapes.map((one) => (
          <BaseRadio.Root key={one} value={one} aria-label={one.replace("-", " ")} className="focus-ring grid size-10 cursor-pointer place-items-center rounded-shape-full text-on-surface-variant/50 transition-[color,scale] spring-spatial-fast hover:text-on-surface-variant data-checked:scale-110 data-checked:text-primary">
            <Shape name={one} className="size-7" />
          </BaseRadio.Root>
        ))}
      </RadioGroup>
      <fieldset className="flex min-h-0 flex-col">
        <legend className={cn("pb-1 text-title-small", tried && !chosen.length ? "text-error" : "text-on-surface-variant")}>{tried && !chosen.length ? "Choose at least one person" : "People"}</legend>
        <div className="-mx-3 max-h-64 overflow-y-auto overscroll-contain">
          {people.map((one) => (
            <label key={one.id} className={cn(pressable, "flex items-center gap-3 rounded-shape-large px-3 py-1.5")}>
              <Face of={one} />
              <span className="min-w-0 flex-1 truncate text-body-large">{one.name}</span>
              <Checkbox checked={chosen.includes(one.id)} onCheckedChange={(on) => setChosen((now) => (on ? [...now, one.id] : now.filter((id) => id !== one.id)))} />
            </label>
          ))}
        </div>
      </fieldset>
      <DialogActions>
        <DialogClose render={<Button variant="text" />}>Cancel</DialogClose>
        <Button type="submit">Create</Button>
      </DialogActions>
    </form>
  );
}

function PersonForm({ onDone }: { onDone: () => void }) {
  const { people, setPeople, onPersonAdd, openPerson } = useMessenger();
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const known = people.find((one) => one.phone && one.phone.replace(/\D/g, "") === phone.replace(/\D/g, ""));
  const wrong = known ? `That’s ${known.name}’s number` : phone.replace(/\D/g, "").length < 6 ? "Enter a phone number" : undefined;
  const next: Person = { id: "new", name: name.trim(), phone: phone.trim(), color: palette[people.length % palette.length]!.seed, shape: shapes[people.length % shapes.length] };
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (!next.name || wrong) return;
        const person = { ...next, id: newId("person") };
        setPeople((now) => [...now, person]);
        onPersonAdd?.(person);
        onDone();
        openPerson(person.id);
      }}
    >
      <DialogTitle>New contact</DialogTitle>
      <Face of={{ ...next, name: next.name || "?" }} size="hero" shape={next.name ? next.shape : "circle"} className="self-center" />
      <TextField label="Name" variant="outlined" autoComplete="off" value={name} onValueChange={setName} invalid={tried && !next.name} errorText="Enter a name" />
      <TextField label="Phone" variant="outlined" type="tel" autoComplete="off" value={phone} onValueChange={setPhone} invalid={tried && !!wrong} errorText={wrong} />
      <DialogActions>
        <DialogClose render={<Button variant="text" />}>Cancel</DialogClose>
        <Button type="submit">Save</Button>
      </DialogActions>
    </form>
  );
}

function PollForm({ onDone }: { onDone: (poll: Poll) => void }) {
  const [question, setQuestion] = React.useState("");
  const [options, setOptions] = React.useState(["", "", ""]);
  const [multiple, setMultiple] = React.useState(false);
  const [tried, setTried] = React.useState(false);
  const filled = options.map((label) => label.trim()).filter(Boolean);
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (question.trim() && filled.length > 1) onDone({ question: question.trim(), multiple, options: filled.map((label, i) => ({ id: String(i), label, votes: [] })) });
      }}
    >
      <DialogTitle>New poll</DialogTitle>
      <TextField label="Question" variant="outlined" autoComplete="off" value={question} onValueChange={setQuestion} invalid={tried && !question.trim()} errorText="Ask something" />
      <div className="flex flex-col gap-2">
        {options.map((option, i) => (
          <TextField
            key={i}
            label={`Answer ${i + 1}`}
            size="sm"
            autoComplete="off"
            value={option}
            invalid={tried && filled.length < 2 && i < 2 && !option.trim()}
            errorText="Two answers, at least"
            // Another one waits below the last.
            onValueChange={(next) => setOptions((now) => { const all = now.map((label, at) => (at === i ? next : label)); return all.at(-1) && all.length < 8 ? [...all, ""] : all; })}
          />
        ))}
      </div>
      <label className="flex min-h-10 cursor-pointer items-center justify-between gap-4 text-body-large">
        More than one answer each
        <Switch checked={multiple} onCheckedChange={setMultiple} />
      </label>
      <DialogActions>
        <DialogClose render={<Button variant="text" />}>Cancel</DialogClose>
        <Button type="submit">Send</Button>
      </DialogActions>
    </form>
  );
}

/* ----------------------------------------------------------------- shell -- */

const sections: Array<{ id: Section; label: string; icon: IconName }> = [
  { id: "chats", label: "Chats", icon: "chats" },
  { id: "calls", label: "Calls", icon: "phone" },
  { id: "people", label: "Contacts", icon: "people" },
];

/** Your own face, and whether others see that you're here. */
function MeButton() {
  const { me, setMe, onPresenceChange } = useMessenger();
  return (
    <Menu>
      <MenuTrigger render={<button type="button" aria-label={`You, ${me.name}`} className="focus-ring cursor-pointer rounded-shape-full transition-[scale] spring-spatial-fast [--pane:var(--ex-color-surface-container)] active:scale-90" />}>
        <Face of={me} dot />
      </MenuTrigger>
      <MenuContent align="end" className="min-w-52">
        <MenuRadioGroup value={me.presence === "online" || me.presence === "away" ? me.presence : "hidden"} onValueChange={(next) => {
            const presence = next === "hidden" ? undefined : next;
            setMe({ ...me, presence });
            onPresenceChange?.(presence);
          }}
        >
          <MenuRadioItem value="online">Online</MenuRadioItem>
          <MenuRadioItem value="away">Away</MenuRadioItem>
          <MenuRadioItem value="hidden" supportingText="Others see you as offline">
            Invisible
          </MenuRadioItem>
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

function Messenger({ className, ...props }: MessengerBlockProps) {
  const root = React.useRef<HTMLDivElement>(null);
  const main = React.useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = React.useState(false);
  const [width, setWidth] = React.useState<number>();
  // Before it's measured the container queries decide, which match these.
  const compact = width !== undefined && width < 672;
  const wide = (width ?? 0) >= 1080;

  const store = useStore(props, { measured, compact, wide });
  const calls = useCalls(store);
  const { section, setSection, chats, chat, person, personId, look, chatWith, open, setOpen, details, setDetails, setOpened, setDialog } = store;
  React.useLayoutEffect(() => {
    const element = root.current;
    setMeasured(true);
    if (!element || typeof ResizeObserver === "undefined") return;
    const measure = () => setWidth(element.clientWidth);
    measure();
    if (element.clientWidth >= 1240) setOpened("beside");
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [setOpened]);
  const { call, small, setSmall } = calls;

  const unread = chats.filter((one) => one.unread && !one.muted && !one.archived).length;
  const selected = section === "chats" ? undefined : (personId ?? undefined);
  const shownPerson = selected ? person(selected) : undefined;
  const shownChat = section === "chats" ? chat : shownPerson && chatWith(shownPerson.id);
  const color = shownChat ? look(shownChat).color : shownPerson?.color;
  const scheme = React.useMemo(() => wear(color), [color]);
  const create = { chats: { label: "New chat", kind: "chat" }, calls: { label: "New chat", kind: "chat" }, people: { label: "New contact", kind: "person" } } as const;
  const { label: createLabel, kind } = create[section];

  // Someone who pressed a chat with a mouse is about to write.
  const focus = React.useRef(false);
  // On phones the focus goes along, to the chat and back to where it was.
  const cameFrom = React.useRef<Element | null>(null);
  React.useEffect(() => {
    if (!compact) return;
    if (open) {
      cameFrom.current = document.activeElement;
      main.current?.focus({ preventScroll: true });
    } else if (main.current?.contains(document.activeElement)) (cameFrom.current as HTMLElement | null)?.focus?.({ preventScroll: true });
  }, [open, compact]);

  const screens = useLeaving(call && !small ? [call] : [], ({ id }) => id);
  const inCall = screens.some(({ leaving }) => !leaving);
  const caller = call && chats.find(({ id }) => id === call.chatId);

  const items = sections.map(({ id, label, icon }) => ({
    label,
    icon: <Icon name={icon} />,
    activeIcon: <Icon name={icon} filled />,
    active: section === id,
    badge: id === "chats" && unread > 0 ? unread : undefined,
    onClick: () => {
      setSection(id);
      if (!wide) setDetails(false);
    },
  }));

  const empty = (
    <EmptyState size="lg" className="m-auto" title={section === "chats" ? "Pick a chat" : "Pick someone"} description={section === "chats" ? "Or start a new one." : "Their number, photos and groups show up here."}>
      <Button variant="tonal" onClick={() => setDialog({ kind })}>
        {createLabel}
      </Button>
    </EmptyState>
  );

  return (
    <StoreContext value={{ ...store, ...calls }}>
      <div ref={root} data-slot="messenger" className={cn("@container/shell relative isolate flex h-dvh w-full flex-col overflow-clip bg-surface-container text-on-surface", className)}>
        {/* A call goes on while you look at something else. */}
        <div inert={!(call && small)} className={cn("grid shrink-0 transition-[grid-template-rows] spring-spatial-default", call && small ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
          <div className="overflow-hidden">
            {call && caller && (
              <button type="button" style={wear(look(caller).color)} onClick={() => setSmall(false)} className={cn(pressable, "flex h-11 w-full items-center justify-center gap-2 bg-primary text-label-large text-on-primary")}>
                <Icon name="phone" filled className="size-5" />
                <span>
                  {look(caller).title}, {callText(call)}
                </span>
              </button>
            )}
          </div>
        </div>

        <div inert={inCall} className="relative flex min-h-0 flex-1">
          <div className="hidden h-full shrink-0 flex-col items-center overflow-y-auto pb-5 [scrollbar-width:none] @2xl/shell:flex">
            <NavigationRail
              aria-label="Messenger sidebar"
              className="h-auto flex-1"
              header={
                <Tooltip content={createLabel} side="right">
                  <Fab aria-label={createLabel} icon={<Icon name={section === "people" ? "plus" : "edit"} />} onClick={() => setDialog({ kind })} />
                </Tooltip>
              }
            >
              {items.map((item) => (
                <NavigationRailItem key={item.label} render={<button type="button" />} {...item} />
              ))}
            </NavigationRail>
            <MeButton />
          </div>

          <div
            inert={compact && open}
            onClick={(event) => void (focus.current = !compact && event.detail > 0 && window.matchMedia?.("(pointer: fine)").matches)}
            className={cn("absolute inset-0 flex min-w-0 flex-col transition-[translate] spring-spatial-default @2xl/shell:static @2xl/shell:w-72 @2xl/shell:shrink-0 @4xl/shell:w-84", open && "@max-2xl/shell:-translate-x-1/4 rtl:@max-2xl/shell:translate-x-1/4")}
          >
            <div key={section} className="relative flex min-h-0 flex-1 animate-fade-in flex-col pt-2">
              {section === "chats" ? <ChatList /> : section === "calls" ? <CallList /> : <PeopleList />}
              <Fab
                aria-label={createLabel}
                icon={<Icon name={section === "people" ? "plus" : "edit"} />}
                onClick={() => setDialog({ kind })}
                className="absolute end-4 bottom-4 z-10 @2xl/shell:hidden"
              />
            </div>
            <NavigationBar aria-label="Messenger" className="@2xl/shell:hidden">
              {items.map((item) => (
                <NavigationBarItem key={item.label} render={<button type="button" />} {...item} />
              ))}
            </NavigationBar>
          </div>

          <div
            ref={main}
            tabIndex={-1}
            inert={compact && !open}
            style={scheme}
            className={cn(
              "absolute inset-0 z-10 flex text-on-surface outline-none transition-[translate] spring-spatial-default @2xl/shell:static @2xl/shell:min-w-0 @2xl/shell:flex-1 @2xl/shell:py-3 @2xl/shell:pe-3",
              // Its own color past the edge, for when the spring goes too far.
              "after:absolute after:inset-y-0 after:start-full after:w-16 after:bg-surface @2xl/shell:after:hidden",
              !open && "@max-2xl/shell:translate-x-full rtl:@max-2xl/shell:-translate-x-full",
            )}
          >
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-surface transition-colors spring-effects-default @2xl/shell:rounded-shape-extra-large">
              {section === "chats" ? (
                chat ? (
                  <ChatPane key={chat.id} chat={chat} focus={focus} />
                ) : (
                  empty
                )
              ) : shownPerson ? (
                <div key={shownPerson.id} className="flex min-h-0 flex-1 animate-fade-in flex-col">
                  {compact && (
                    <div className="flex h-16 shrink-0 items-center px-2">
                      <IconButton label="Back" icon="back" onClick={() => setOpen(false)} />
                    </div>
                  )}
                  <ScrollArea fade className="min-h-0 flex-1 [--pane:var(--ex-color-surface-container-low)]">
                    <div className="mx-auto max-w-lg @2xl/shell:pt-8">
                      <Profile person={shownPerson} chat={shownChat} />
                    </div>
                  </ScrollArea>
                </div>
              ) : (
                empty
              )}
            </div>

            {/* Wide enough for a third pane. It opens by its width, so the chat makes room. */}
            {wide && (
              <div inert={!(details && section === "chats" && chat)} className={cn("w-0 shrink-0 overflow-hidden transition-[width] spring-spatial-default", details && section === "chats" && chat && "w-87")}>
                <aside aria-label="Details" className="ms-3 flex h-full w-84 flex-col overflow-hidden rounded-shape-extra-large bg-surface [--pane:var(--ex-color-surface-container-low)]">
                  <div className="flex shrink-0 justify-end p-2 pb-0">
                    <IconButton
                      label="Close details"
                      icon="close"
                      onClick={() => {
                        setDetails(false);
                        main.current?.querySelector<HTMLElement>("[data-details]")?.focus();
                      }}
                    />
                  </div>
                  <ScrollArea fade className="min-h-0 flex-1 [&_[data-slot=scroll-area-content]]:min-w-0!">{section === "chats" && chat && <Profile key={chat.id} chat={chat} />}</ScrollArea>
                </aside>
              </div>
            )}
          </div>
        </div>

        <SideSheet open={!wide && details && section === "chats" && !!chat} onOpenChange={setDetails}>
          <SideSheetContent style={scheme} className="bg-surface [--pane:var(--ex-color-surface-container-low)]">
            <SideSheetTitle className="sr-only">Details</SideSheetTitle>
            <div className="flex shrink-0 justify-end p-2 pb-0">
              <SideSheetClose render={<Button size="icon" variant="standard" aria-label="Close details" />}>
                <Icon name="close" />
              </SideSheetClose>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{chat && <Profile chat={chat} />}</div>
          </SideSheetContent>
        </SideSheet>

        {screens.map(({ key, item, leaving, ref }) => (
          <div key={key} ref={ref} inert={leaving} data-leaving={leaving ? "" : undefined} className="absolute inset-0 z-20 transition-[opacity,scale] spring-spatial-default starting:scale-95 starting:opacity-0 data-leaving:scale-95 data-leaving:opacity-0">
            <CallScreen call={item} />
          </div>
        ))}
        <Dialogs />
      </div>
    </StoreContext>
  );
}

export function MessengerBlock(props: MessengerBlockProps) {
  return (
    // Above the navigation bar and the message field on phones.
    <SnackbarProvider className="max-sm:bottom-24">
      <Messenger {...props} />
    </SnackbarProvider>
  );
}
