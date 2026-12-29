"use client";

import * as React from "react";
import { ArrowBendUpLeftIcon, FileIcon, MapPinIcon, MicrophoneIcon, PauseIcon, PlayIcon, SmileyIcon } from "@phosphor-icons/react/ssr";
import { inRuns } from "@/components/demos-message-bubble";
import { Avatar, AvatarGroup, type AvatarProps } from "@/registry/components/avatar";
import { Button } from "@/registry/components/button";
import { Conversation, ConversationScrollButton } from "@/registry/components/conversation";
import type { Mention, MentionSource } from "@/registry/components/mentions";
import { MenuItem } from "@/registry/components/menu";
import { Bubble, BubbleAction, BubbleActions, BubbleContent, BubbleGallery, BubbleGroup, BubbleReply, BubbleStatus, type BubbleStatusProps, BubbleThread } from "@/registry/components/message-bubble";
import { MessageInput, type OutgoingMessage, type VoiceMessage, useMessageInput } from "@/registry/components/message-input";
import { Popover, PopoverContent, PopoverTrigger } from "@/registry/components/popover";
import { formatSize, isPicture, useObjectUrl } from "@/registry/lib/files";

export function MessageInputDemo() {
  return (
    <div className="@container flex w-full max-w-3xl flex-col gap-10">
      <GardenChat />
      <div className="grid items-start gap-x-8 gap-y-10 @2xl:grid-cols-2">
        <Comments />
        <Support />
      </div>
    </div>
  );
}

const people = {
  nora: { name: "Nora Quinn", color: "tertiary" },
  idris: { name: "Idris Bell", color: "primary" },
  me: { name: "You", color: "secondary" },
} satisfies Record<string, { name: string; color: AvatarProps["color"] }>;

const face = (id: "nora" | "idris") => <Avatar size="sm" alt="" fallback={people[id].name[0]} color={people[id].color} />;
const mentions: MentionSource[] = [
  {
    trigger: "@",
    label: "People",
    items: [
      { value: "nora", label: "Nora Quinn", supportingText: "Has the key to the shed", icon: face("nora") },
      { value: "idris", label: "Idris Bell", supportingText: "Waters on Mondays", icon: face("idris") },
      { value: "all", label: "everyone", supportingText: "All 3 people here" },
    ],
  },
];

/* -------------------------------------------------------------- the chat -- */

interface Chat extends Partial<OutgoingMessage> {
  id: number;
  from: keyof typeof people;
  replyTo?: number;
  place?: string;
  typing?: boolean;
  status?: BubbleStatusProps["status"];
}

const history: Chat[] = [
  { id: 1, from: "nora", text: "The tomatoes are ready. All of them, at once." },
  { id: 2, from: "idris", text: "I can take a box on Thursday. Is the gate still sticking?" },
];
const answers: { from: "nora" | "idris"; text: string }[] = [
  { from: "nora", text: "The one with the nose. No contest." },
  { from: "idris", text: "On my way with the wheelbarrow." },
  { from: "nora", text: "Sauce at mine on Sunday, then?" },
];

