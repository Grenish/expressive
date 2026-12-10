"use client";

import * as React from "react";
import { Button, ToggleButton } from "@/registry/components/button";
import { Switch } from "@/registry/components/switch";
import { TextField } from "@/registry/components/text-field";
import { ScrollArea } from "@/registry/components/scroll-area";
import { Popover, PopoverClose, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@/registry/components/popover";
import {
  type ChatStatus,
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
  ConversationStarter,
  ConversationStarters,
} from "@/registry/components/conversation";
import { Message, MessageAction, MessageActions, MessageAvatar, MessageContent, MessageCopyAction } from "@/registry/components/message";
import {
  PromptInput,
  PromptInputAttachButton,
  PromptInputAttachments,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputToolbar,
  PromptInputTools,
  PromptSuggestion,
  PromptSuggestions,
} from "@/registry/components/prompt-input";
import { type ModelOption, ModelSelector } from "@/registry/components/model-selector";
import { VoiceInput, type VoiceInputState, useMicrophoneLevel } from "@/registry/components/voice-input";
import { Shape } from "@/registry/components/shape";
import { Icon } from "@/components/icons";

/* ------------------------------------------------------------ shared bits */

export const demoModels: ModelOption[] = [
  { id: "quick", name: "Quick", description: "Fast answers for everyday questions", group: "Everyday", icon: <Shape name="clover-4" className="size-4 text-secondary" />, capabilities: ["tools", "web"] },
  { id: "balanced", name: "Balanced", description: "The default: quick, and good at most things", group: "Everyday", icon: <Shape name="flower" className="size-4 text-primary" />, capabilities: ["tools", "web", "vision"] },
  { id: "deep", name: "Deep thinker", description: "Reasons step by step before answering", group: "Advanced", icon: <Shape name="soft-burst" className="size-4 text-tertiary" />, capabilities: ["reasoning", "tools", "vision"] },
  { id: "studio", name: "Studio", description: "Long documents, files and audio", group: "Advanced", icon: <Shape name="cookie-9" className="size-4 text-primary" />, capabilities: ["files", "audio", "vision"] },
];

const replies = [
  "Springs make motion feel physical. Instead of a fixed duration and curve, a spring has **stiffness** and **damping**, so an interrupted animation keeps its momentum and settles naturally.",
  "Here's a quick plan:\n\n1. Pick a seed color.\n2. Generate the scheme with `createTheme()`.\n3. Let every component read the tokens.\n\nThat's the whole theming story.",
  "Material 3 Expressive adds 35 shapes that morph into each other. They work well for avatars, loading indicators and moments of delight, like this reply's avatar.",
];

interface DemoMessage {
  id: number;
  from: "user" | "assistant";
  text: string;
}

/** A pretend chat: replies stream in word by word from a few canned answers. */
export function useDemoChat(initial: DemoMessage[] = []) {
  const [messages, setMessages] = React.useState<DemoMessage[]>(initial);
  const [status, setStatus] = React.useState<ChatStatus>("ready");
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const turn = React.useRef(0);

  const stop = React.useCallback(() => {
    clearTimeout(timer.current);
    setStatus("ready");
  }, []);

  const send = React.useCallback((text: string) => {
    clearTimeout(timer.current);
    const reply = replies[turn.current++ % replies.length]!;
    const words = reply.split(/(\s+)/);
    const id = Date.now();
    setMessages((current) => [...current, { id, from: "user", text }, { id: id + 1, from: "assistant", text: "" }]);
    setStatus("submitted");
    let index = 0;
    const tick = () => {
      index += 2;
      setStatus("streaming");
      setMessages((current) => current.map((m) => (m.id === id + 1 ? { ...m, text: words.slice(0, index).join("") } : m)));
      if (index < words.length) timer.current = setTimeout(tick, 45);
      else setStatus("ready");
    };
    timer.current = setTimeout(tick, 700);
  }, []);

  React.useEffect(() => () => clearTimeout(timer.current), []);
  return { messages, status, send, stop };
}

/** A tiny markdown stand-in for the demos: paragraphs, numbered lists, **bold** and `code`. Use a real renderer in apps. */
function Markdown({ children }: { children: string }) {
  const inline = (text: string) =>
    text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
      if (part.startsWith("`") && part.endsWith("`")) return <code key={i}>{part.slice(1, -1)}</code>;
      return part;
    });
  return (
    <>
      {children
        .split(/\n\n+/)
        .filter(Boolean)
        .map((block, i) =>
          /^\d+\.\s/.test(block) ? (
            <ol key={i}>
              {block.split("\n").map((line, j) => (
                <li key={j}>{inline(line.replace(/^\d+\.\s*/, ""))}</li>
              ))}
            </ol>
          ) : (
            <p key={i}>{inline(block)}</p>
          ),
        )}
    </>
  );
}

