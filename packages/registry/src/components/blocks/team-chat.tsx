"use client";

import * as React from "react";
import { Avatar, AvatarGroup, type AvatarProps } from "@/registry/components/avatar";
import { Badge } from "@/registry/components/badge";
import { BottomSheet, BottomSheetContent, BottomSheetTitle } from "@/registry/components/bottom-sheet";
import { Button, ToggleButton } from "@/registry/components/button";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import { Checkbox } from "@/registry/components/checkbox";
import { CodeBlock } from "@/registry/components/code-block";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@/registry/components/collapsible";
import { type Command, CommandPalette } from "@/registry/components/command-palette";
import { Conversation, ConversationScrollButton } from "@/registry/components/conversation";
import { Dialog, DialogActions, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/registry/components/dialog";
import { Divider } from "@/registry/components/divider";
import { EmptyState } from "@/registry/components/empty-state";
import { Loading } from "@/registry/components/loading";
import { type MentionSource, findMentions } from "@/registry/components/mentions";
import { Menu, MenuCheckboxItem, MenuContent, MenuItem, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuTrigger } from "@/registry/components/menu";
import { BubbleGallery, type MediaItem, goToBubble } from "@/registry/components/message-bubble";
import { MessageInput, type OutgoingMessage, useMessageInput } from "@/registry/components/message-input";
import { NavigationDrawerItem } from "@/registry/components/navigation-drawer";
import { Popover, PopoverContent, PopoverTrigger } from "@/registry/components/popover";
import { ReactionIcon, type ReactionName, reactions as reactionKinds } from "@/registry/components/reaction-button";
import { RollingNumber } from "@/registry/components/rolling-number";
import { ScrollArea } from "@/registry/components/scroll-area";
import { Shape } from "@/registry/components/shape";
import { SnackbarProvider, useSnackbar } from "@/registry/components/snackbar";
import { Switch } from "@/registry/components/switch";
import { TextField } from "@/registry/components/text-field";
import { Toolbar, ToolbarButton, ToolbarSeparator } from "@/registry/components/toolbar";
import { Tooltip, TooltipProvider } from "@/registry/components/tooltip";
import { sampleAnswers, sampleSpaces, sampleTime, sampleUser } from "@/registry/components/blocks/team-chat-sample";
import type { MaterialShapeName } from "@/registry/tokens/material-shapes";
import { formatSize } from "@/registry/lib/files";
import { Shortcut } from "@/registry/lib/shortcut";
import { useLeaving } from "@/registry/lib/use-leaving";
import { useMotion } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Team chat block: spaces, channels, threads and voice rooms for a team or a
 * community.
 *
 * A rail of spaces sits beside the channels, the conversation, and a panel for
 * a thread or for everyone in the space. The columns follow the block's own
 * width: all of them side by side on a wide screen, the panel over the
 * conversation on a medium one, and one at a time on a phone.
 *
 * Without props it runs on sample data, and the people in it answer. Pass
 * `initialSpaces` for your own, and the callbacks (`onSend`, `onReact`,
 * `onEdit`, `onDelete`, `onVote`, `onCreateChannel`, `onJoinRoom`…) to connect a
 * backend. A rejected `onSend` marks the message as not sent and offers to try
 * again. Voice rooms show who is there and who talks; the sound is up to your
 * call provider, which feeds `voiceLevels`.
 */

/* ----------------------------------------------------------------- types -- */

export type TeamPresence = "online" | "away" | "busy" | "offline";

export interface TeamMember {
  id: string;
  name: string;
  avatarSrc?: string;
  /** Shown in the member list and on the profile, such as "Engineer". Also gives the name its color. */
  role?: string;
  color?: AvatarProps["color"];
  presence?: TeamPresence;
  /** What they're up to, in their own words. */
  status?: string;
  /** An IANA name such as "Europe/Lisbon", for their local time. */
  timeZone?: string;
  /** An app that posts by itself. */
  app?: boolean;
}

export interface TeamPoll {
  question: string;
  options: { label: string; votes: string[] }[];
}

export interface TeamMessage {
  id: string;
  /** A member's `id`. */
  from: string;
  at: Date | string;
  text?: string;
  /** Photos and videos, shown in a grid that opens in full screen. */
  media?: MediaItem[];
  files?: { name: string; size: number; url?: string }[];
  code?: { code: string; title?: string; language?: string };
  poll?: TeamPoll;
  /** Anything else, such as a card with buttons from an app. */
  content?: React.ReactNode;
  /** Who reacted, by reaction. */
  reactions?: Partial<Record<ReactionName, string[]>>;
  replies?: TeamMessage[];
  edited?: boolean;
  pinned?: boolean;
  saved?: boolean;
  /** Not something they said, but something that happened: "joined the channel". */
  notice?: boolean;
  status?: "sending" | "failed";
}

export interface TeamChannel {
  id: string;
  name: string;
  /** The heading it's listed under. */
  section?: string;
  topic?: string;
  private?: boolean;
  /** The member on the other side. Makes this a direct conversation. */
  direct?: string;
  messages: TeamMessage[];
  /** How many of the last messages are new. */
  unread?: number;
  muted?: boolean;
}

export interface TeamRoom {
  id: string;
  name: string;
  /** Members who are in it right now. */
  people: string[];
  /** Members in it with their microphone off. */
  muted?: string[];
  /** Marks it as going out to others. */
  live?: boolean;
}

export interface TeamSpace {
  id: string;
  name: string;
  /** The Material shape its icon turns into. */
  shape?: MaterialShapeName;
  members: TeamMember[];
  channels: TeamChannel[];
  rooms?: TeamRoom[];
}

/** Where something is: a channel, and the message whose thread it's in. */
export interface TeamPlace {
  space: string;
  channel: string;
  thread?: string;
}

export interface TeamChatBlockProps {
  /** The person using it. Their `id` marks their own messages. */
  user?: TeamMember;
  initialSpaces?: TeamSpace[];
  /** The space and channel to open first. */
  defaultSpace?: string;
  defaultChannel?: string;
  /** Deliver a message. Reject to mark it as not sent. */
  onSend?: (message: OutgoingMessage, place: TeamPlace) => void | Promise<void>;
  onReact?: (messageId: string, reaction: ReactionName, on: boolean) => void;
  onEdit?: (messageId: string, text: string) => void;
  onDelete?: (messageId: string) => void;
  onVote?: (messageId: string, option: number | null) => void;
  onCreateChannel?: (channel: Pick<TeamChannel, "id" | "name" | "topic" | "private">, space: string) => void;
  /** Connect to the call of a voice room, and hang up again. */
  onJoinRoom?: (room: string, space: string) => void;
  onLeaveRoom?: (room: string, space: string) => void;
  onMicrophoneChange?: (on: boolean) => void;
  onPresenceChange?: (presence: TeamPresence) => void;
  /** How loud everyone in the room is, from 0 to 1, by member. A few times a second is enough. */
  voiceLevels?: Record<string, number>;
  /** Opens the quick switcher. `null` when your app already uses ⌘K. */
  shortcut?: string | null;
  /** For times and dates. The same on the server and in the browser. */
  locale?: string;
  className?: string;
}

/* ----------------------------------------------------------------- icons -- */

/* 24px strokes. Swap them for your icon set. */
const icons = {
  hash: "M9.5 4 7.5 20M16.5 4l-2 16M4.5 9h16M3.5 15h16",
  lock: "M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5M7 10.5h10a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-5.5a2 2 0 0 1 2-2Z",
  room: "M4.5 9.5v5H8l5 4.5V5L8 9.5ZM16.5 9a4.2 4.2 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11",
  mic: "M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3ZM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5",
  headphones: "M4.5 15v-3a7.5 7.5 0 0 1 15 0v3M4.5 15a1.5 1.5 0 0 1 1.5-1.5h1.5v6H6.5a2 2 0 0 1-2-2ZM19.5 15a1.5 1.5 0 0 0-1.5-1.5h-1.5v6h1a2 2 0 0 0 2-2Z",
  leave: "M3.5 14.5c5-4.5 12-4.5 17 0l-1.8 2.3a1 1 0 0 1-1.3.3l-2.6-1.4a1 1 0 0 1-.5-.9v-1.7a11 11 0 0 0-4.6 0v1.7a1 1 0 0 1-.5.9l-2.6 1.4a1 1 0 0 1-1.3-.3Z",
  people: "M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM3 19.5c0-3 2.5-5 6-5s6 2 6 5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c1.9.7 3 2.3 3 4.7",
  pin: "M9 4h6l-1 6 3.5 3.5h-11L10 10ZM12 13.5V20",
  bell: "M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5ZM10 20.5h4",
  search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 20 20",
  plus: "M12 5.5v13M5.5 12h13",
  close: "m7 7 10 10M17 7 7 17",
  back: "m14.5 6-6 6 6 6",
  down: "m7 10 5 5 5-5",
  thread: "M5.5 4.5h13a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H11l-4.5 4v-4h-1a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2ZM8 9h8M8 12.5h5",
  smile: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM8.5 14a4.3 4.3 0 0 0 7 0M9 9.5v.01M15 9.5v.01",
  edit: "m4.5 19.5 1-4L16 5l3 3L8.5 18.5ZM14 7l3 3",
  trash: "M5 7h14M9.5 7V4.5h5V7M7 7l.8 11.5a1.5 1.5 0 0 0 1.5 1.5h5.4a1.5 1.5 0 0 0 1.5-1.5L17 7M10.5 11v5M13.5 11v5",
  copy: "M9 9h9a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 18 20H9.5A1.5 1.5 0 0 1 8 18.5V10a1 1 0 0 1 1-1ZM16 9V5.5A1.5 1.5 0 0 0 14.5 4H6a1.5 1.5 0 0 0-1.5 1.5V14A1.5 1.5 0 0 0 6 15.5h2",
  more: "M6 12v.01M12 12v.01M18 12v.01",
  save: "M7 4.5h10v15l-5-4-5 4Z",
  activity: "M4.5 13h4l1.8 4.5h3.4l1.8-4.5h4M4.5 13v4.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V13l-2.3-7a2 2 0 0 0-1.9-1.5H8.7A2 2 0 0 0 6.8 6Z",
  check: "m5.5 12.5 4 4 9-9",
  file: "M13.5 3.5h-6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-10ZM13.5 3.5v5h5",
  invite: "M10 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM4 19.5c0-3 2.5-5 6-5 1 0 2 .2 2.8.5M17.5 14v6M14.5 17h6",
} as const;
type IconName = keyof typeof icons;

function Icon({ name, off, filled, className }: { name: IconName; /** Crossed out. */ off?: boolean; filled?: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={name === "more" ? 3 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
    >
      <path d={icons[name]} />
      {off && <path d="m4.5 4 15 16" />}
    </svg>
  );
}

/* --------------------------------------------------------------- helpers -- */

const reactionNames = Object.keys(reactionKinds) as ReactionName[];
const channelIcon = (channel: TeamChannel): IconName => (channel.private ? "lock" : "hash");
const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** For what's made here. Your own ids come from your server, so these must not look like them. */
const newId = (kind: string) => `${kind}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** Everyone in a space, and you even if your data leaves you out. */
const membersOf = (space: TeamSpace, me: TeamMember) => (space.members.some(({ id }) => id === me.id) ? space.members.map((member) => (member.id === me.id ? me : member)) : [me, ...space.members]);

/** The first of the messages you haven't seen, as far back as they go. */
const firstUnread = ({ messages, unread }: TeamChannel) => (unread ? messages[Math.max(0, messages.length - unread)]?.id : undefined);

/** Changes one message, or one reply. `null` takes it out. */
function changeIn(messages: TeamMessage[], id: string, change: (message: TeamMessage) => TeamMessage | null): TeamMessage[] {
  return messages.flatMap((message) => {
    if (message.id === id) return change(message) ?? [];
    return message.replies?.some((reply) => reply.id === id) ? { ...message, replies: changeIn(message.replies, id, change) } : message;
  });
}

/** The people behind a list of ids: "Inés, Kofi and you". */
function names(ids: readonly string[], members: readonly TeamMember[], me: string) {
  const words = ids.map((id) => (id === me ? "you" : (members.find((member) => member.id === id)?.name.split(" ")[0] ?? "someone")));
  const text = words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The block's own width in rem, like its container queries, which decides how many columns fit. `null` until it's measured. */
function useWidth(ref: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = React.useState<number | null>(null);
  React.useLayoutEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const measure = () => setWidth(element.clientWidth / (Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

/** Values that change many times a second: how loud people are, and what's being typed. Outside React's state, so only what shows one draws again. */
function createStore<Value>(empty: Value) {
  let values: Record<string, Value> = {};
  const listeners = new Set<() => void>();
  const set = (next: Record<string, Value>) => {
    values = next;
    listeners.forEach((listener) => listener());
  };
  return {
    get: (key: string) => values[key] ?? empty,
    set,
    put: (key: string, value: Value) => set({ ...values, [key]: value }),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
type Store<Value> = ReturnType<typeof createStore<Value>>;

function useStored<Value>(store: Store<Value>, key: string, empty: Value) {
  return React.useSyncExternalStore(store.subscribe, () => store.get(key), () => empty);
}

/* ----------------------------------------------------------------- state -- */

/** What every message, list and panel needs to know. */
interface ChatContextValue {
  me: TeamMember;
  space: TeamSpace;
  channel: TeamChannel | undefined;
  sources: MentionSource[];
  locale: string;
  time: (at: Date | string) => string;
  day: (at: Date | string) => string;
  voices: Store<number>;
  drafts: Store<string>;
  /** The id of a message on the page. */
  anchor: (id: string) => string;
  person: (id: string) => TeamMember;
  openChannel: (id: string) => void;
  openDirect: (member: string) => void;
  /** Puts someone's name in the field of the channel, or of a thread. */
  mention: (member: TeamMember, thread?: string) => void;
  openThread: (id: string) => void;
  react: (id: string, reaction: ReactionName) => void;
  vote: (id: string, option: number) => void;
  change: (id: string, patch: Partial<TeamMessage>) => void;
  edit: (id: string, text: string) => void;
  remove: (message: TeamMessage) => void;
  retry: (message: TeamMessage) => void;
  /** Goes to a message and lights it up. */
  goTo: (channel: string, message: string, thread?: string) => void;
}

const ChatContext = React.createContext<ChatContextValue | null>(null);
const useChat = () => React.useContext(ChatContext)!;

/** The thread something is in. */
const ThreadContext = React.createContext<string | undefined>(undefined);

type View = { kind: "channel"; id: string } | { kind: "room"; id: string } | { kind: "activity" };
type Panel = { kind: "thread"; id: string; /** The members were there before it. */ over?: boolean } | { kind: "members" };
const everyone: Panel = { kind: "members" };

type Handlers = Pick<TeamChatBlockProps, "onSend" | "onReact" | "onEdit" | "onDelete" | "onVote" | "onCreateChannel" | "onJoinRoom" | "onLeaveRoom" | "onMicrophoneChange" | "onPresenceChange">;

export function TeamChatBlock({
  onSend,
  onReact,
  onEdit,
  onDelete,
  onVote,
  onCreateChannel,
  onJoinRoom,
  onLeaveRoom,
  onMicrophoneChange,
  onPresenceChange,
  voiceLevels,
  ...props
}: TeamChatBlockProps) {
  // Always the latest, without drawing everything again when your app passes new functions or levels.
  const on = React.useRef<Handlers>({});
  React.useEffect(() => {
    on.current = { onSend, onReact, onEdit, onDelete, onVote, onCreateChannel, onJoinRoom, onLeaveRoom, onMicrophoneChange, onPresenceChange };
  });
  const [voices] = React.useState(() => createStore(0));
  React.useEffect(() => {
    if (voiceLevels) voices.set(voiceLevels);
  }, [voiceLevels, voices]);

  if (props.initialSpaces?.length === 0) {
    return (
      <div data-slot="team-chat" className={cn("flex h-dvh w-full bg-surface text-on-surface", props.className)}>
        <EmptyState title="No spaces yet" description="Once you’re in one, its channels show up here." className="flex-1 justify-center" />
      </div>
    );
  }
  return (
    <SnackbarProvider>
      <TooltipProvider>
        <TeamChat on={on} voices={voices} {...props} />
      </TooltipProvider>
    </SnackbarProvider>
  );
}

interface TeamChatProps extends Omit<TeamChatBlockProps, keyof Handlers | "voiceLevels"> {
  on: React.RefObject<Handlers>;
  voices: Store<number>;
}

const TeamChat = React.memo(function TeamChat({ on, voices, user = sampleUser, initialSpaces, defaultSpace, defaultChannel, shortcut = "mod+k", locale = "en-GB", className }: TeamChatProps) {
  const root = React.useRef<HTMLDivElement>(null);
  const width = useWidth(root);
  const compact = width !== null && width < 42;
  const wide = (width ?? 80) >= 70;
  const prefix = React.useId();
  const snackbar = useSnackbar();

  const sample = !initialSpaces;
  /** The channel that opens first is read, except for the line above what's new. */
  const arrive = (all: TeamSpace[]) => {
    const first = channelOf(all.find(({ id }) => id === defaultSpace) ?? all[0]!, defaultChannel);
    return all.map((item) => ({ ...item, channels: item.channels.map((one) => (one === first ? { ...one, unread: 0 } : one)) }));
  };
  const [given] = React.useState(() => initialSpaces ?? sampleSpaces(sampleTime));
  const [everything, setSpaces] = React.useState(() => arrive(given));
  /** Deleted messages. They're only out of sight, so Undo has something to bring back. */
  const [deleted, setDeleted] = React.useState<readonly { in: string; id: string }[]>([]);
  const spaces = React.useMemo(() => {
    if (!deleted.length) return everything;
    return everything.map((item) => ({
      ...item,
      channels: item.channels.map((one) => {
        const gone = deleted.filter((message) => message.in === keyOf({ space: item.id, channel: one.id }));
        return gone.length ? { ...one, messages: gone.reduce((left, { id }) => changeIn(left, id, () => null), one.messages) } : one;
      }),
    }));
  }, [everything, deleted]);
  React.useEffect(() => {
    // The server doesn't know what time it is here. The sample's last message was just now.
    if (sample) setSpaces(arrive(sampleSpaces(new Date())));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when it opens
  }, [sample]);
  const [today, setToday] = React.useState<Date | null>(null);
  React.useEffect(() => setToday(new Date()), []);

  const [spaceId, setSpaceId] = React.useState(defaultSpace ?? spaces[0]!.id);
  const space = spaces.find((item) => item.id === spaceId) ?? spaces[0]!;
  const firstOf = (item: TeamSpace): View => {
    const first = channelOf(item, defaultChannel);
    return first ? { kind: "channel", id: first.id } : { kind: "activity" };
  };
  /** Every space remembers where you were. */
  const [views, setViews] = React.useState<Record<string, View>>({});
  const view = views[space.id] ?? firstOf(space);
  const channel = view.kind === "channel" ? space.channels.find(({ id }) => id === view.id) : undefined;
  const room = view.kind === "room" ? space.rooms?.find(({ id }) => id === view.id) : undefined;

  /** The first message you haven't seen yet, by channel. The line above it stays until you leave. */
  const [fresh, setFresh] = React.useState<Record<string, string | undefined>>(() => {
    const first = given.find(({ id }) => id === defaultSpace) ?? given[0]!;
    const opened = channelOf(first, defaultChannel);
    return opened ? { [keyOf({ space: first.id, channel: opened.id })]: firstUnread(opened) } : {};
  });

  const [panel, setPanel] = React.useState<Panel | null | undefined>();
  // Everyone is in sight when there's room, unless you closed the list.
  const shownPanel = panel === undefined ? (wide && view.kind === "channel" && !channel?.direct ? everyone : null) : panel;
  /** On a phone: the channels, or what's in one. */
  const [pane, setPane] = React.useState<"list" | "main">("main");
  /** What's typed and not sent, by place. */
  const [drafts] = React.useState(() => createStore(""));
  const [typing, setTyping] = React.useState<Record<string, string | undefined>>({});
  const [presence, setPresence] = React.useState<TeamPresence>(user.presence ?? "online");
  const [microphone, setMicrophone] = React.useState(true);
  const [sound, setSound] = React.useState(true);
  const [call, setCall] = React.useState<{ space: string; room: string; since: number } | null>(null);
  const [switching, setSwitching] = React.useState(false);
  const [creating, setCreating] = React.useState<string | null>(null);
  const [target, setTarget] = React.useState<string | null>(null);

  const me = React.useMemo(() => ({ ...user, presence }), [user, presence]);
  const person = (id: string): TeamMember => (id === me.id ? me : (space.members.find((member) => member.id === id) ?? { id, name: "Someone who left", presence: "offline" }));

  /* ------------------------------------------------------------- moving -- */

  const show = (next: View, inSpace = space.id) => {
    // The line above what's new has done its work.
    if (view.kind === "channel") setFresh((now) => ({ ...now, [keyOf({ space: space.id, channel: view.id })]: undefined }));
    if (next.kind === "channel") {
      const place = { space: inSpace, channel: next.id };
      const opened = spaces.find(({ id }) => id === inSpace)?.channels.find(({ id }) => id === next.id);
      if (opened?.unread) {
        setFresh((now) => ({ ...now, [keyOf(place)]: firstUnread(opened) }));
        inChannel(place, (item) => ({ ...item, unread: 0 }));
      }
    }
    setSpaceId(inSpace);
    setViews((now) => ({ ...now, [inSpace]: next }));
    // The next one starts as usual, unless you closed the list of members.
    setPanel((now) => (now === null && wide ? null : undefined));
    setPane("main");
  };
  const openSpace = (id: string) => {
    // On a phone its channels come first, and nothing is read yet.
    if (compact) return setSpaceId(id);
    show(views[id] ?? firstOf(spaces.find((item) => item.id === id)!), id);
  };
  const openChannel = (id: string) => show({ kind: "channel", id });
  const openDirect = (member: string) => {
    const known = space.channels.find(({ direct }) => direct === member);
    if (known) return openChannel(known.id);
    const id = newId("direct");
    setSpaces((now) => now.map((item) => (item.id === space.id ? { ...item, channels: [...item.channels, { id, name: person(member).name, direct: member, messages: [] }] } : item)));
    openChannel(id);
  };
  /** What opened the panel, to give the focus back to. */
  const opener = React.useRef<HTMLElement | null>(null);
  const openThread = (id: string) => {
    opener.current = document.activeElement as HTMLElement | null;
    setPanel({ kind: "thread", id, over: shownPanel?.kind === "thread" ? shownPanel.over : shownPanel?.kind === "members" });
  };
  const closePanel = () => {
    setPanel(shownPanel?.kind === "thread" && shownPanel.over ? everyone : null);
    requestAnimationFrame(() => (opener.current?.isConnected ? opener.current : root.current?.querySelector<HTMLElement>("[data-members]"))?.focus());
  };
  const goTo = (inChannelId: string, message: string, thread?: string) => {
    if (view.kind !== "channel" || view.id !== inChannelId) openChannel(inChannelId);
    if (thread) openThread(thread);
    setTarget(message);
  };
  React.useEffect(() => {
    if (!target) return;
    // Once the channel has opened at its latest message.
    const timer = window.setTimeout(() => {
      const row = document.getElementById(`${prefix}${target}`);
      // Tells the conversation that someone wants to look back, so it lets go of the latest message.
      row?.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      goToBubble(`${prefix}${target}`);
      setTarget(null);
    }, 80);
    return () => window.clearTimeout(timer);
  }, [target, prefix]);

  /* ----------------------------------------------------------- messages -- */

  const inChannel = (place: TeamPlace, change: (channel: TeamChannel) => TeamChannel) =>
    setSpaces((now) => now.map((item) => (item.id === place.space ? { ...item, channels: item.channels.map((one) => (one.id === place.channel ? change(one) : one)) } : item)));
  const inMessage = (place: TeamPlace, id: string, change: (message: TeamMessage) => TeamMessage | null) =>
    inChannel(place, (item) => ({ ...item, messages: changeIn(item.messages, id, change) }));
  const append = (message: TeamMessage, place: TeamPlace) =>
    place.thread
      ? inMessage(place, place.thread, (parent) => ({ ...parent, replies: [...(parent.replies ?? []), message] }))
      : inChannel(place, (item) => ({ ...item, messages: [...item.messages, message] }));
  /** Where you are. Everything you do to a message happens here. */
  const here: TeamPlace = { space: space.id, channel: channel?.id ?? "" };

  const outgoing = React.useRef(new Map<string, { message: OutgoingMessage; place: TeamPlace }>());
  const deliver = async (id: string) => {
    const { message, place } = outgoing.current.get(id)!;
    try {
      await on.current.onSend?.(message, place);
      inMessage(place, id, (sent) => ({ ...sent, status: undefined }));
      outgoing.current.delete(id);
    } catch {
      inMessage(place, id, (sent) => ({ ...sent, status: "failed" }));
    }
  };

  const retry = (message: TeamMessage) => {
    if (!outgoing.current.has(message.id)) {
      // It was already in your data as not sent. Its words can go again; its files are gone.
      const text = message.text ?? "";
      const thread = channel?.messages.find(({ replies }) => replies?.some(({ id }) => id === message.id))?.id;
      outgoing.current.set(message.id, { message: { text, files: [], mentions: findMentions(text, sources) }, place: { ...here, thread } });
    }
    inMessage(here, message.id, (sent) => ({ ...sent, status: "sending" }));
    void deliver(message.id);
  };

  /** The addresses of files sent from here, by message. */
  const urls = React.useRef(new Map<string, string[]>());
  const release = (id: string) => {
    urls.current.get(id)?.forEach((url) => URL.revokeObjectURL(url));
    urls.current.delete(id);
  };
  React.useEffect(() => {
    const { current } = urls;
    return () => current.forEach((some) => some.forEach((url) => URL.revokeObjectURL(url)));
  }, []);
  const post = (message: OutgoingMessage, place: TeamPlace) => {
    const id = newId("message");
    const attached = message.files.map((file) => ({ file, url: URL.createObjectURL(file), seen: /^(image\/(?!svg|hei|tiff)|video\/)/.test(file.type) }));
    urls.current.set(id, attached.map(({ url }) => url));
    append(
      {
        id,
        from: me.id,
        at: new Date(),
        text: message.text || undefined,
        media: attached.filter(({ seen }) => seen).map(({ file, url }) => ({ src: url, alt: file.name, type: file.type.startsWith("video/") ? "video" : "image" })),
        files: attached.filter(({ seen }) => !seen).map(({ file, url }) => ({ name: file.name, size: file.size, url })),
        status: on.current.onSend ? "sending" : undefined,
      },
      place,
    );
    if (on.current.onSend) {
      outgoing.current.set(id, { message, place });
      void deliver(id);
    } else if (sample) answer(id, place);
  };

  const react = (place: TeamPlace, id: string, reaction: ReactionName, who = me.id) =>
    inMessage(place, id, (message) => {
      const now = message.reactions?.[reaction] ?? [];
      const next = now.includes(who) ? now.filter((one) => one !== who) : [...now, who];
      return { ...message, reactions: { ...message.reactions, [reaction]: next.length ? next : undefined } };
    });

  const vote = (id: string, option: number) => {
    const poll = findMessage(channel, id)?.poll;
    const mine = poll?.options[option]?.votes.includes(me.id);
    inMessage(here, id, (message) => ({
      ...message,
      poll: message.poll && {
        ...message.poll,
        options: message.poll.options.map((one, i) => ({ ...one, votes: [...one.votes.filter((voter) => voter !== me.id), ...(i === option && !mine ? [me.id] : [])] })),
      },
    }));
    on.current.onVote?.(id, mine ? null : option);
  };

  /** Deletions that can still be undone. Leaving the chat settles them. */
  const undoable = React.useRef(new Set<() => void>());
  React.useEffect(() => {
    const { current } = undoable;
    return () => current.forEach((settle) => settle());
  }, []);
  const remove = (message: TeamMessage) => {
    const place = here;
    const gone = { in: keyOf(place), id: message.id };
    const bringBack = () => setDeleted((now) => now.filter((one) => one !== gone));
    // While it can still come back, nobody else hears about it.
    const settle = () => {
      if (!undoable.current.delete(settle)) return;
      for (const { id } of [message, ...(message.replies ?? [])]) {
        release(id);
        outgoing.current.delete(id);
      }
      inMessage(place, message.id, () => null);
      bringBack();
      on.current.onDelete?.(message.id);
    };
    undoable.current.add(settle);
    setDeleted((now) => [...now, gone]);
    if (shownPanel?.kind === "thread" && shownPanel.id === message.id) closePanel();
    snackbar.show({
      message: "Message deleted",
      action: {
        label: "Undo",
        onClick: () => {
          undoable.current.delete(settle);
          bringBack();
        },
      },
      onClose: settle,
    });
  };

  /* ------------------------------------------- the people in the sample -- */

  const timers = React.useRef(new Set<number>());
  React.useEffect(() => {
    const { current } = timers;
    return () => current.forEach((timer) => window.clearTimeout(timer));
  }, []);
  const later = (ms: number, run: () => void) => {
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      run();
    }, ms);
    timers.current.add(timer);
    return timer;
  };
  const turn = React.useRef(0);
  const pending = React.useRef(new Map<string, number>());
  /** One answer in every place, once you've stopped sending there. */
  const answer = (to: string, place: TeamPlace) => {
    const direct = space.channels.find(({ id }) => id === place.channel)?.direct;
    const others = space.members.filter(({ id, app, presence }) => id !== me.id && !app && presence !== "offline");
    if (!others.length) return;
    const { text, reaction } = sampleAnswers[turn.current++ % sampleAnswers.length]!;
    const who = direct ?? others[turn.current % others.length]!.id;
    later(1100, () => react(place, to, reaction, who));
    window.clearTimeout(pending.current.get(keyOf(place)));
    const waiting = later(2000, () => {
      setTyping((now) => ({ ...now, [keyOf(place)]: who }));
      later(2200, () => {
        setTyping((now) => ({ ...now, [keyOf(place)]: undefined }));
        append({ id: newId("message"), from: who, at: new Date(), text }, place);
      });
    });
    pending.current.set(keyOf(place), waiting);
  };

  const talking = call && spaces.find(({ id }) => id === call.space)?.rooms?.find(({ id }) => id === call.room);
  const speakers = talking ? talking.people.filter((id) => !talking.muted?.includes(id)).join() : "";
  React.useEffect(() => {
    if (!sample || !speakers) return;
    const people = speakers.split(",");
    let [tick, speaker, until] = [0, 0, 12];
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      if (++tick > until) {
        speaker = (speaker + 1) % (people.length + 1);
        until = tick + 8 + ((tick * 7) % 14);
      }
      const loud = 0.45 + 0.4 * Math.abs(Math.sin(tick * 1.7)) * Math.abs(Math.cos(tick * 0.6));
      // Between two people, nobody.
      const who = people[speaker];
      voices.set(who ? { [who]: loud } : {});
    }, 170);
    return () => {
      window.clearInterval(timer);
      voices.set({});
    };
  }, [sample, speakers, voices]);

  /* -------------------------------------------------------------- voice -- */

  const joinRoom = (id: string) => {
    if (call) leaveRoom();
    setCall({ space: space.id, room: id, since: Date.now() });
    on.current.onJoinRoom?.(id, space.id);
  };
  const leaveRoom = () => {
    if (call) on.current.onLeaveRoom?.(call.room, call.space);
    setCall(null);
  };
  const setMic = (next: boolean) => {
    setMicrophone(next);
    if (next) setSound(true);
    on.current.onMicrophoneChange?.(next);
  };
  /** Whether the microphone was on before the sound went off. */
  const wasOn = React.useRef(false);
  const setHearing = (next: boolean) => {
    setSound(next);
    // Nobody talks to people they can't hear. It only comes back on if it was.
    if (!next) wasOn.current = microphone;
    if (next ? wasOn.current && !microphone : microphone) setMic(next);
  };
  const choosePresence = (next: TeamPresence) => {
    setPresence(next);
    on.current.onPresenceChange?.(next);
  };

  /* -------------------------------------------------------------- words -- */

  const format = React.useMemo(() => {
    // The server is in another time zone. The first frame is the same everywhere, then it's yours.
    const timeZone = today ? undefined : "UTC";
    const clock = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone });
    const date = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone });
    const yesterday = today && new Date(today.getTime() - 864e5);
    return {
      time: (at: Date | string) => clock.format(new Date(at)),
      day: (at: Date | string) => (today && sameDay(new Date(at), today) ? "Today" : yesterday && sameDay(new Date(at), yesterday) ? "Yesterday" : date.format(new Date(at))),
    };
  }, [locale, today]);

  const sources: MentionSource[] = [
    {
      trigger: "@",
      label: "People",
      items: space.members
        .filter(({ id }) => id !== user.id)
        .map((member) => ({ value: member.id, label: member.name, supportingText: member.role, icon: <Face member={member} size="xs" plain /> }))
        .concat({ value: "everyone", label: "everyone", supportingText: "Notifies the whole channel", icon: <Icon name="people" /> }),
    },
    {
      trigger: "#",
      label: "Channels",
      items: space.channels.filter(({ direct }) => !direct).map((item) => ({ value: item.id, label: item.name, supportingText: item.topic, icon: <Icon name={channelIcon(item)} /> })),
    },
    {
      trigger: "/",
      label: "Commands",
      items: [
        { value: "away", label: "away", supportingText: "Step out for a while", onSelect: () => choosePresence("away") },
        { value: "back", label: "back", supportingText: "Be online again", onSelect: () => choosePresence("online") },
        ...(space.rooms ?? []).map((item) => ({ value: `join-${item.id}`, label: `join ${item.name}`, supportingText: "Voice room", onSelect: () => (show({ kind: "room", id: item.id }), joinRoom(item.id)) })),
      ],
    },
  ];

  /** What waits for you in a channel: every message in a direct conversation, else those that mention you. */
  const waiting = (item: TeamChannel) => {
    const unseen = item.unread ? item.messages.slice(-item.unread) : [];
    return item.muted ? 0 : unseen.filter(({ text = "" }) => item.direct || text.includes(`@${user.name}`) || text.includes("@everyone")).length;
  };

  const chat: ChatContextValue = {
    me,
    space,
    channel,
    sources,
    locale,
    ...format,
    voices,
    drafts,
    anchor: (id) => `${prefix}${id}`,
    person,
    openChannel,
    openDirect,
    mention: (member, thread) => {
      const key = keyOf({ ...here, thread });
      const typed = drafts.get(key).trimEnd();
      drafts.put(key, `${typed ? `${typed} ` : ""}@${member.name} `);
    },
    openThread,
    react: (id, reaction) => {
      const had = findMessage(channel, id)?.reactions?.[reaction]?.includes(me.id) ?? false;
      react(here, id, reaction);
      on.current.onReact?.(id, reaction, !had);
    },
    vote,
    change: (id, patch) => inMessage(here, id, (message) => ({ ...message, ...patch })),
    edit: (id, text) => {
      inMessage(here, id, (message) => ({ ...message, text, edited: true }));
      on.current.onEdit?.(id, text);
    },
    remove,
    retry,
    goTo,
  };

  const composer: ComposerState = { typing, post, eager: Object.keys(views).length > 0 };
  const callRoom = call && spaces.find(({ id }) => id === call.space)?.rooms?.find(({ id }) => id === call.room);

  // The panel stays on its way out.
  const panels = useLeaving(shownPanel ? [shownPanel] : [], () => "panel");
  const [settled, setSettled] = React.useState(false);
  React.useEffect(() => setSettled(true), []);

  return (
    <ChatContext value={chat}>
      <div
        ref={root}
        data-slot="team-chat"
        data-pane={pane}
        onKeyDown={(event) => {
          // Alt with the arrow keys: the channel above or below.
          if (!event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
          event.preventDefault();
          const all = space.channels.map(({ id }) => id);
          if (!all.length) return;
          const at = channel ? all.indexOf(channel.id) : -1;
          openChannel(all[(at + (event.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]!);
        }}
        className={cn("group/chat @container/chat relative flex h-dvh w-full overflow-hidden bg-surface-container text-on-surface", className)}
      >
        <div
          inert={compact && pane === "main"}
          className={cn(
            "flex w-82 shrink-0 flex-col",
            "@max-2xl/chat:absolute @max-2xl/chat:inset-0 @max-2xl/chat:w-full @max-2xl/chat:transition-[translate] @max-2xl/chat:spring-effects-default",
            "@max-2xl/chat:group-data-[pane=main]/chat:-translate-x-full rtl:@max-2xl/chat:group-data-[pane=main]/chat:translate-x-full",
          )}
        >
          <div className="flex min-h-0 flex-1">
            <SpacesRail spaces={spaces} current={space.id} waiting={waiting} onOpen={openSpace} />
            <ChannelList
              view={view}
              waiting={waiting}
              call={call?.space === space.id ? call.room : undefined}
              shortcut={shortcut}
              microphone={microphone}
              onShow={show}
              onSearch={() => setSwitching(true)}
              onCreate={(section) => setCreating(section)}
              onReadAll={() => setSpaces((now) => now.map((item) => (item.id === space.id ? { ...item, channels: item.channels.map((one) => ({ ...one, unread: 0 })) } : item)))}
              onInvite={() => {
                void navigator.clipboard?.writeText(`${window.location.origin}/invite/${space.id}`).catch(() => {});
                snackbar.show({ message: `Invite link for ${space.name} copied` });
              }}
            />
          </div>
          <Dock
            room={callRoom ?? null}
            since={call?.since ?? 0}
            microphone={microphone}
            sound={sound}
            onMicrophone={setMic}
            onSound={setHearing}
            onPresence={choosePresence}
            onOpen={() => call && show({ kind: "room", id: call.room }, call.space)}
            onLeave={leaveRoom}
          />
        </div>

        <div
          inert={compact && pane === "list"}
          className={cn(
            "relative flex min-w-0 flex-1 py-3 pe-3",
            "@max-2xl/chat:absolute @max-2xl/chat:inset-0 @max-2xl/chat:p-0 @max-2xl/chat:transition-[translate] @max-2xl/chat:spring-effects-default",
            "@max-2xl/chat:group-data-[pane=list]/chat:translate-x-full rtl:@max-2xl/chat:group-data-[pane=list]/chat:-translate-x-full",
          )}
        >
          <main
            // On a phone the panel covers it.
            inert={compact && shownPanel !== null}
            aria-label={channel?.name ?? room?.name ?? "Activity"}
            className="relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-shape-extra-large bg-surface @max-2xl/chat:rounded-none"
          >
            {channel ? (
              <ChannelView
                key={keyOf(here)}
                channel={channel}
                fresh={fresh[keyOf(here)]}
                touch={compact}
                composer={composer}
                members={shownPanel?.kind === "members"}
                onMembers={() => {
                  opener.current = null;
                  setPanel(shownPanel?.kind === "members" ? null : everyone);
                }}
                onMute={(muted) => inChannel(here, (item) => ({ ...item, muted }))}
                onBack={() => setPane("list")}
              />
            ) : room ? (
              <RoomView
                key={keyOf({ space: space.id, channel: room.id })}
                room={room}
                joined={call?.space === space.id && call.room === room.id}
                microphone={microphone}
                sound={sound}
                onJoin={() => joinRoom(room.id)}
                onLeave={leaveRoom}
                onMicrophone={setMic}
                onSound={setHearing}
                onBack={() => setPane("list")}
              />
            ) : (
              <ActivityView onBack={() => setPane("list")} />
            )}
          </main>

          {panels.map(({ key, item, leaving, ref }) => (
            <div
              key={key}
              ref={ref}
              inert={leaving}
              data-leaving={leaving ? "" : undefined}
              className={cn(
                // Beside the conversation.
                "flex shrink-0 justify-end overflow-hidden transition-[width] spring-effects-default data-leaving:w-0 @min-[60rem]/chat:w-86",
                settled && "@min-[60rem]/chat:starting:w-0",
                // Over it.
                "@max-[60rem]/chat:absolute @max-[60rem]/chat:inset-y-3 @max-[60rem]/chat:end-3 @max-[60rem]/chat:z-20 @max-[60rem]/chat:w-86 @max-[60rem]/chat:max-w-[calc(100%-0.75rem)] @max-[60rem]/chat:rounded-shape-extra-large @max-[60rem]/chat:shadow-elevation-3",
                "@max-[60rem]/chat:transition-[translate,opacity] @max-[60rem]/chat:starting:translate-x-8 @max-[60rem]/chat:starting:opacity-0 @max-[60rem]/chat:data-leaving:w-86 @max-[60rem]/chat:data-leaving:translate-x-8 @max-[60rem]/chat:data-leaving:opacity-0",
                "@max-2xl/chat:inset-0 @max-2xl/chat:w-full @max-2xl/chat:max-w-none @max-2xl/chat:rounded-none @max-2xl/chat:shadow-none",
              )}
            >
              <div className="flex w-83 max-w-full shrink-0 flex-col overflow-hidden rounded-shape-extra-large bg-surface @max-[60rem]/chat:w-full @max-2xl/chat:rounded-none">
                {item.kind === "members" ? (
                  <MembersPanel touch={compact} onClose={closePanel} />
                ) : (
                  <ThreadPanel key={item.id} id={item.id} touch={compact} composer={composer} onClose={closePanel} />
                )}
              </div>
            </div>
          ))}
        </div>

        <QuickSwitcher
          open={switching}
          onOpenChange={setSwitching}
          shortcut={shortcut}
          onRoom={(id) => show({ kind: "room", id })}
          onActivity={() => show({ kind: "activity" })}
          onCreate={() => setCreating("")}
          onPresence={choosePresence}
        />
        <NewChannelDialog
          open={creating !== null}
          onOpenChange={(open) => !open && setCreating(null)}
          onCreate={(name, topic, isPrivate) => {
            const id = newId("channel");
            const next = { id, name, topic, private: isPrivate };
            setSpaces((now) => now.map((item) => (item.id === space.id ? { ...item, channels: [...item.channels, { ...next, section: creating || item.channels.find(({ direct }) => !direct)?.section, messages: [] }] } : item)));
            on.current.onCreateChannel?.(next, space.id);
            openChannel(id);
          }}
        />
      </div>
    </ChatContext>
  );
});

/** Ids only have to be unique where they are: two spaces can both have a "general". */
const keyOf = ({ space, channel, thread }: TeamPlace) => JSON.stringify([space, channel, thread]);

/** The one asked for, or the first, if there are any. */
const channelOf = (space: TeamSpace, id?: string) => space.channels.find((channel) => channel.id === id) ?? space.channels[0];

function findMessage(channel: TeamChannel | undefined, id: string): TeamMessage | undefined {
  for (const message of channel?.messages ?? []) {
    if (message.id === id) return message;
    const reply = message.replies?.find((one) => one.id === id);
    if (reply) return reply;
  }
}

/* --------------------------------------------------------------- people -- */

const presenceWords: Record<TeamPresence, string> = { online: "Active", away: "Away", busy: "Do not disturb", offline: "Offline" };

/** Every state has its own shape, so none depends on seeing its color. */
function PresenceMark({ presence, className }: { presence: TeamPresence; className?: string }) {
  return (
    // Important, because menus and lists size every icon in them.
    <svg viewBox="0 0 12 12" aria-hidden="true" className={cn("size-3! rounded-shape-full bg-surface ring-2 ring-surface", className)}>
      {presence === "online" && <circle cx="6" cy="6" r="5.5" className="fill-primary" />}
      {presence === "away" && <path d="M7.2.8A5.5 5.5 0 1 0 11.2 7.6 4.8 4.8 0 0 1 7.2.8Z" className="fill-tertiary" />}
      {presence === "busy" && (
        <>
          <circle cx="6" cy="6" r="5.5" className="fill-error" />
          <path d="M3.5 6h5" strokeWidth="1.8" strokeLinecap="round" className="stroke-on-error" />
        </>
      )}
      {presence === "offline" && <circle cx="6" cy="6" r="4.5" fill="none" strokeWidth="2" className="stroke-outline" />}
    </svg>
  );
}

interface FaceProps {
  member: TeamMember;
  size?: AvatarProps["size"];
  /** Without the presence mark. */
  plain?: boolean;
  /** What it sits on, for the gap around the mark. */
  on?: string;
}

/** Someone's picture. The name is always next to it, so screen readers skip this one. */
function Face({ member, size = "md", plain, on = "bg-surface ring-surface" }: FaceProps) {
  return (
    <span aria-hidden="true" className="relative inline-flex shrink-0">
      <Avatar src={member.avatarSrc} alt={member.name} size={size} color={member.color ?? "surface"} shape={member.app ? "cookie-6" : undefined} />
      {!plain && !member.app && <PresenceMark presence={member.presence ?? "offline"} className={cn("absolute -end-0.5 -bottom-0.5", size === "xs" && "size-2.5!", on)} />}
    </span>
  );
}

const nameColors = { primary: "text-primary", secondary: "text-secondary", tertiary: "text-tertiary", surface: "" };
const nameColor = ({ role, color = "surface" }: TeamMember) => (role ? nameColors[color] : "");

const banners = {
  primary: "bg-primary-container text-primary/25",
  secondary: "bg-secondary-container text-secondary/25",
  tertiary: "bg-tertiary-container text-tertiary/25",
  surface: "bg-surface-container-highest text-on-surface-variant/20",
};

/** Opens from a name or a picture: who this is, and ways to reach them. */
function Profile({ member, side = "right", children }: { member: TeamMember; side?: "right" | "left"; children: React.ReactElement }) {
  const { me, locale, openDirect, mention, channel } = useChat();
  const thread = React.useContext(ThreadContext);
  const [open, setOpen] = React.useState(false);
  const local = member.timeZone && new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: member.timeZone }).format(new Date());
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={children} />
      <PopoverContent side={side} align="start" aria-label={member.name} className="w-72 gap-0 overflow-hidden rounded-shape-extra-large p-0">
        <div className={cn("relative h-20 overflow-hidden", banners[member.color ?? "surface"])}>
          <Shape name="flower" className="absolute -end-6 -top-10 size-32" />
          <Shape name="cookie-9" className="absolute end-20 top-9 size-16" />
        </div>
        <div className="-mt-9 flex flex-col px-5 pb-5">
          <span className="w-fit rounded-shape-full bg-surface-container p-1">
            <Face member={member} size="lg" on="size-4! bg-surface-container ring-surface-container end-0.5 bottom-0.5" />
          </span>
          <span className="mt-2 text-title-large text-on-surface">{member.name}</span>
          <span className="text-body-medium text-on-surface-variant">
            {[member.role, !member.app && presenceWords[member.presence ?? "offline"], local && `${local} there`].filter(Boolean).join(" · ")}
          </span>
          {member.status && <span className="mt-3 rounded-shape-medium bg-surface-container-high px-3 py-2 text-body-medium text-on-surface">{member.status}</span>}
          {member.id !== me.id && (
            <div className="mt-4 flex gap-2">
              {!member.app && (
                <Button
                  size="sm"
                  icon={<Icon name="thread" />}
                  className="flex-1"
                  onClick={() => {
                    setOpen(false);
                    openDirect(member.id);
                  }}
                >
                  Message
                </Button>
              )}
              {channel && !channel.direct && (
                <Button
                  size="sm"
                  variant="tonal"
                  className="flex-1"
                  onClick={() => {
                    setOpen(false);
                    mention(member, thread);
                  }}
                >
                  Mention
                </Button>
              )}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/* ----------------------------------------------------------- navigation -- */

function SpacesRail({ spaces, current, waiting, onOpen }: { spaces: TeamSpace[]; current: string; waiting: (channel: TeamChannel) => number; onOpen: (id: string) => void }) {
  return (
    <nav aria-label="Spaces" className="flex w-18 shrink-0 flex-col items-center gap-3 overflow-y-auto py-4 [scrollbar-width:none]">
      {spaces.map((space) => (
        <SpaceButton
          key={space.id}
          space={space}
          active={space.id === current}
          count={space.channels.reduce((sum, channel) => sum + waiting(channel), 0)}
          unread={space.channels.some(({ unread, muted }) => unread && !muted)}
          onClick={() => onOpen(space.id)}
        />
      ))}
    </nav>
  );
}

/** A circle that turns into the space's own shape when it's open or under the pointer. */
function SpaceButton({ space, active, count, unread, onClick }: { space: TeamSpace; active: boolean; count: number; unread: boolean; onClick: () => void }) {
  const [near, setNear] = React.useState(false);
  const letters = space.name.split(/\s+/).map((word) => word[0]).join("").slice(0, 2).toUpperCase();
  const news = count ? `, ${plural(count, "mention")}` : unread ? ", unread" : "";
  return (
    <span className="relative flex w-full justify-center">
      <span
        aria-hidden="true"
        className={cn("absolute start-0 top-1/2 w-1 -translate-y-1/2 rounded-e-shape-small bg-primary transition-[height,opacity] spring-spatial-fast", active ? "h-8" : unread ? "h-2" : "h-0 opacity-0")}
      />
      <Tooltip content={space.name} side="right">
        <button
          type="button"
          aria-label={`${space.name}${news}`}
          aria-current={active ? "true" : undefined}
          onClick={onClick}
          onPointerEnter={() => setNear(true)}
          onPointerLeave={() => setNear(false)}
          className="focus-ring relative grid size-12 cursor-pointer place-items-center rounded-shape-large"
        >
          <Shape
            name={active || near ? (space.shape ?? "cookie-9") : "circle"}
            className={cn("absolute inset-0 size-full transition-[color,rotate] spring-spatial-default", active ? "rotate-0 text-primary" : near ? "-rotate-12 text-primary-container" : "-rotate-45 text-surface-container-highest")}
          />
          <span className={cn("relative text-title-medium transition-[color] spring-effects-fast", active ? "text-on-primary" : near ? "text-on-primary-container" : "text-on-surface-variant")}>{letters}</span>
          {count > 0 && <Badge count={count} className="absolute -end-1 -bottom-1 h-5 min-w-5 ring-3 ring-surface-container" />}
        </button>
      </Tooltip>
    </span>
  );
}

interface ChannelListProps {
  view: View;
  waiting: (channel: TeamChannel) => number;
  /** The room you're in. */
  call?: string;
  microphone: boolean;
  shortcut: string | null;
  onShow: (view: View) => void;
  onSearch: () => void;
  onCreate: (section: string) => void;
  onReadAll: () => void;
  onInvite: () => void;
}

const row = "h-9 w-full gap-2.5 ps-3 pe-3 text-start text-label-large font-normal pointer-coarse:h-12 [&_svg]:size-5";

function ChannelList({ view, waiting, call, microphone, shortcut, onShow, onSearch, onCreate, onReadAll, onInvite }: ChannelListProps) {
  const { me, space, person, voices } = useChat();
  const open = space.channels.filter(({ direct }) => !direct);
  const sections = [...new Set(open.map(({ section }) => section ?? "Channels"))];
  const direct = space.channels.filter(({ direct }) => direct);
  const mentions = open.reduce((sum, channel) => sum + waiting(channel), 0);

  const entry = (channel: TeamChannel) => {
    const active = view.kind === "channel" && view.id === channel.id;
    const count = waiting(channel);
    const unread = Boolean(channel.unread) && !channel.muted;
    const other = channel.direct ? person(channel.direct) : undefined;
    return (
      <NavigationDrawerItem
        key={channel.id}
        render={<button type="button" />}
        active={active}
        icon={other ? <Face member={other} size="xs" on={active ? "bg-secondary-container ring-secondary-container" : "bg-surface-container ring-surface-container"} /> : <Icon name={channelIcon(channel)} />}
        label={
          <span className={cn(unread && "font-bold text-on-surface", channel.muted && !active && "opacity-60")}>
            {channel.name}
            {unread && <span className="sr-only">, unread</span>}
          </span>
        }
        badge={
          count > 0 ? (
            <Badge count={count} label={plural(count, channel.direct ? "new message" : "mention")} className="h-5 min-w-5" />
          ) : active ? undefined : (
            <DraftMark channel={channel.id} />
          )
        }
        onClick={() => onShow({ kind: "channel", id: channel.id })}
        className={row}
      />
    );
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col pt-3">
      <div className="flex flex-col gap-2 pe-3">
        <Menu>
          <MenuTrigger
            render={
              <button
                type="button"
                className="group/name state-layer focus-ring relative flex h-12 min-w-0 cursor-pointer items-center gap-1 rounded-shape-large px-3 text-start"
              />
            }
          >
            <span className="min-w-0 flex-1 truncate font-brand text-title-large font-semibold">{space.name}</span>
            <Icon name="down" className="size-5 text-on-surface-variant transition-[rotate] spring-spatial-fast group-data-popup-open/name:rotate-180" />
          </MenuTrigger>
          <MenuContent align="start" className="min-w-56">
            <MenuItem icon={<Icon name="invite" />} onClick={onInvite}>Invite people</MenuItem>
            <MenuItem icon={<Icon name="plus" />} onClick={() => onCreate("")}>New channel</MenuItem>
            <MenuSeparator />
            <MenuItem icon={<Icon name="check" />} onClick={onReadAll}>Mark all as read</MenuItem>
          </MenuContent>
        </Menu>
        <button
          type="button"
          onClick={onSearch}
          className="state-layer focus-ring relative flex h-10 cursor-pointer items-center gap-2 rounded-shape-full bg-surface-container-highest ps-3 pe-3.5 text-body-medium text-on-surface-variant"
        >
          <Icon name="search" className="size-5" />
          <span className="flex-1 text-start">Jump to…</span>
          {shortcut && (
            <span aria-hidden="true" className="text-label-medium opacity-80 pointer-coarse:hidden">
              <Shortcut keys={shortcut} />
            </span>
          )}
        </button>
      </div>

      <ScrollArea fade className="mt-2 flex-1">
        <nav aria-label={`${space.name} channels`} data-goo="" className="relative isolate flex flex-col gap-3 pe-3 pb-4">
          <NavigationDrawerItem
            render={<button type="button" />}
            active={view.kind === "activity"}
            icon={<Icon name="activity" />}
            label="Activity"
            badge={mentions > 0 ? <Badge count={mentions} label={plural(mentions, "mention")} className="h-5 min-w-5" /> : undefined}
            onClick={() => onShow({ kind: "activity" })}
            className={row}
          />
          {sections.map((section) => (
            <Section
              key={section}
              title={section}
              action={
                <Button size="icon-xs" variant="standard" aria-label={`New channel in ${section}`} onClick={() => onCreate(section)}>
                  <Icon name="plus" />
                </Button>
              }
            >
              {open.filter((channel) => (channel.section ?? "Channels") === section).map(entry)}
            </Section>
          ))}
          {!!space.rooms?.length && (
            <Section title="Voice rooms">
              {space.rooms.map((room) => {
                const people = call === room.id ? [...new Set([...room.people, me.id])] : room.people;
                return (
                  <div key={room.id} className="flex flex-col">
                    <NavigationDrawerItem
                      render={<button type="button" />}
                      active={view.kind === "room" && view.id === room.id}
                      icon={<Icon name="room" />}
                      label={room.name}
                      badge={room.live && people.length > 0 ? <span className="rounded-shape-small bg-error-container px-1.5 py-0.5 text-label-small text-on-error-container">Live</span> : undefined}
                      onClick={() => onShow({ kind: "room", id: room.id })}
                      className={row}
                    />
                    {people.length > 0 && (
                      <ul aria-label={`In ${room.name}`} className="ms-9 flex flex-col gap-0.5 py-1">
                        {people.map((id) => (
                          <Listener key={id} member={person(id)} voices={voices} muted={id === me.id ? !microphone : room.muted?.includes(id)} />
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </Section>
          )}
          {direct.length > 0 && <Section title="Direct messages">{direct.map(entry)}</Section>}
        </nav>
      </ScrollArea>
    </div>
  );
}

/** There's something in this channel's field that wasn't sent. */
function DraftMark({ channel }: { channel: string }) {
  const { drafts, space } = useChat();
  const key = keyOf({ space: space.id, channel });
  const has = React.useSyncExternalStore(drafts.subscribe, () => drafts.get(key).trim() !== "", () => false);
  return has ? (
    <span role="img" aria-label="Draft" className="flex opacity-70 [&_svg]:size-4">
      <Icon name="edit" />
    </span>
  ) : null;
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Collapsible defaultOpen>
      <div className="flex items-center gap-1">
        <CollapsibleTrigger className="group state-layer relative flex h-8 min-w-0 flex-1 items-center gap-1 rounded-shape-full ps-3 pe-2 text-title-small text-on-surface-variant pointer-coarse:h-11">
          <span className="truncate">{title}</span>
          <Icon name="down" className="size-4 transition-[rotate] spring-spatial-fast not-group-data-panel-open:-rotate-90" />
        </CollapsibleTrigger>
        {action}
      </div>
      <CollapsiblePanel>
        <div className="flex flex-col gap-0.5 pt-0.5">{children}</div>
      </CollapsiblePanel>
    </Collapsible>
  );
}

/** Someone in a voice room, in the list of channels. */
function Listener({ member, voices, muted }: { member: TeamMember; voices: ChatContextValue["voices"]; muted?: boolean }) {
  const talking = useStored(voices, member.id, 0) > 0.1 && !muted;
  return (
    <li className="flex h-7 items-center gap-2 text-body-medium text-on-surface-variant">
      <span className={cn("flex rounded-shape-full ring-2 transition-[box-shadow] spring-effects-fast", talking ? "ring-primary" : "ring-transparent")}>
        <Face member={member} size="xs" plain />
      </span>
      <span className={cn("min-w-0 truncate", talking && "text-on-surface")}>{member.name}</span>
      {muted && (
        <span role="img" aria-label="Muted" className="flex">
          <Icon name="mic" off className="size-4 opacity-70" />
        </span>
      )}
    </li>
  );
}

interface DockProps {
  room: TeamRoom | null;
  since: number;
  microphone: boolean;
  sound: boolean;
  onMicrophone: (on: boolean) => void;
  onSound: (on: boolean) => void;
  onPresence: (presence: TeamPresence) => void;
  onOpen: () => void;
  onLeave: () => void;
}

/** You, at the bottom of the list. It grows while you're in a voice room, wherever else you go. */
function Dock({ room, since, microphone, sound, onMicrophone, onSound, onPresence, onOpen, onLeave }: DockProps) {
  const { me } = useChat();
  const last = React.useRef(room);
  React.useEffect(() => {
    if (room) last.current = room;
  });
  const shown = room ?? last.current;
  return (
    <div className="mx-3 mb-3 flex flex-col rounded-shape-extra-large bg-surface-container-highest p-2">
      <div inert={!room} className={cn("grid transition-[grid-template-rows,opacity] spring-spatial-default", room ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0")}>
        <div className="min-h-0 overflow-hidden">
          <div className="mb-2 flex items-center gap-1 rounded-shape-large-increased bg-primary-container p-1.5 text-on-primary-container">
            <button type="button" onClick={onOpen} className="state-layer focus-ring relative flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-shape-large px-2 py-1 text-start focus-visible:-outline-offset-2">
              <Loading variant="morph" size={28} aria-hidden="true" className="shrink-0" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-label-large">{shown?.name}</span>
                <span className="text-body-small tabular-nums opacity-80">{room ? <Elapsed since={since} /> : null}</span>
              </span>
              <span className="sr-only">, open the room</span>
            </button>
            <Button size="icon" variant="filled" aria-label={`Leave ${shown?.name ?? "the room"}`} onClick={onLeave} className="bg-error text-on-error">
              <Icon name="leave" />
            </Button>
          </div>
        </div>
      </div>
      <div className="flex items-center">
        <Menu>
          <MenuTrigger
            render={<button type="button" className="state-layer focus-ring relative flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-shape-large-increased py-1 ps-1.5 pe-2 text-start" />}
          >
            <Face member={me} on="bg-surface-container-highest ring-surface-container-highest" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-label-large">{me.name}</span>
              <span className="truncate text-body-small text-on-surface-variant">{presenceWords[me.presence ?? "online"]}</span>
            </span>
          </MenuTrigger>
          <MenuContent side="top" align="start" sideOffset={12} className="min-w-52">
            <MenuRadioGroup value={me.presence} onValueChange={(value) => onPresence(value as TeamPresence)}>
              {(["online", "away", "busy", "offline"] as const).map((presence) => (
                <MenuRadioItem key={presence} value={presence} trailing={<PresenceMark presence={presence} className="bg-transparent ring-0" />}>
                  {presence === "offline" ? "Appear offline" : presenceWords[presence]}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </MenuContent>
        </Menu>
        <CallToggle name="mic" label="Mute microphone" off={!microphone} onChange={(off) => onMicrophone(!off)} />
        <CallToggle name="headphones" label="Turn off sound" off={!sound} onChange={(off) => onSound(!off)} />
      </div>
    </div>
  );
}

function CallToggle({ name, label, off, onChange, size = "icon" }: { name: "mic" | "headphones"; label: string; off: boolean; onChange: (off: boolean) => void; size?: "icon" | "icon-md" }) {
  return (
    <Tooltip content={label}>
      <ToggleButton size={size} variant="standard" aria-label={label} pressed={off} onPressedChange={onChange} className="data-pressed:bg-error-container data-pressed:text-on-error-container">
        <Icon name={name} off={off} />
      </ToggleButton>
    </Tooltip>
  );
}

/** How long you've been in, counting up. */
function Elapsed({ since }: { since: number }) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.round((now - since) / 1000));
  return <span role="timer">{`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`}</span>;
}

/* ------------------------------------------------------------- messages -- */

const inline = /(https?:\/\/[^\s<]*[^\s<.,;:!?)\]])|`([^`\n]+)`|\*([^*\n]+)\*/g;

/** Links, `code`, *bold*, people and channels. The rest stays as it was typed. */
function MessageText({ text }: { text: string }) {
  const { me, space, sources, openChannel, person } = useChat();
  const styled = (part: string, key: number) => {
    const out: React.ReactNode[] = [];
    let end = 0;
    for (const match of part.matchAll(inline)) {
      const [whole, link, code, bold] = match;
      out.push(part.slice(end, match.index));
      if (link) out.push(<a key={match.index} href={link} target="_blank" rel="noreferrer" className="focus-ring rounded-shape-extra-small text-primary underline underline-offset-2">{link.replace(/^https?:\/\//, "")}</a>);
      if (code) out.push(<code key={match.index} className="rounded-shape-extra-small bg-surface-container-highest px-1 py-0.5 font-mono text-body-small">{code}</code>);
      if (bold) out.push(<strong key={match.index}>{bold}</strong>);
      end = match.index + whole.length;
    }
    out.push(part.slice(end));
    return <React.Fragment key={key}>{out}</React.Fragment>;
  };

  const mentions = [...findMentions(text, [...sources.slice(0, 2), { trigger: "@", items: [{ value: me.id, label: me.name }] }])];
  const parts: React.ReactNode[] = [];
  let end = 0;
  for (const { trigger, item, start, end: stop } of mentions) {
    parts.push(styled(text.slice(end, start), start));
    const words = text.slice(start, stop);
    const look = "focus-ring cursor-pointer rounded-shape-extra-small px-0.5 font-medium box-decoration-clone";
    if (trigger === "#") {
      parts.push(
        <button key={`m${start}`} type="button" onClick={() => openChannel(item.value)} className={cn(look, "text-primary hover:underline")}>
          {words}
        </button>,
      );
    } else if (space.members.some(({ id }) => id === item.value) && item.value !== me.id) {
      parts.push(
        <Profile key={`m${start}`} member={person(item.value)}>
          <button type="button" className={cn(look, "bg-primary/12 text-primary hover:bg-primary/20")}>
            {words}
          </button>
        </Profile>,
      );
    } else {
      parts.push(
        <span key={`m${start}`} className="rounded-shape-extra-small bg-tertiary-container box-decoration-clone px-1 font-medium text-on-tertiary-container">
          {words}
        </span>,
      );
    }
    end = stop;
  }
  parts.push(styled(text.slice(end), text.length));
  return (
    <p dir="auto" className="text-body-large wrap-anywhere whitespace-pre-wrap">
      {parts}
    </p>
  );
}

/** Everyone's choice, filling up behind the words. */
function Poll({ message }: { message: TeamMessage }) {
  const { me, vote } = useChat();
  const poll = message.poll!;
  const total = poll.options.reduce((sum, { votes }) => sum + votes.length, 0);
  return (
    <div role="group" aria-label={poll.question} className="mt-1 flex w-full max-w-md flex-col gap-1.5 rounded-shape-large-increased bg-surface-container-low p-4">
      <span dir="auto" className="text-title-medium">{poll.question}</span>
      {poll.options.map(({ label, votes }, i) => {
        const mine = votes.includes(me.id);
        const part = total ? votes.length / total : 0;
        return (
          <button
            key={label}
            type="button"
            aria-pressed={mine}
            onClick={() => vote(message.id, i)}
            className="state-layer focus-ring relative isolate flex min-h-11 cursor-pointer items-center gap-2 overflow-hidden rounded-shape-medium bg-surface-container-highest px-3 py-2 text-start text-body-medium"
          >
            <span
              aria-hidden="true"
              style={{ width: `${part * 100}%` }}
              className={cn("absolute inset-y-0 start-0 -z-10 transition-[width,background-color] spring-spatial-default", mine ? "bg-primary-container" : "bg-secondary-container")}
            />
            <span dir="auto" className="min-w-0 flex-1 text-start">{label}</span>
            {mine && <Icon name="check" className="size-5 animate-pop text-primary" />}
            <span className="text-label-large tabular-nums">
              <RollingNumber value={votes.length} />
              <span className="sr-only"> {votes.length === 1 ? "vote" : "votes"}</span>
            </span>
          </button>
        );
      })}
      <span className="pt-0.5 text-body-small text-on-surface-variant">
        {plural(total, "vote")}
        {poll.options.some(({ votes }) => votes.includes(me.id)) && ". Press yours again to take it back."}
      </span>
    </div>
  );
}

/** Six faces to choose from, in a small popover. */
function ReactionPicker({ onPick, trigger }: { onPick: (reaction: ReactionName) => void; trigger: (open: React.ReactElement) => React.ReactElement }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      {trigger(
        <PopoverTrigger
          render={
            <Button size="icon-xs" variant="standard" aria-label="Add a reaction">
              <Icon name="smile" />
            </Button>
          }
        />,
      )}
      <PopoverContent side="top" align="end" aria-label="Reactions" className="w-auto flex-row gap-0 overflow-visible rounded-shape-extra-large p-1.5">
        {reactionNames.map((name) => (
          <ReactionChoice
            key={name}
            name={name}
            onClick={() => {
              setOpen(false);
              onPick(name);
            }}
          />
        ))}
      </PopoverContent>
    </Popover>
  );
}

function ReactionChoice({ name, large, onClick }: { name: ReactionName; large?: boolean; onClick: () => void }) {
  const [near, setNear] = React.useState(false);
  return (
    <button
      type="button"
      aria-label={reactionKinds[name].label}
      onClick={onClick}
      onPointerEnter={() => setNear(true)}
      onPointerLeave={() => setNear(false)}
      className={cn("state-layer focus-ring relative grid cursor-pointer place-items-center rounded-shape-full", large ? "size-12" : "size-10")}
    >
      <ReactionIcon reaction={name} energy={near ? 1 : 0} className={cn("transition-[scale] spring-spatial-fast", large ? "size-8" : "size-6", near && "scale-115")} />
    </button>
  );
}

function Reactions({ message }: { message: TeamMessage }) {
  const { me, space, react } = useChat();
  const given = reactionNames.flatMap((name) => (message.reactions?.[name]?.length ? [[name, message.reactions[name]!] as const] : []));
  if (!given.length) return null;
  return (
    <div role="group" aria-label="Reactions" className="mt-1.5 flex flex-wrap items-center gap-1">
      {given.map(([name, who]) => (
        <Tooltip key={name} content={names(who, space.members, me.id)}>
          <ToggleButton
            size="xs"
            pressed={who.includes(me.id)}
            onPressedChange={() => react(message.id, name)}
            aria-label={`${reactionKinds[name].label}, ${who.length}`}
            className="gap-1.5 bg-surface-container ps-1.5 pe-2.5 text-on-surface-variant [--ex-control-height:1.875rem] data-pressed:bg-primary-container data-pressed:text-on-primary-container"
          >
            <ReactionIcon reaction={name} />
            <RollingNumber value={who.length} />
          </ToggleButton>
        </Tooltip>
      ))}
      <ReactionPicker onPick={(name) => react(message.id, name)} trigger={(open) => open} />
    </div>
  );
}

interface MessageRowProps {
  message: TeamMessage;
  /** The same person goes on talking: without the name and the picture. */
  continued?: boolean;
  /** It's shown in a thread, so it can't start another one. */
  inThread?: boolean;
  /** The message a thread is about. It's in the channel too, under its own id. */
  copy?: boolean;
  /** Tab stops here. The arrow keys go to the others. */
  reachable?: boolean;
  editing?: boolean;
  onEditing: (id: string | null) => void;
}

function MessageRow({ message, continued, inThread, copy, reachable, editing, onEditing }: MessageRowProps) {
  const chat = useChat();
  const { me, time } = chat;
  const author = chat.person(message.from);
  const mine = message.from === me.id;
  // The buttons wait until someone comes near. There can be hundreds of messages.
  const [near, setNear] = React.useState(false);
  const [sheet, setSheet] = React.useState(false);
  const hold = React.useRef<{ timer: number; x: number; y: number } | null>(null);
  const letGo = () => {
    window.clearTimeout(hold.current?.timer);
    hold.current = null;
  };
  React.useEffect(() => letGo, []);

  const id = `${chat.anchor(message.id)}${copy ? "-copy" : ""}`;
  const forMe = !mine && (message.text?.includes(`@${me.name}`) || message.text?.includes("@everyone"));

  if (message.notice) {
    return (
      <div id={id} data-slot="team-chat-notice" className="px-7 py-2 text-body-medium text-on-surface-variant">
        <span className="text-label-large">{author.name}</span> {message.text}
      </div>
    );
  }

  const actions = {
    react: (reaction: ReactionName) => chat.react(message.id, reaction),
    thread: inThread ? undefined : () => chat.openThread(message.id),
    save: () => chat.change(message.id, { saved: !message.saved }),
    pin: inThread ? undefined : () => chat.change(message.id, { pinned: !message.pinned }),
    copy: message.text ? () => void navigator.clipboard?.writeText(message.text!).catch(() => {}) : undefined,
    edit: mine && message.text ? () => onEditing(message.id) : undefined,
    remove: mine ? () => chat.remove(message) : undefined,
  };

  return (
    <div
      id={id}
      role="article"
      aria-labelledby={`${id}-who`}
      tabIndex={reachable ? 0 : -1}
      data-slot="team-chat-message"
      onPointerEnter={() => setNear(true)}
      onFocus={() => setNear(true)}
      onPointerDown={(event) => {
        if (event.pointerType !== "touch" || editing) return;
        hold.current = { timer: window.setTimeout(() => setSheet(true), 450), x: event.clientX, y: event.clientY };
      }}
      onPointerMove={(event) => hold.current && Math.hypot(event.clientX - hold.current.x, event.clientY - hold.current.y) > 10 && letGo()}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onKeyDown={(event) => {
        // The keys for a context menu, for keyboards on a touch screen, where nothing hovers.
        if (event.target !== event.currentTarget || (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10"))) return;
        event.preventDefault();
        setSheet(true);
      }}
      className={cn(
        "group/row focus-ring relative mx-2 grid scroll-my-16 grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 rounded-shape-medium px-3 py-1 transition-colors spring-effects-fast focus-visible:-outline-offset-2 pointer-coarse:select-none",
        continued ? "" : "mt-3",
        forMe ? "bg-tertiary/10" : "not-pointer-coarse:hover:bg-surface-container-low has-data-popup-open:bg-surface-container-low",
        "data-highlighted:bg-tertiary-container",
        message.status === "sending" && "opacity-60",
      )}
    >
      {continued ? (
        <span className="pt-1 text-center text-label-small text-on-surface-variant tabular-nums opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100">
          <time suppressHydrationWarning>{time(message.at)}</time>
        </span>
      ) : (
        <Profile member={author}>
          <button type="button" tabIndex={-1} aria-label={`${author.name}, profile`} className="focus-ring mt-0.5 h-fit w-fit cursor-pointer rounded-shape-full">
            <Face member={author} plain />
          </button>
        </Profile>
      )}

      <div className="flex min-w-0 flex-col items-start">
        <span id={`${id}-who`} className={cn("flex max-w-full items-baseline gap-2", continued && "sr-only")}>
          <Profile member={author}>
            <button type="button" tabIndex={continued ? -1 : undefined} className={cn("focus-ring cursor-pointer truncate rounded-shape-extra-small text-title-small-emphasized hover:underline", nameColor(author))}>
              {author.name}
            </button>
          </Profile>
          {author.app && <span className="rounded-shape-extra-small bg-surface-container-highest px-1.5 text-label-small text-on-surface-variant">App</span>}
          <time suppressHydrationWarning className="shrink-0 text-body-small text-on-surface-variant tabular-nums">
            {time(message.at)}
          </time>
          {message.pinned && !inThread && (
            <span role="img" aria-label="Pinned" className="flex self-center text-on-surface-variant">
              <Icon name="pin" className="size-4" />
            </span>
          )}
        </span>

        {editing && message.text !== undefined ? (
          <EditBox
            text={message.text}
            onCancel={() => onEditing(null)}
            onSave={(text) => {
              if (text && text !== message.text) chat.edit(message.id, text);
              onEditing(null);
            }}
          />
        ) : (
          message.text && (
            <div className="flex max-w-full flex-wrap items-baseline gap-x-1.5">
              <MessageText text={message.text} />
              {message.edited && <span className="text-body-small text-on-surface-variant">(edited)</span>}
            </div>
          )
        )}
        {!!message.media?.length && (
          <BubbleGallery
            items={message.media}
            className="mt-1.5 w-80 max-w-full min-w-0 [--ex-corner-bottom:var(--ex-shape-corner-large-increased)] [--ex-corner-top:var(--ex-shape-corner-large-increased)]"
          />
        )}
        {message.files?.map((file) => (
          <a
            key={file.name}
            href={file.url}
            download={file.name}
            className="state-layer focus-ring relative mt-1.5 flex w-72 max-w-full items-center gap-3 rounded-shape-large bg-surface-container-low p-2 pe-4"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-shape-medium bg-tertiary-container text-on-tertiary-container">
              <Icon name="file" className="size-5" />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-label-large">{file.name}</span>
              <span className="text-body-small text-on-surface-variant">{formatSize(file.size)}</span>
            </span>
          </a>
        ))}
        {message.code && <CodeBlock {...message.code} maxHeight="16rem" className="mt-1.5 w-full max-w-xl" />}
        {message.poll && <Poll message={message} />}
        {message.content}
        <Reactions message={message} />
        {!inThread && !!message.replies?.length && <ThreadSummary message={message} />}
        {message.status === "failed" && (
          <span role="alert" className="mt-1 flex items-center gap-1 text-body-small text-error">
            Not sent.
            <Button size="xs" variant="text" onClick={() => chat.retry(message)} className="text-error">Try again</Button>
          </span>
        )}
      </div>

      {near && !editing && <RowActions actions={actions} message={message} />}
      <ActionSheet open={sheet} onOpenChange={setSheet} actions={actions} message={message} />
    </div>
  );
}

function ThreadSummary({ message }: { message: TeamMessage }) {
  const { person, openThread, time } = useChat();
  const replies = message.replies!;
  const people = [...new Set(replies.map(({ from }) => from))].slice(0, 3);
  return (
    <button
      type="button"
      onClick={() => openThread(message.id)}
      className="state-layer focus-ring relative -ms-1.5 mt-1 flex h-9 max-w-full cursor-pointer items-center gap-2 rounded-shape-full ps-1.5 pe-3 text-label-large text-primary"
    >
      <span aria-hidden="true" className="flex">
        <AvatarGroup size="xs" aria-hidden="true" className="-space-x-1">
          {people.map((id) => {
            const member = person(id);
            return <Avatar key={id} size="xs" src={member.avatarSrc} alt={member.name} color={member.color ?? "surface"} />;
          })}
        </AvatarGroup>
      </span>
      <span className="shrink-0">
        <RollingNumber value={replies.length} /> {replies.length === 1 ? "reply" : "replies"}
      </span>
      <span suppressHydrationWarning className="truncate text-body-small text-on-surface-variant">Last at {time(replies.at(-1)!.at)}</span>
    </button>
  );
}

function EditBox({ text, onSave, onCancel }: { text: string; onSave: (text: string) => void; onCancel: () => void }) {
  const [value, setValue] = React.useState(text);
  return (
    <div className="flex w-full max-w-2xl flex-col gap-2 py-1">
      <TextField
        multiline
        autoFocus
        label="Edit message"
        labelPlacement="outside"
        variant="soft"
        rows={1}
        maxRows={8}
        value={value}
        onValueChange={setValue}
        onFocus={({ target }) => target.setSelectionRange(target.value.length, target.value.length)}
        onKeyDown={(event) => {
          if (event.key === "Escape") onCancel();
          else if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) onSave(value.trim());
          else return;
          event.preventDefault();
          event.stopPropagation();
        }}
        className="[&_label]:sr-only"
      />
      <div className="flex gap-2">
        <Button size="xs" disabled={!value.trim()} onClick={() => onSave(value.trim())}>Save</Button>
        <Button size="xs" variant="text" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}

interface RowActionsProps {
  message: TeamMessage;
  actions: { react: (reaction: ReactionName) => void; save: () => void } & Partial<Record<"thread" | "pin" | "copy" | "edit" | "remove", () => void>>;
}

/** Over the corner of a message, while the pointer or the focus is on it. */
function RowActions({ message, actions }: RowActionsProps) {
  return (
    <Toolbar
      aria-label="Message actions"
      className={cn(
        "pointer-events-none absolute end-3 -top-6 z-10 h-9 gap-0 bg-surface-container-high px-0.5 opacity-0 shadow-elevation-1 transition-opacity spring-effects-fast pointer-coarse:hidden",
        "group-hover/row:pointer-events-auto group-hover/row:opacity-100 group-has-focus-visible/row:pointer-events-auto group-has-focus-visible/row:opacity-100 group-focus-visible/row:pointer-events-auto group-focus-visible/row:opacity-100",
        "has-data-popup-open:pointer-events-auto has-data-popup-open:opacity-100",
      )}
    >
      {(["like", "love", "laugh"] as const).map((name) => (
        <ToolbarButton key={name} render={<Button size="icon-xs" variant="standard" aria-label={reactionKinds[name].label} />} onClick={() => actions.react(name)}>
          <ReactionIcon reaction={name} outlined={!message.reactions?.[name]?.length} className="size-5" />
        </ToolbarButton>
      ))}
      <ReactionPicker onPick={actions.react} trigger={(open) => <ToolbarButton render={open} />} />
      {actions.thread && (
        <ToolbarButton render={<Button size="icon-xs" variant="standard" aria-label="Reply in thread" />} onClick={actions.thread}>
          <Icon name="thread" />
        </ToolbarButton>
      )}
      <ToolbarButton render={<Button size="icon-xs" variant="standard" aria-label={message.saved ? "Remove from saved" : "Save for later"} />} onClick={actions.save}>
        <Icon name="save" filled={message.saved} className={message.saved ? "text-primary" : undefined} />
      </ToolbarButton>
      <Menu>
        <ToolbarButton render={<MenuTrigger render={<Button size="icon-xs" variant="standard" aria-label="More" />} />}>
          <Icon name="more" />
        </ToolbarButton>
        <MenuContent align="end" className="min-w-48">
          {actions.copy && <MenuItem icon={<Icon name="copy" />} onClick={actions.copy}>Copy text</MenuItem>}
          {actions.pin && <MenuItem icon={<Icon name="pin" />} onClick={actions.pin}>{message.pinned ? "Unpin" : "Pin to channel"}</MenuItem>}
          {actions.edit && <MenuItem icon={<Icon name="edit" />} onClick={actions.edit}>Edit</MenuItem>}
          {actions.remove && (
            <MenuItem icon={<Icon name="trash" />} onClick={actions.remove} className="text-error">
              Delete
            </MenuItem>
          )}
        </MenuContent>
      </Menu>
    </Toolbar>
  );
}

/** The same on a touch screen: hold a message. */
function ActionSheet({ message, actions, open, onOpenChange }: RowActionsProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const item = (icon: IconName, label: string, run?: () => void, className?: string) =>
    run && (
      <button
        type="button"
        onClick={() => {
          onOpenChange(false);
          run();
        }}
        className={cn("state-layer focus-ring relative flex h-13 cursor-pointer items-center gap-4 rounded-shape-large px-3 text-start text-body-large", className)}
      >
        <Icon name={icon} className="size-6" />
        {label}
      </button>
    );
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange}>
      <BottomSheetContent>
        <BottomSheetTitle className="sr-only">Message actions</BottomSheetTitle>
        <div className="flex justify-between rounded-shape-extra-large bg-surface-container-high p-1.5">
          {reactionNames.map((name) => (
            <ReactionChoice
              key={name}
              name={name}
              large
              onClick={() => {
                onOpenChange(false);
                actions.react(name);
              }}
            />
          ))}
        </div>
        <div className="flex flex-col">
          {item("thread", "Reply in thread", actions.thread)}
          {item("save", message.saved ? "Remove from saved" : "Save for later", actions.save)}
          {item("copy", "Copy text", actions.copy)}
          {item("pin", message.pinned ? "Unpin" : "Pin to channel", actions.pin)}
          {item("edit", "Edit", actions.edit)}
          {item("trash", "Delete", actions.remove, "text-error")}
        </div>
      </BottomSheetContent>
    </BottomSheet>
  );
}

/** The messages of a channel or a thread, in runs, with a line for every day and one above what's new. */
function Messages({ messages, fresh, inThread, editing, onEditing }: { messages: TeamMessage[]; fresh?: string; inThread?: boolean; editing: string | null; onEditing: (id: string | null) => void }) {
  const { day } = useChat();
  return messages.map((message, i) => {
    const before = messages[i - 1];
    const newDay = !inThread && (!before || day(before.at) !== day(message.at));
    const isFresh = message.id === fresh;
    const continued =
      !!before && !newDay && !isFresh && before.from === message.from && !before.notice && !before.replies?.length && new Date(message.at).getTime() - new Date(before.at).getTime() < 5 * 6e4;
    return (
      <React.Fragment key={message.id}>
        {newDay && <Line label={day(message.at)} />}
        {isFresh && <Line label="New" fresh />}
        <MessageRow message={message} continued={continued} inThread={inThread} reachable={i === messages.length - 1} editing={editing === message.id} onEditing={onEditing} />
      </React.Fragment>
    );
  });
}

function Line({ label, fresh }: { label: string; fresh?: boolean }) {
  return (
    <div role="separator" aria-label={label} className={cn("mt-4 flex items-center gap-3 px-5 text-label-medium", fresh ? "text-primary" : "text-on-surface-variant")}>
      <Divider aria-hidden="true" className={cn("flex-1", fresh && "bg-primary")} />
      <span suppressHydrationWarning>{label}</span>
      {!fresh && <Divider aria-hidden="true" className="flex-1" />}
    </div>
  );
}

/** Up and down go from message to message. */
function walk(event: React.KeyboardEvent<HTMLElement>) {
  if (event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown") || !(event.target as HTMLElement).matches("[data-slot=team-chat-message]")) return;
  const rows = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-slot=team-chat-message]")];
  const next = rows[rows.indexOf(event.target as HTMLElement) + (event.key === "ArrowUp" ? -1 : 1)];
  if (!next) return;
  event.preventDefault();
  next.focus();
}

/* ------------------------------------------------------------- composer -- */

interface ComposerState {
  /** Someone opened a channel. Before that, taking the focus would pull a page to a block they only scrolled past. */
  eager: boolean;
  typing: Record<string, string | undefined>;
  post: (message: OutgoingMessage, place: TeamPlace) => void;
}

interface ComposerProps {
  state: ComposerState;
  channel: TeamChannel;
  thread?: string;
  label: string;
  touch: boolean;
  dropTarget?: React.RefObject<HTMLElement | null>;
  onUp?: () => void;
  onSend?: (message: OutgoingMessage) => void;
}

function Composer({ state, channel, thread, label, touch, dropTarget, onUp, onSend }: ComposerProps) {
  const { sources, person, space, drafts } = useChat();
  const place = { space: space.id, channel: channel.id, thread };
  const key = keyOf(place);
  const text = useStored(drafts, key, "");
  const writer = state.typing[key];
  return (
    <div className="flex flex-col px-3 pb-3 @max-2xl/chat:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div aria-live="polite" className="flex h-7 items-center gap-2 px-4 text-body-small text-on-surface-variant">
        {writer && (
          <span className="flex animate-fade-in items-center gap-2">
            <Loading variant="dots" size={16} aria-hidden="true" />
            {person(writer).name} is typing
          </span>
        )}
      </div>
      <MessageInput
        // On a phone the keyboard would cover what you came to read.
        autoFocus={!touch && (state.eager || thread !== undefined)}
        label={label}
        value={text}
        onValueChange={(value) => drafts.put(key, value)}
        onSend={(message) => {
          state.post(message, place);
          onSend?.(message);
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowUp" || event.altKey || event.currentTarget.value || !onUp) return;
          event.preventDefault();
          onUp();
        }}
        mentions={thread ? sources.slice(0, 2) : sources}
        dropTarget={dropTarget}
        maxSize={25e6}
        maxFiles={10}
        tools={<EmojiButton />}
      />
    </div>
  );
}

const emoji = ["😄", "😂", "🥲", "😮", "🤔", "😴", "👍", "👏", "🙏", "🎉", "❤️", "🔥", "☕", "🌊", "🎙️", "📻", "✅", "👀"];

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
            className="state-layer focus-ring relative grid size-10 cursor-pointer place-items-center rounded-shape-medium text-title-large"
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

/* -------------------------------------------------------------- channel -- */

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <Button size="icon" variant="standard" aria-label="Back to channels" onClick={onClick} className="hidden @max-2xl/chat:inline-flex">
      <Icon name="back" className="rtl:-scale-x-100" />
    </Button>
  );
}

const header = "flex h-16 shrink-0 items-center gap-1 border-b border-outline-variant/60 ps-5 pe-3 @max-2xl/chat:ps-2";

interface ChannelViewProps {
  channel: TeamChannel;
  fresh?: string;
  touch: boolean;
  composer: ComposerState;
  /** The list of members is open. */
  members: boolean;
  onMembers: () => void;
  onMute: (muted: boolean) => void;
  onBack: () => void;
}

function ChannelView({ channel, fresh, touch, composer, members, onMembers, onMute, onBack }: ChannelViewProps) {
  const { me, space, person } = useChat();
  const area = React.useRef<HTMLDivElement>(null);
  const [editing, setEditing] = React.useState<string | null>(null);
  const other = channel.direct ? person(channel.direct) : undefined;
  const people = membersOf(space, me).filter(({ app }) => !app);
  return (
    <div ref={area} className="flex min-h-0 flex-1 flex-col">
      <header className={header}>
        <BackButton onClick={onBack} />
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {other ? <Face member={other} size="sm" /> : <Icon name={channelIcon(channel)} className="size-5 text-on-surface-variant" />}
          <div className="flex min-w-0 flex-col @min-[80rem]/chat:flex-row @min-[80rem]/chat:items-baseline @min-[80rem]/chat:gap-3">
            <h2 className="truncate text-title-medium-emphasized">{channel.name}</h2>
            <p className="truncate text-body-small text-on-surface-variant">{other ? (other.status ?? presenceWords[other.presence ?? "offline"]) : channel.topic}</p>
          </div>
        </div>
        <Pins channel={channel} />
        <Menu>
          <MenuTrigger render={<Button size="icon" variant="standard" aria-label="Notifications" />}>
            <Icon name="bell" off={channel.muted} />
          </MenuTrigger>
          <MenuContent align="end" className="min-w-56">
            <MenuCheckboxItem checked={channel.muted ?? false} onCheckedChange={onMute}>
              Mute this {other ? "conversation" : "channel"}
            </MenuCheckboxItem>
          </MenuContent>
        </Menu>
        {!other && (
          <Tooltip content={members ? "Hide members" : "Show members"}>
            <ToggleButton size="sm" variant="standard" pressed={members} onPressedChange={onMembers} aria-label={plural(people.length, "member")} data-members="" className="gap-2 px-3 data-pressed:bg-secondary-container data-pressed:text-on-secondary-container">
              <Icon name="people" />
              <span className="tabular-nums">{people.length}</span>
            </ToggleButton>
          </Tooltip>
        )}
      </header>

      <Conversation labels={{ log: other ? `Messages with ${other.name}` : `Messages in ${channel.name}` }}>
        <div onKeyDown={walk} className="mt-auto flex animate-fade-in flex-col pb-2">
          <div className="flex flex-col items-start gap-1 px-5 pt-10 pb-2">
            {other ? (
              <Face member={other} size="xl" plain />
            ) : (
              <span className="relative grid size-16 place-items-center">
                <Shape name="cookie-9" className="absolute inset-0 size-full text-primary-container" />
                <Icon name={channelIcon(channel)} className="relative size-8 text-on-primary-container" />
              </span>
            )}
            <h3 className="mt-2 font-brand text-headline-small font-semibold">{channel.name}</h3>
            <p className="max-w-prose text-body-medium text-on-surface-variant">
              {other ? `Only ${other.name.split(" ")[0]} and you can read this.` : (channel.topic ?? "It’s quiet here. Say the first thing.")}
            </p>
          </div>
          <Messages messages={channel.messages} fresh={fresh} editing={editing} onEditing={setEditing} />
        </div>
        <ConversationScrollButton />
      </Conversation>

      <Composer
        state={composer}
        channel={channel}
        label={`Message ${other ? other.name : `#${channel.name}`}`}
        touch={touch}
        dropTarget={area}
        onUp={() => setEditing(channel.messages.filter(({ from, text }) => from === me.id && text).at(-1)?.id ?? null)}
      />
    </div>
  );
}

function Pins({ channel }: { channel: TeamChannel }) {
  const { person, time, goTo } = useChat();
  const [open, setOpen] = React.useState(false);
  const pinned = channel.messages.filter((message) => message.pinned);
  if (!pinned.length) return null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button size="icon" variant="standard" aria-label={plural(pinned.length, "pinned message")} />}>
        <Icon name="pin" />
      </PopoverTrigger>
      <PopoverContent align="end" aria-label="Pinned messages" className="gap-1 p-2">
        {pinned.map((message) => (
          <button
            key={message.id}
            type="button"
            onClick={() => {
              setOpen(false);
              goTo(channel.id, message.id);
            }}
            className="state-layer focus-ring relative flex cursor-pointer flex-col rounded-shape-medium px-3 py-2 text-start"
          >
            <span className="flex items-baseline gap-2">
              <span className="text-label-large text-on-surface">{person(message.from).name}</span>
              <span className="text-body-small">{time(message.at)}</span>
            </span>
            <span className="line-clamp-2 text-body-medium">{gist(message)}</span>
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

/** A message in a few words, for lists. */
const gist = ({ text, media, files, poll, code }: TeamMessage) => text ?? poll?.question ?? (media?.length ? plural(media.length, "photo") : (files?.[0]?.name ?? code?.title ?? "Something from an app"));

/* --------------------------------------------------------------- panels -- */

function PanelHeader({ title, detail, onClose }: { title: string; detail?: string; onClose: () => void }) {
  return (
    <header className={header}>
      <div className="flex min-w-0 flex-1 flex-col @max-2xl/chat:ps-3">
        <h2 className="truncate text-title-medium-emphasized">{title}</h2>
        {detail && <p className="truncate text-body-small text-on-surface-variant">{detail}</p>}
      </div>
      <Button size="icon" variant="standard" aria-label={`Close ${title.toLowerCase()}`} onClick={onClose}>
        <Icon name="close" />
      </Button>
    </header>
  );
}

/** What both panels share. On a phone it covers the conversation, so it takes the focus. */
function PanelFrame({ ref, label, touch, onClose, children }: { ref?: React.RefObject<HTMLElement | null>; label: string; touch: boolean; onClose: () => void; children: React.ReactNode }) {
  const own = React.useRef<HTMLElement>(null);
  const area = ref ?? own;
  React.useEffect(() => {
    if (touch) area.current?.focus();
    // When it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <section
      ref={area}
      tabIndex={-1}
      aria-label={label}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented || !event.currentTarget.contains(event.target as Node)) return;
        event.stopPropagation();
        onClose();
      }}
      className="flex min-h-0 flex-1 flex-col outline-none"
    >
      {children}
    </section>
  );
}

function ThreadPanel({ id, touch, composer, onClose }: { id: string; touch: boolean; composer: ComposerState; onClose: () => void }) {
  const { channel, space } = useChat();
  const area = React.useRef<HTMLElement>(null);
  const [editing, setEditing] = React.useState<string | null>(null);
  const [also, setAlso] = React.useState(false);
  const checkbox = React.useId();
  // While the panel closes, its channel may already be gone.
  const [place] = React.useState(channel);
  const now = channel && findMessage(channel, id) ? channel : place;
  const parent = findMessage(now, id);
  if (!now || !parent) return null;
  const replies = parent.replies ?? [];
  return (
    <ThreadContext value={id}>
      <PanelFrame ref={area} label="Thread" touch={touch} onClose={onClose}>
        <PanelHeader title="Thread" detail={now.direct ? now.name : `#${now.name}`} onClose={onClose} />
        <Conversation labels={{ log: "Replies" }}>
          <div onKeyDown={walk} className="flex flex-col pb-2">
            <MessageRow message={parent} inThread copy editing={editing === parent.id} onEditing={setEditing} />
            {replies.length > 0 && (
              <div className="mt-3 flex items-center gap-3 px-5 text-label-medium text-on-surface-variant">
                {plural(replies.length, "reply", "replies")}
                <Divider className="flex-1" />
              </div>
            )}
            <Messages messages={replies} inThread editing={editing} onEditing={setEditing} />
          </div>
        </Conversation>
        <Composer
          state={composer}
          channel={now}
          thread={id}
          label="Reply"
          touch={touch}
          dropTarget={area}
          onSend={(message) => {
            if (also) composer.post(message, { space: space.id, channel: now.id });
            setAlso(false);
          }}
        />
        {!now.direct && (
          <div className="-mt-3 flex items-center px-4 pb-2 text-body-medium text-on-surface-variant">
            <Checkbox id={checkbox} checked={also} onCheckedChange={setAlso} />
            <label htmlFor={checkbox} className="min-w-0 cursor-pointer truncate py-2 pe-2">
              Also send to #{now.name}
            </label>
          </div>
        )}
      </PanelFrame>
    </ThreadContext>
  );
}

function MembersPanel({ touch, onClose }: { touch: boolean; onClose: () => void }) {
  const { space, me } = useChat();
  const all = membersOf(space, me);
  const groups = [
    { title: "Online", people: all.filter(({ presence, app }) => !app && presence && presence !== "offline") },
    { title: "Apps", people: all.filter(({ app }) => app) },
    { title: "Offline", people: all.filter(({ presence, app }) => !app && (!presence || presence === "offline")) },
  ].filter((group) => group.people.length);
  return (
    <PanelFrame label="Members" touch={touch} onClose={onClose}>
      <PanelHeader title="Members" onClose={onClose} />
      <ScrollArea fade className="flex-1">
        <div className="flex flex-col gap-4 px-2 py-4">
          {groups.map((group) => (
            <div key={group.title} className="flex flex-col">
              <h3 className="px-3 pb-1 text-title-small text-on-surface-variant">
                {group.title} <span className="font-normal tabular-nums">{group.people.length}</span>
              </h3>
              <ul className="flex flex-col">
                {group.people.map((member) => (
                  <li key={member.id}>
                    <Profile member={member} side="left">
                      <button type="button" className="state-layer focus-ring relative flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-shape-large px-3 py-1.5 text-start">
                        <span className={cn("flex transition-opacity", group.title === "Offline" && "opacity-60")}>
                          <Face member={member} size="sm" />
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className={cn("truncate text-label-large", nameColor(member), group.title === "Offline" && "text-on-surface-variant")}>
                            {member.name}
                            {member.id === me.id && <span className="font-normal text-on-surface-variant"> (you)</span>}
                          </span>
                          {(member.status || member.role) && <span className="truncate text-body-small text-on-surface-variant">{member.status ?? member.role}</span>}
                        </span>
                        <span className="sr-only">{presenceWords[member.presence ?? "offline"]}</span>
                      </button>
                    </Profile>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </ScrollArea>
    </PanelFrame>
  );
}

/* ----------------------------------------------------------- voice room -- */

interface RoomViewProps {
  room: TeamRoom;
  joined: boolean;
  microphone: boolean;
  sound: boolean;
  onJoin: () => void;
  onLeave: () => void;
  onMicrophone: (on: boolean) => void;
  onSound: (on: boolean) => void;
  onBack: () => void;
}

function RoomView({ room, joined, microphone, sound, onJoin, onLeave, onMicrophone, onSound, onBack }: RoomViewProps) {
  const { me, person } = useChat();
  const [sent, setSent] = React.useState<{ id: string; reaction: ReactionName }[]>([]);
  const people = joined ? [...new Set([...room.people, me.id])] : room.people;
  const tiles = useLeaving(people, (id) => id);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className={header}>
        <BackButton onClick={onBack} />
        <Icon name="room" className="size-5 text-on-surface-variant" />
        <h2 className="ms-1.5 truncate text-title-medium-emphasized">{room.name}</h2>
        {room.live && people.length > 0 && <span className="ms-2 rounded-shape-small bg-error px-2 py-0.5 text-label-medium text-on-error">Live</span>}
      </header>
      {people.length ? (
          <ul aria-label={`In ${room.name}`} className="grid min-h-0 flex-1 auto-rows-[minmax(11rem,20rem)] content-center grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-3 overflow-y-auto p-4">
            {tiles.map(({ key, item: id, leaving, ref }) => (
              <RoomTile
                key={key}
                ref={ref}
                member={person(id)}
                leaving={leaving}
                muted={id === me.id ? !microphone : room.muted?.includes(id)}
                sent={id === me.id ? sent : undefined}
                onSentDone={(done) => setSent((now) => now.filter((one) => one.id !== done))}
              />
            ))}
          </ul>
        ) : (
          <EmptyState title={`${room.name} is empty`} description="Go in, and the others can see that you’re there." className="flex-1 justify-center" />
      )}
      <div className="flex justify-center p-4 pt-1">
        {joined ? (
          <Toolbar aria-label="Call" color="vibrant" className="gap-1.5 shadow-elevation-1">
            <ToolbarButton render={<CallToggle name="mic" label="Mute microphone" off={!microphone} onChange={(off) => onMicrophone(!off)} />} />
            <ToolbarButton render={<CallToggle name="headphones" label="Turn off sound" off={!sound} onChange={(off) => onSound(!off)} />} />
            <ToolbarSeparator />
            {(["like", "love", "laugh"] as const).map((name) => (
              <ToolbarButton
                key={name}
                render={<Button size="icon" variant="standard" aria-label={`Send ${reactionKinds[name].label}`} />}
                onClick={() => setSent((now) => [...now, { id: newId("sent"), reaction: name }])}
              >
                <ReactionIcon reaction={name} />
              </ToolbarButton>
            ))}
            <ToolbarSeparator />
            <ToolbarButton render={<Button size="icon" width="wide" variant="filled" aria-label="Leave" />} onClick={onLeave} className="bg-error text-on-error">
              <Icon name="leave" />
            </ToolbarButton>
          </Toolbar>
        ) : (
          <Button size="md" icon={<Icon name="room" />} onClick={onJoin}>
            Join {room.name}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Louder is rounder, then wavier, then a burst. */
const voiceShape = (level: number): MaterialShapeName => (level < 0.12 ? "circle" : level < 0.5 ? "cookie-9" : level < 0.72 ? "cookie-12" : "soft-burst");

interface RoomTileProps {
  ref: (element: HTMLElement | null) => void;
  member: TeamMember;
  leaving: boolean;
  muted?: boolean;
  sent?: { id: string; reaction: ReactionName }[];
  onSentDone: (id: string) => void;
}

function RoomTile({ ref, member, leaving, muted, sent, onSentDone }: RoomTileProps) {
  const { voices } = useChat();
  const voice = useStored(voices, member.id, 0);
  const level = muted ? 0 : voice;
  const talking = level > 0.1;
  return (
    <li
      ref={ref}
      inert={leaving}
      data-leaving={leaving ? "" : undefined}
      className={cn(
        "relative flex items-center justify-center overflow-hidden rounded-shape-extra-large bg-surface-container-high ring-3 ring-inset transition-[scale,opacity,box-shadow] spring-spatial-default starting:scale-90 starting:opacity-0 data-leaving:scale-90 data-leaving:opacity-0",
        // Always as wide: Firefox draws a hairline for a ring of nothing.
        talking ? "ring-primary" : "ring-transparent",
      )}
    >
      <span className="relative grid size-28 place-items-center">
        <Shape
          name={voiceShape(level)}
          speed="fast"
          style={{ scale: String(1 + level * 0.3) }}
          className={cn("absolute inset-0 size-full transition-[scale,color] spring-spatial-fast motion-reduce:scale-100!", talking ? "text-primary" : "text-surface-container-highest")}
        />
        <Face member={member} size="xl" plain />
      </span>
      {sent?.map(({ id, reaction }) => <Rising key={id} reaction={reaction} onDone={() => onSentDone(id)} />)}
      <span className="absolute start-3 bottom-3 flex max-w-[calc(100%-1.5rem)] items-center gap-1.5 rounded-shape-full bg-surface/80 px-3 py-1 text-label-large">
        <span className="truncate">{member.name}</span>
        {muted && (
          <span role="img" aria-label="Muted" className="flex text-error">
            <Icon name="mic" off className="size-4" />
          </span>
        )}
      </span>
    </li>
  );
}

/** A reaction for everyone to see. It goes up and is gone. */
function Rising({ reaction, onDone }: { reaction: ReactionName; onDone: () => void }) {
  const root = React.useRef<HTMLSpanElement>(null);
  const { animate, reducedMotion } = useMotion();
  const [side] = React.useState(() => (Math.random() - 0.5) * 120);
  React.useEffect(() => {
    let gone = false;
    const moves = [animate(root.current, { transform: [`translate(${side * 0.3}px, 40px) scale(0.4)`, `translate(${side}px, -70px) scale(1.3)`] }, { speed: "slow" })];
    // Without motion it's simply there for a moment.
    const seen = reducedMotion ? new Promise((resolve) => window.setTimeout(resolve, 1200)) : moves[0]!.finished;
    void seen.then(async () => {
      if (gone) return;
      const fade = animate(root.current, { opacity: [1, 0] }, { type: "effects", speed: "slow" });
      moves.push(fade);
      await fade.finished;
      if (!gone) onDone();
    });
    return () => {
      gone = true;
      moves.forEach((move) => move.cancel());
    };
    // It rises once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <span ref={root} aria-hidden="true" className="pointer-events-none absolute">
      <ReactionIcon reaction={reaction} energy={1} className="size-10" />
    </span>
  );
}

/* ------------------------------------------------------------- activity -- */

type ActivityKind = "mentions" | "threads" | "reactions" | "saved";

interface ActivityItem {
  key: string;
  kind: ActivityKind;
  channel: TeamChannel;
  message: TeamMessage;
  thread?: string;
  /** Who did it, in the order they did. */
  who: string[];
}

/** Everything in a space that has to do with you, the latest first. */
function activityOf(space: TeamSpace, me: TeamMember): ActivityItem[] {
  const items: ActivityItem[] = [];
  const look = (channel: TeamChannel, message: TeamMessage, thread?: string) => {
    const add = (kind: ActivityKind, who: string[], shown = message, inThread = thread) => items.push({ key: `${kind}-${shown.id}`, kind, channel, message: shown, thread: inThread, who });
    if (message.from !== me.id && (message.text?.includes(`@${me.name}`) || message.text?.includes("@everyone"))) add("mentions", [message.from]);
    if (message.saved) add("saved", [message.from]);
    if (message.from === me.id) {
      const who = [...new Set(Object.values(message.reactions ?? {}).flatMap((ids) => ids ?? []))].filter((id) => id !== me.id);
      if (who.length) add("reactions", who);
    }
    const replies = message.replies ?? [];
    const last = replies.filter(({ from }) => from !== me.id).at(-1);
    if (last && (message.from === me.id || replies.some(({ from }) => from === me.id))) add("threads", [last.from], last, message.id);
    for (const reply of replies) look(channel, reply, message.id);
  };
  for (const channel of space.channels) for (const message of channel.messages) look(channel, message);
  return items.sort((a, b) => new Date(b.message.at).getTime() - new Date(a.message.at).getTime());
}

const activityWords: Record<ActivityKind, string> = { mentions: "mentioned you", threads: "replied in a thread", reactions: "reacted to your message", saved: "saved" };

function ActivityView({ onBack }: { onBack: () => void }) {
  const { space, me, person, time, day, goTo } = useChat();
  const [filter, setFilter] = React.useState<"all" | ActivityKind>("all");
  const items = activityOf(space, me).filter(({ kind }) => (filter === "all" ? kind !== "saved" : kind === filter));
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className={header}>
        <BackButton onClick={onBack} />
        <h2 className="truncate text-title-medium-emphasized">Activity</h2>
      </header>
      <div className="mx-auto w-full max-w-3xl shrink-0 overflow-x-auto px-5 pt-4 [scrollbar-width:none]">
        <ConnectedButtonGroup aria-label="Show" size="xs" value={[filter]} onValueChange={([next]) => next && setFilter(next as typeof filter)}>
          <ConnectedButton value="all">All</ConnectedButton>
          <ConnectedButton value="mentions">Mentions</ConnectedButton>
          <ConnectedButton value="threads">Threads</ConnectedButton>
          <ConnectedButton value="reactions">Reactions</ConnectedButton>
          <ConnectedButton value="saved">Saved</ConnectedButton>
        </ConnectedButtonGroup>
      </div>
      <ScrollArea fade className="flex-1">
        {items.length ? (
          <ul className="mx-auto flex w-full max-w-3xl flex-col gap-1 p-3">
            {items.map(({ key, kind, channel, message, thread, who }) => (
              <li key={key} className="animate-fade-in">
                <button
                  type="button"
                  onClick={() => goTo(channel.id, message.id, thread)}
                  className="state-layer focus-ring relative flex w-full cursor-pointer items-start gap-3 rounded-shape-large p-3 text-start"
                >
                  <Face member={person(who[0]!)} plain />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-body-medium text-on-surface-variant">
                      <span className="text-label-large text-on-surface">{kind === "saved" ? person(who[0]!).name : names(who, space.members, me.id)}</span>
                      {kind !== "saved" && ` ${activityWords[kind]}`} in {channel.direct ? "a direct message" : `#${channel.name}`}
                    </span>
                    <span className="line-clamp-2 text-body-large">{gist(message)}</span>
                  </span>
                  <span className="shrink-0 text-end text-body-small text-on-surface-variant tabular-nums">
                    {day(message.at) === "Today" ? time(message.at) : day(message.at)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            scene="done"
            title={filter === "saved" ? "Nothing saved yet" : "You’re all caught up"}
            description={filter === "saved" ? "Save a message, and it waits here for you." : "Mentions, replies and reactions show up here."}
            className="min-h-full justify-center"
          />
        )}
      </ScrollArea>
    </div>
  );
}

/* -------------------------------------------------------------- dialogs -- */

interface QuickSwitcherProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shortcut: string | null;
  onRoom: (id: string) => void;
  onActivity: () => void;
  onCreate: () => void;
  onPresence: (presence: TeamPresence) => void;
}

/** Every channel, person and room, and once you've typed a little, every message. */
function QuickSwitcher({ open, onOpenChange, shortcut, onRoom, onActivity, onCreate, onPresence }: QuickSwitcherProps) {
  const { space, me, person, goTo, openChannel, openDirect, time } = useChat();
  const [query, setQuery] = React.useState("");
  const words = query.trim().toLowerCase();
  const found: Command[] =
    words.length < 3
      ? []
      : space.channels.flatMap((channel) =>
          channel.messages.flatMap((message) =>
            [message, ...(message.replies ?? [])]
              .filter(({ text }) => text?.toLowerCase().includes(words))
              .map((hit) => ({
                value: `message-${hit.id}`,
                label: hit.text!,
                supportingText: `${person(hit.from).name} in ${channel.direct ? "a direct message" : `#${channel.name}`}`,
                trailing: time(hit.at),
                icon: <Icon name="thread" />,
                onSelect: () => goTo(channel.id, hit.id, hit === message ? undefined : message.id),
              })),
          ),
        );
  const groups: { label: string; items: Command[] }[] = [
    {
      label: "Channels",
      items: space.channels.filter(({ direct }) => !direct).map((channel) => ({ value: channel.id, label: channel.name, supportingText: channel.topic, icon: <Icon name={channelIcon(channel)} />, onSelect: () => openChannel(channel.id) })),
    },
    {
      label: "People",
      items: space.members
        .filter(({ id, app }) => id !== me.id && !app)
        .map((member) => ({ value: `person-${member.id}`, label: member.name, supportingText: member.role, icon: <Face member={member} size="xs" plain />, onSelect: () => openDirect(member.id) })),
    },
    { label: "Voice rooms", items: (space.rooms ?? []).map((room) => ({ value: `room-${room.id}`, label: room.name, icon: <Icon name="room" />, onSelect: () => onRoom(room.id) })) },
    { label: "Messages", items: found.slice(0, 6) },
    {
      label: "Actions",
      items: [
        { value: "activity", label: "See your activity", icon: <Icon name="activity" />, onSelect: onActivity },
        { value: "new", label: "New channel", icon: <Icon name="plus" />, onSelect: onCreate },
        {
          value: "presence",
          label: "Set your status",
          icon: <Icon name="people" />,
          items: (Object.keys(presenceWords) as TeamPresence[]).map((presence) => ({ value: `presence-${presence}`, label: presenceWords[presence], icon: <PresenceMark presence={presence} className="bg-transparent ring-0" />, onSelect: () => onPresence(presence) })),
        },
      ],
    },
  ].filter(({ items }) => items.length);
  return (
    <CommandPalette
      items={groups}
      open={open}
      onOpenChange={onOpenChange}
      onValueChange={setQuery}
      shortcut={shortcut}
      label={`Jump to something in ${space.name}`}
      placeholder="Channel, person or message"
      emptyText="Nothing by that name"
      labels={{ run: "Open" }}
    />
  );
}

function NewChannelDialog({ open, onOpenChange, onCreate }: { open: boolean; onOpenChange: (open: boolean) => void; onCreate: (name: string, topic: string | undefined, isPrivate: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <NewChannelForm
          onCreate={(...channel) => {
            onOpenChange(false);
            onCreate(...channel);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function NewChannelForm({ onCreate }: { onCreate: (name: string, topic: string | undefined, isPrivate: boolean) => void }) {
  const { space } = useChat();
  const [name, setName] = React.useState("");
  const [topic, setTopic] = React.useState("");
  const [isPrivate, setPrivate] = React.useState(false);
  const toggle = React.useId();
  // The last hyphen may still be on its way to the next word.
  const written = name.replace(/-+$/, "");
  const taken = space.channels.some((channel) => !channel.direct && channel.name === written);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (written && !taken) onCreate(written, topic.trim() || undefined, isPrivate);
      }}
    >
      <DialogTitle>New channel</DialogTitle>
      <DialogDescription>One subject per channel keeps it easy to follow.</DialogDescription>
      <TextField
        autoFocus
        label="Name"
        value={name}
        // As channels are written: small letters, with hyphens for spaces.
        onValueChange={(value) => setName(value.toLowerCase().replace(/[\s_]+/g, "-").replace(/[^\p{L}\p{N}-]/gu, "").replace(/^-+/, ""))}
        prefix={isPrivate ? undefined : "#"}
        invalid={taken}
        errorText="There’s already a channel with this name."
        autoComplete="off"
        maxLength={48}
      />
      <TextField label="Topic" value={topic} onValueChange={setTopic} supportingText="Optional. Shown at the top of the channel." autoComplete="off" maxLength={120} />
      <div className="flex items-center gap-4">
        <label htmlFor={toggle} className="flex flex-1 cursor-pointer flex-col">
          <span className="text-body-large">Private</span>
          <span className="text-body-medium text-on-surface-variant">Only people who are added can find it.</span>
        </label>
        <Switch id={toggle} checked={isPrivate} onCheckedChange={setPrivate} />
      </div>
      <DialogActions>
        <DialogClose render={<Button variant="text" />}>Cancel</DialogClose>
        <Button type="submit" disabled={!written || taken}>Create</Button>
      </DialogActions>
    </form>
  );
}