function GardenChat() {
  const chat = React.useRef<HTMLElement>(null);
  const [chats, setChats] = React.useState(history);
  const [answering, setAnswering] = React.useState<Chat | null>(null);
  const turn = React.useRef(0);
  const timers = React.useRef(new Set<number>());
  React.useEffect(() => {
    const { current } = timers;
    return () => current.forEach(clearTimeout);
  }, []);
  const later = (ms: number, run: () => void) => {
    const timer = window.setTimeout(run, ms);
    timers.current.add(timer);
    return timer;
  };
  const answer = React.useRef(0);
  const change = (id: number, next: Partial<Chat>) => setChats((now) => now.map((item) => (item.id === id ? { ...item, ...next } : item)));

  const send = (message: Partial<Chat>) => {
    const id = Date.now();
    setChats((now) => [...now, { ...message, id, from: "me", replyTo: answering?.id, status: "sending" }]);
    setAnswering(null);
    later(900, () => change(id, { status: "sent" }));
    later(1900, () => change(id, { status: "seen" }));
    // One answer, once you've stopped sending.
    clearTimeout(answer.current);
    answer.current = later(3000, () => {
      const { from, text } = answers[turn.current++ % answers.length]!;
      setChats((now) => [...now, { id: id + 1, from, typing: true }]);
      later(2100, () => change(id + 1, { typing: false, text }));
    });
  };
  const lastOfMine = chats.filter(({ from }) => from === "me").at(-1)?.id;

  return (
    <section ref={chat} aria-label="Riverside allotment" className="flex h-[36rem] min-w-0 flex-col overflow-hidden rounded-shape-extra-large border border-outline-variant bg-surface">
      <header className="flex items-center gap-3 border-b border-outline-variant px-4 py-3">
        <AvatarGroup size="sm" aria-hidden="true">
          <Avatar size="sm" alt={people.nora.name} color={people.nora.color} />
          <Avatar size="sm" alt={people.idris.name} color={people.idris.color} />
        </AvatarGroup>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-title-medium">Riverside allotment</span>
          <span className="truncate text-body-small text-on-surface-variant">Nora, Idris and you</span>
        </span>
      </header>

      <Conversation labels={{ log: "Riverside allotment" }}>
        <BubbleThread className="mt-auto p-4">
          {inRuns(chats).map((run) => {
            const { id, from } = run[0]!;
            const mine = from === "me";
            const status = run.find((item) => item.id === lastOfMine)?.status;
            return (
              <BubbleGroup
                key={id}
                align={mine ? "end" : "start"}
                name={people[from].name}
                avatar={mine ? undefined : <Avatar size="sm" alt={people[from].name} color={people[from].color} />}
                footer={status && <BubbleStatus status={status} />}
              >
                {run.map((item) => (
                  <Message key={item.id} item={item} answered={chats.find(({ id }) => id === item.replyTo)} onReply={() => setAnswering(item)} />
                ))}
              </BubbleGroup>
            );
          })}
        </BubbleThread>
        <ConversationScrollButton />
      </Conversation>

      <MessageInput
        className="p-3"
        onSend={send}
        defaultValue="Which one wins, @Nora Quinn?"
        maxSize={25e6}
        maxFiles={10}
        dropTarget={chat}
        mentions={mentions}
        reply={answering && { name: people[answering.from].name, text: preview(answering), media: thumbnail(answering) }}
        onReplyDismiss={() => setAnswering(null)}
        voice
        menu={
          <MenuItem icon={<MapPinIcon />} onClick={() => send({ place: "Plot 14, by the river" })}>
            Location
          </MenuItem>
        }
        tools={
          <>
            <EmojiButton />
            <Samples />
          </>
        }
      />
    </section>
  );
}

function Message({ item, answered, onReply }: { item: Chat; answered?: Chat; onReply: () => void }) {
  const { id, from, text, files, mentions, voice, place, typing } = item;
  return (
    <Bubble id={`garden-${id}`}>
      <Files files={files ?? []} />
      {(text || typing || voice || place || answered) && (
        <BubbleContent typing={from === "me" ? undefined : !!typing} typingLabel={`${people[from].name} is typing`}>
          {answered && (
            <BubbleReply name={people[answered.from].name} media={thumbnail(answered)} to={`garden-${answered.id}`}>
              {preview(answered)}
            </BubbleReply>
          )}
          {voice && <VoiceNote voice={voice} />}
          {place && (
            <span className="flex items-center gap-2">
              <MapPinIcon weight="fill" className="size-5" /> {place}
            </span>
          )}
          {mentions?.length ? <Text text={text!} mentions={mentions} /> : text}
        </BubbleContent>
      )}
      {!typing && (
        <BubbleActions>
          <BubbleAction label="Reply" onClick={onReply}>
            <ArrowBendUpLeftIcon weight="bold" />
          </BubbleAction>
        </BubbleActions>
      )}
    </Bubble>
  );
}

const isVideo = (file: File) => file.type.startsWith("video/");

/** A message in a few words. */
function preview({ text, files = [], voice, place }: Chat) {
  if (text || place || voice) return text || place || "Voice message";
  if (files.length > 1) return `${files.length} ${files.every(isPicture) ? "photos" : files.every(isVideo) ? "videos" : "files"}`;
  return isPicture(files[0]!) ? "Photo" : isVideo(files[0]!) ? "Video" : files[0]!.name;
}

/** And what it shows, if there's more to it than text. */
function thumbnail({ text, files = [], voice, place }: Chat) {
  if (voice) return <MicrophoneIcon weight="fill" />;
  if (place) return <MapPinIcon weight="fill" />;
  const shown = files.find((file) => isPicture(file) || isVideo(file)) ?? files[0];
  return shown && <Thumbnail file={shown} captioned={Boolean(text)} />;
}

function Thumbnail({ file, captioned }: { file: File; captioned: boolean }) {
  const url = useObjectUrl(file);
  // Without a caption the words beside it already say "Photo".
  if (isPicture(file)) return <img src={url} alt={captioned ? "Photo" : ""} />;
  if (!isVideo(file)) return <FileIcon weight="fill" />;
  return (
    <>
      <video src={url && `${url}#t=0.1`} muted playsInline preload="metadata" aria-label={captioned ? "Video" : undefined} />
      <PlayIcon weight="fill" className="rounded-shape-full bg-surface/85 p-1 text-on-surface" />
    </>
  );
}