function AssistantMark() {
  return <Icon name="sparkle" />;
}

function ChatMessages({ messages, status }: { messages: DemoMessage[]; status: ChatStatus }) {
  return (
    <>
      {messages.map((message, i) => {
        const last = i === messages.length - 1;
        const streaming = last && message.from === "assistant" && status !== "ready";
        return (
          <Message key={message.id} from={message.from} streaming={streaming}>
            {message.from === "assistant" && <MessageAvatar fallback={<AssistantMark />} />}
            <MessageContent>{message.text ? <Markdown>{message.text}</Markdown> : null}</MessageContent>
            {message.from === "assistant" && !streaming && message.text && (
              <MessageActions>
                <MessageCopyAction text={message.text} />
              </MessageActions>
            )}
          </Message>
        );
      })}
    </>
  );
}

/* ------------------------------------------------------------------ demos */

export function ScrollAreaDemo() {
  return (
    <div className="flex w-full flex-col gap-6">
      <ScrollArea fade className="h-64 w-full max-w-sm rounded-shape-large bg-surface-container-low">
        <ol className="flex flex-col p-2">
          {Array.from({ length: 30 }, (_, i) => (
            <li key={i} className="flex h-12 items-center gap-4 rounded-shape-medium px-3 text-body-large text-on-surface">
              <span className="w-6 text-end text-label-large text-on-surface-variant">{i + 1}</span>
              Track {i + 1}
            </li>
          ))}
        </ol>
      </ScrollArea>
      <ScrollArea orientation="horizontal" fade className="w-full max-w-md">
        <div className="flex w-max gap-3 p-1">
          {(["flower", "cookie-9", "clover-4", "soft-burst", "sunny", "pentagon", "gem", "heart", "pill", "arch"] as const).map((shape) => (
            <div key={shape} className="flex size-24 shrink-0 items-center justify-center rounded-shape-large bg-surface-container-high">
              <Shape name={shape} className="size-14 text-primary" />
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}

export function PopoverDemo() {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Popover>
        <PopoverTrigger render={<Button variant="tonal" icon={<Icon name="share" />} />}>Share</PopoverTrigger>
        <PopoverContent>
          <PopoverTitle>Share this page</PopoverTitle>
          <PopoverDescription>Anyone with the link can view it.</PopoverDescription>
          <TextField label="Link" variant="outlined" defaultValue="https://expressive.dev/s/a8f2" readOnly labelBackground="var(--ex-color-surface-container)" className="mt-2" />
          <div className="mt-1 flex justify-end gap-2">
            <PopoverClose render={<Button variant="text" />}>Done</PopoverClose>
          </div>
        </PopoverContent>
      </Popover>
      <Popover>
        <PopoverTrigger render={<Button size="icon" variant="standard" aria-label="About springs" />}>
          <Icon name="info" />
        </PopoverTrigger>
        <PopoverContent side="top" className="w-64">
          <PopoverTitle>Springs</PopoverTitle>
          <PopoverDescription>Expressive animates with springs, so interrupted motion keeps its momentum.</PopoverDescription>
        </PopoverContent>
      </Popover>
    </div>
  );
}

export function ConversationDemo() {
  const { messages, status, send, stop } = useDemoChat([
    { id: 1, from: "user", text: "What makes Material 3 Expressive different?" },
    { id: 2, from: "assistant", text: replies[2]! },
  ]);
  return (
    <div className="flex h-[30rem] w-full flex-col overflow-hidden rounded-shape-extra-large border border-outline-variant bg-surface">
      <Conversation status={status}>
        <ConversationContent className="pb-6">
          <ChatMessages messages={messages} status={status} />
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>
      <div className="p-3">
        <PromptInput status={status} onStop={stop} onSubmit={({ text }) => send(text)}>
          <PromptInputTextarea placeholder="Ask about springs, shapes or color" />
          <PromptInputToolbar>
            <PromptInputTools />
            <PromptInputSubmit />
          </PromptInputToolbar>
        </PromptInput>
      </div>
    </div>
  );
}

export function ConversationEmptyDemo() {
  const { messages, status, send, stop } = useDemoChat();
  return (
    <div className="flex h-[30rem] w-full flex-col overflow-hidden rounded-shape-extra-large border border-outline-variant bg-surface">
      <Conversation status={status}>
        {messages.length === 0 ? (
          <ConversationEmptyState icon={<Shape name="soft-burst" className="size-14" />} title="Hello there" description="Ask anything about the design system.">
            <ConversationStarters>
              <ConversationStarter icon={<Icon name="palette" />} title="Theme my app" description="from one seed color" onClick={() => send("Theme my app from one seed color")} />
              <ConversationStarter icon={<Icon name="lightbulb" />} title="Explain springs" description="and why they beat easing curves" onClick={() => send("Explain springs")} />
            </ConversationStarters>
          </ConversationEmptyState>
        ) : (
          <ConversationContent className="pb-6">
            <ChatMessages messages={messages} status={status} />
          </ConversationContent>
        )}
        <ConversationScrollButton />
      </Conversation>
      <div className="p-3">
        <PromptInput status={status} onStop={stop} onSubmit={({ text }) => send(text)}>
          <PromptInputTextarea />
          <PromptInputToolbar>
            <PromptInputTools />
            <PromptInputSubmit />
          </PromptInputToolbar>
        </PromptInput>
      </div>
    </div>
  );
}

export function MessageDemo() {
  const [rating, setRating] = React.useState<"up" | "down" | null>(null);
  const answer = "Use a **spring** with a damping ratio below 1 for a little overshoot, and keep `stiffness` high for small, quick movements.";
  return (
    <div className="flex w-full max-w-2xl flex-col gap-8">
      <Message from="user">
        <MessageContent>How should a button press feel?</MessageContent>
      </Message>
      <Message from="assistant">
        <MessageAvatar fallback={<AssistantMark />} />
        <MessageContent>
          <Markdown>{answer}</Markdown>
        </MessageContent>
        <MessageActions>
          <MessageCopyAction text={answer} />
          <ToggleButton size="icon-xs" variant="standard" aria-label="Good response" pressed={rating === "up"} onPressedChange={(on) => setRating(on ? "up" : null)}>
            <Icon name="thumbs-up" />
          </ToggleButton>
          <ToggleButton size="icon-xs" variant="standard" aria-label="Bad response" pressed={rating === "down"} onPressedChange={(on) => setRating(on ? "down" : null)}>
            <Icon name="thumbs-down" />
          </ToggleButton>
          <MessageAction label="Try again">
            <Icon name="redo" />
          </MessageAction>
        </MessageActions>
      </Message>
      <Message from="assistant" streaming>
        <MessageAvatar fallback={<AssistantMark />} />
        <MessageContent>
          <p>While a reply streams in, a caret follows the text</p>
        </MessageContent>
      </Message>
      <Message from="assistant" variant="bubble">
        <MessageContent>Or put the assistant in a bubble too, for compact chats.</MessageContent>
      </Message>
    </div>
  );
}

export function PromptInputDemo() {
  const [status, setStatus] = React.useState<ChatStatus>("ready");
  const [model, setModel] = React.useState<string | null>("balanced");
  const [sent, setSent] = React.useState<string | null>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div className="flex w-full max-w-2xl flex-col gap-3">
      <PromptInput
        accept="image/*,.pdf,.txt,.md"
        status={status}
        onStop={() => {
          clearTimeout(timer.current);
          setStatus("ready");
        }}
        onSubmit={({ text, files }) => {
          setSent(`Sent “${text || "(no text)"}”${files.length ? ` with ${files.length} file${files.length > 1 ? "s" : ""}` : ""}.`);
          setStatus("streaming");
          timer.current = setTimeout(() => setStatus("ready"), 3000);
        }}
      >
        <PromptSuggestions>
          <PromptSuggestion suggestion="Summarize this PDF" />
          <PromptSuggestion suggestion="Theme my app in teal" />
          <PromptSuggestion suggestion="Write a spring for a FAB" />
          <PromptSuggestion suggestion="What's new in M3 Expressive?" />
        </PromptSuggestions>
        <PromptInputAttachments />
        <PromptInputTextarea />
        <PromptInputToolbar>
          <PromptInputTools>
            <PromptInputAttachButton />
            <ModelSelector models={demoModels} value={model} onValueChange={setModel} />
          </PromptInputTools>
          <PromptInputSubmit />
        </PromptInputToolbar>
      </PromptInput>
      <p aria-live="polite" className="px-4 text-body-small text-on-surface-variant">
        {status === "streaming" ? "Pretending to stream a reply. Press stop, or wait three seconds." : (sent ?? "Type, paste or drop an image, then press Enter.")}
      </p>
    </div>
  );
}

export function ModelSelectorDemo() {
  const [model, setModel] = React.useState<string | null>("deep");
  const current = demoModels.find((m) => m.id === model);
  return (
    <div className="flex flex-col items-start gap-3">
      <ModelSelector models={demoModels} value={model} onValueChange={setModel} side="bottom" />
      <p className="px-3 text-body-medium text-on-surface-variant">{current ? `${current.name}: ${current.description}` : "No model chosen"}</p>
    </div>
  );
}

export function VoiceInputDemo() {
  const [state, setState] = React.useState<VoiceInputState>("idle");
  const [useMic, setUseMic] = React.useState(false);
  const [simulated, setSimulated] = React.useState(0);
  const [transcript, setTranscript] = React.useState("");
  const { level: micLevel, error } = useMicrophoneLevel(useMic && state === "listening");
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);

  // Without the microphone, fake a voice: a wobbling level with pauses.
  React.useEffect(() => {
    if (useMic || state !== "listening") return setSimulated(0);
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      const speech = Math.max(0, Math.sin(t * 1.3)) * (0.5 + 0.5 * Math.sin(t * 9.1) * Math.sin(t * 3.7));
      setSimulated(Math.min(1, Math.abs(speech) * 1.2));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [state, useMic]);
  React.useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-6">
      <div className="flex items-center gap-6">
        <VoiceInput
          state={state}
          level={useMic ? micLevel : simulated}
          onStart={() => {
            setTranscript("");
            setState("listening");
          }}
          onStop={() => {
            setState("processing");
            timer.current = setTimeout(() => {
              setState("idle");
              setTranscript("“Make the send button morph into a square while it streams.”");
            }, 1400);
          }}
          className="[--ex-control-height:3.5rem]"
        />
      </div>
      <p className="min-h-6 text-center text-body-large text-on-surface-variant">
        {state === "listening" ? "Listening… press again to stop" : state === "processing" ? "Transcribing…" : transcript || "Press the mic and say something"}
      </p>
      <label className="flex items-center gap-3 text-body-medium text-on-surface">
        <Switch checked={useMic} onCheckedChange={setUseMic} />
        Use my microphone for the level
      </label>
      {error && <p className="text-body-small text-error">Couldn't open the microphone: {error.message}</p>}
    </div>
  );
}