/** The text with its mentions standing out. */
function Text({ text, mentions }: { text: string; mentions: Mention[] }) {
  const parts: React.ReactNode[] = [];
  let end = 0;
  for (const mention of mentions) {
    parts.push(text.slice(end, mention.start), <strong key={mention.start}>{text.slice(mention.start, mention.end)}</strong>);
    end = mention.end;
  }
  return <>{[...parts, text.slice(end)]}</>;
}

/** Photos and videos together, and the other files under them. */
function Files({ files }: { files: File[] }) {
  const [seen] = React.useState(() => files.filter((file) => isPicture(file) || isVideo(file)));
  const urls = useObjectUrls(seen);
  return (
    <>
      {seen.length > 0 && <BubbleGallery items={urls.map((src, i) => ({ src, alt: seen[i]!.name, type: isVideo(seen[i]!) ? "video" : "image" }))} />}
      {files.map((file, i) => !seen.includes(file) && <SentFile key={i} file={file} />)}
    </>
  );
}

function useObjectUrls(files: File[]) {
  const [urls, setUrls] = React.useState<string[]>([]);
  React.useLayoutEffect(() => {
    const made = files.map((file) => URL.createObjectURL(file));
    setUrls(made);
    return () => made.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);
  return urls;
}

function SentFile({ file }: { file: File }) {
  const url = useObjectUrl(file);
  return (
    <BubbleContent render={<a href={url} download={file.name} />}>
      <span className="block text-title-small wrap-anywhere">{file.name}</span>
      <span className="block text-body-small opacity-80">{formatSize(file.size)}</span>
    </BubbleContent>
  );
}

function VoiceNote({ voice }: { voice: VoiceMessage }) {
  const audio = React.useRef<HTMLAudioElement>(null);
  const [url] = React.useState(() => URL.createObjectURL(voice.file));
  const [playing, setPlaying] = React.useState(false);
  const [at, setAt] = React.useState(0);
  // As many bars as fit, each the loudest moment of its part.
  const bars = React.useMemo(() => Array.from({ length: 28 }, (_, i) => Math.max(0.08, ...voice.levels.slice(Math.floor((i / 28) * voice.levels.length), Math.ceil(((i + 1) / 28) * voice.levels.length)))), [voice]);
  const left = Math.ceil(voice.duration - at);
  return (
    <span className="flex items-center gap-3">
      <audio ref={audio} src={url} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setAt(0)} onTimeUpdate={({ currentTarget }) => setAt(currentTarget.currentTime)} />
      <Button size="icon" variant="tonal" className="-ms-1" aria-label={playing ? "Pause" : "Play the voice message"} onClick={() => (playing ? audio.current?.pause() : audio.current?.play())}>
        {playing ? <PauseIcon weight="fill" /> : <PlayIcon weight="fill" />}
      </Button>
      <span aria-hidden="true" className="flex h-7 items-center gap-0.5">
        {bars.map((bar, i) => (
          <span key={i} style={{ height: `${bar * 100}%` }} className={`w-0.75 rounded-shape-full bg-current transition-opacity spring-effects-fast ${playing && i / 28 > at / voice.duration ? "opacity-40" : ""}`} />
        ))}
      </span>
      <span className="text-label-medium tabular-nums">
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
      </span>
    </span>
  );
}

const emoji = ["😄", "😍", "😂", "🥲", "😮", "🤔", "👍", "👏", "🙏", "🎉", "❤️", "🔥", "🍅", "🌱", "☀️", "🌧️", "🧺", "🍝"];

function EmojiButton() {
  const { insert, disabled } = useMessageInput();
  const [open, setOpen] = React.useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button size="icon" variant="standard" aria-label="Emoji" disabled={disabled} />}>
        <SmileyIcon />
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

/** Starts the draft with a few photos and a file, so there is something to see. */
function Samples() {
  const { addFiles } = useMessageInput();
  const add = React.useRef(addFiles);
  React.useEffect(() => {
    add.current = addFiles;
  });
  React.useEffect(() => {
    let gone = false;
    void Promise.all(tomatoes.map((_, i) => paintTomato(i))).then(([first, ...rest]) => {
      if (!gone) add.current([first!, new File([new Uint8Array(184_000)], "planting-plan-2027.pdf", { type: "application/pdf" }), ...rest]);
    });
    return () => {
      gone = true;
    };
  }, []);
  return null;
}

/** Light, skin and shade, how much wider than tall, and the ground behind it. */
const tomatoes = [
  ["#ff8a62", "#e5432d", "#a31c17", 1, "#8fae7c"],
  ["#ffe08a", "#f2b233", "#b5741a", 0.86, "#b98f6a"],
  ["#c98aa6", "#7d2f4f", "#3f1530", 1.12, "#a9b7a0"],
  ["#ffc08a", "#f0782a", "#a8480f", 0.94, "#7f9fb0"],
  ["#d3e89a", "#8fb544", "#4d7322", 1.06, "#c9b48c"],
  ["#ff9d9d", "#d93a4a", "#8a1528", 0.8, "#9aa67a"],
] as const;

function paintTomato(which: number): Promise<File> {
  const [light, skin, shade, wide, ground] = tomatoes[which]!;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 960;
  const pen = canvas.getContext("2d")!;
  pen.scale(2, 2);
  const glow = (x: number, y: number, r: number, stops: [number, string][]) => {
    const fill = pen.createRadialGradient(x, y, 0, x, y, r);
    for (const [at, color] of stops) fill.addColorStop(at, color);
    return fill;
  };
  const dot = (x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient) => {
    pen.fillStyle = fill;
    pen.beginPath();
    pen.ellipse(x, y, rx, ry, 0, 0, 7);
    pen.fill();
  };
  pen.fillStyle = ground;
  pen.fillRect(0, 0, 480, 480);
  for (let i = 0; i < 26; i++) dot((i * 97) % 480, (i * 61) % 480, 50 + ((i * 13) % 40), 50 + ((i * 13) % 40), i % 3 ? "#ffffff1c" : "#2f452a2a");
  dot(240, 420, 190 * wide, 26, "#1f2f2055");
  dot(236, 272, 168 * wide, 148, glow(180, 200, 290, [[0, light], [0.45, skin], [1, shade]]));
  // The first one has a nose.
  if (!which) dot(372, 296, 42, 34, glow(362, 280, 60, [[0, light], [1, skin]]));
  dot(170, 204, 34, 20, "#ffffff66");
  pen.fillStyle = "#3f6b3a";
  for (let i = 0; i < 6; i++) {
    pen.save();
    pen.translate(238, 138);
    pen.rotate((i / 6) * Math.PI * 2 + 0.3);
    pen.beginPath();
    pen.moveTo(0, -12);
    pen.quadraticCurveTo(46, -20, 88, 6);
    pen.quadraticCurveTo(44, 20, 0, 12);
    pen.fill();
    pen.restore();
  }
  pen.strokeStyle = "#3f6b3a";
  pen.lineWidth = 16;
  pen.lineCap = "round";
  pen.beginPath();
  pen.moveTo(238, 138);
  pen.quadraticCurveTo(244, 96, 276, 72);
  pen.stroke();
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(new File([blob!], `tomato-${which + 1}.png`, { type: "image/png" }))));
}

/* ------------------------------------------------------ the smaller ones -- */

/** Text and mentions only, under a document. */
function Comments() {
  const [comments, setComments] = React.useState([{ from: "Priya Nair", text: "Can we say what happens to the deposit here?" }]);
  return (
    <section className="flex flex-col gap-4">
      <h3 className="text-title-medium">Rental agreement, page 2</h3>
      <ul className="flex flex-col gap-4">
        {comments.map(({ from, text }, i) => (
          <li key={i} className="flex animate-fade-in gap-3">
            <Avatar size="sm" alt="" fallback={from[0]} color={from === "You" ? "secondary" : "tertiary"} />
            <span className="flex min-w-0 flex-col">
              <span className="text-label-large">{from}</span>
              <span className="text-body-medium whitespace-pre-wrap wrap-anywhere text-on-surface-variant">{text}</span>
            </span>
          </li>
        ))}
      </ul>
      <MessageInput
        label="Comment"
        placeholder="Add a comment"
        accept={false}
        mentions={[
          { trigger: "@", label: "People", items: [{ value: "priya", label: "Priya Nair" }, { value: "tom", label: "Tom Okafor" }] },
          { trigger: "#", label: "Sections", items: [{ value: "deposit", label: "Deposit" }, { value: "repairs", label: "Repairs" }, { value: "notice", label: "Notice" }] },
        ]}
        onSend={({ text }) => setComments((now) => [...now, { from: "You", text }])}
      />
    </section>
  );
}

/** Pictures only, so the plus goes straight to the gallery. */
function Support() {
  const [sent, setSent] = React.useState<OutgoingMessage | null>(null);
  return (
    <section className="flex flex-col gap-4">
      <h3 className="text-title-medium">Report a broken light</h3>
      <p className="text-body-medium text-on-surface-variant" role="status">
        {sent ? `Thank you. We’ll look at your report${sent.files.length ? ` and ${sent.files.length === 1 ? "photo" : "photos"}` : ""} today.` : "Tell us where it is. Up to 3 photos help us find it."}
      </p>
      <MessageInput label="Your report" placeholder="Where is it?" accept="image/*" maxFiles={3} maxSize={10e6} onSend={setSent} />
    </section>
  );
}
