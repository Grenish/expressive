"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { SuggestionChip } from "@/registry/components/chip";
import { Message, MessageContent } from "@/registry/components/message";
import { VoiceInput } from "@/registry/components/voice-input";
import { VoiceOrb } from "@/registry/components/voice-orb";
import { useCopy } from "@/registry/lib/use-copy";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";
import { playReply, sampleReply, type VoiceReply } from "@/registry/lib/voice-reply";

type VoiceState = "idle" | "connecting" | "listening" | "thinking" | "loading" | "speaking";
type Reply = string | VoiceReply;

export interface VoiceTurn extends VoiceReply {
  role: "user" | "assistant";
}

export interface VoiceAssistantBlockProps {
  name?: string;
  lang?: string;
  defaultMessages?: readonly VoiceTurn[];
  suggestions?: readonly string[];
  defaultSpeak?: boolean;
  /** Directory containing Sona's prerecorded demo replies. Use null for device speech only. */
  demoVoiceUrl?: string | null;
  /** Return plain text for device speech, or { text, audioUrl } for your own voice. */
  onRequest?: (messages: readonly VoiceTurn[], signal: AbortSignal) => Reply | Promise<Reply>;
  className?: string;
}

// Some browsers expose speech recognition only under the prefixed name.
interface Recognition {
  lang: string;
  interimResults: boolean;
  onstart: () => void;
  onresult: (event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

const icons = {
  wave: "M3 10v4m4.5-9v14M12 2v20m4.5-15v10M21 9v6",
  keyboard:
    "M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2Zm2 4h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15.5h8",
  sound: "M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8M19 5q7 7 0 14",
  mute: "M3 9h4l5-4v14l-5-4H3Zm13 1 5 5m0-5-5 5",
  history: "M4 4h16q1 0 1 2v10q0 2-2 2H9l-6 4V6q0-2 1-2ZM7 9h10M7 13h7",
  close: "M6 6l12 12M6 18 18 6",
  calendar: "M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18M7 15h3",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14",
  shuffle: "M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2q2 0 5-4m4-5q3-3 5-3h2m-3-3 3 3-3 3",
  pause: "M8 5v14M16 5v14",
  play: "M7 4v16l13-8Z",
  stop: "M6 6h12v12H6Z",
  copy: "M9 9h12v12H9ZM5 15H3V3h12v2",
  check: "M4 12l5 5L20 6",
  send: "M12 20V4m-7 7 7-7 7 7",
  mic: "M9 6a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0ZM5 11v1a7 7 0 1 0 14 0v-1m-7 8v3",
};

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-5"
      fill={name === "stop" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}

const starters = ["Plan my day", "Tell me a story", "Surprise me"];

const starterIcons = ["calendar", "book", "shuffle"] as const;

export function VoiceAssistantBlock({
  name = "Sona",
  lang = "en-US",
  defaultMessages = [],
  suggestions = starters,
  defaultSpeak = true,
  demoVoiceUrl = "https://expressive.grenishrai.pro/sona",
  onRequest,
  className,
}: VoiceAssistantBlockProps) {
  const [messages, setMessages] = React.useState<readonly VoiceTurn[]>(defaultMessages);
  const [state, setState] = React.useState<VoiceState>("idle");
  const [interim, setInterim] = React.useState("");
  const [draft, setDraft] = React.useState("");
  const [typing, setTyping] = React.useState(false);
  const [history, setHistory] = React.useState(false);
  const [confirmClear, setConfirmClear] = React.useState(false);
  const reduced = useReducedMotion();
  const [paused, setPaused] = React.useState(false);
  const [analyser, setAnalyser] = React.useState<AnalyserNode>();
  const [sound, setSound] = React.useState(defaultSpeak);
  const [error, setError] = React.useState("");
  const [playing, setPlaying] = React.useState<number | null>(null);
  const recognition = React.useRef<Recognition | null>(null);
  const request = React.useRef<AbortController | null>(null);
  const speech = React.useRef<AbortController | null>(null);
  const transcript = React.useRef<HTMLDivElement>(null);
  const captionRef = React.useRef<HTMLParagraphElement>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const { copy, copied } = useCopy();
  const listening = state === "listening" || state === "connecting";
  const busy = state !== "idle";
  const last = messages.at(-1);
  const reply = playing !== null ? messages[playing] : last;
  const transcriptId = React.useId();

  const release = React.useCallback(() => {
    const mic = recognition.current;
    recognition.current = null;
    mic?.abort();
    request.current?.abort();
    request.current = null;
    speech.current?.abort();
    speech.current = null;
  }, []);

  const stop = React.useCallback(() => {
    release();
    setInterim("");
    setPlaying(null);
    setAnalyser(undefined);
    setState("idle");
  }, [release]);

  React.useEffect(() => {
    const hide = () => {
      if (document.hidden && (recognition.current || speech.current)) stop();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      release();
    };
  }, [release, stop]);

  React.useEffect(() => {
    if (history && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [messages, interim, history]);

  React.useEffect(() => {
    if (typing && !busy) input.current?.focus({ preventScroll: true });
  }, [typing, busy]);

  React.useEffect(() => {
    const node = captionRef.current;
    if (node) node.scrollTop = listening ? node.scrollHeight : 0;
  }, [interim, listening, playing, messages]);

  function speak(turn: VoiceTurn, index: number) {
    setError("");
    const controller = new AbortController();
    speech.current = controller;
    setPlaying(index);
    setState("loading");
    void playReply(turn, {
      signal: controller.signal,
      lang,
      start(node) {
        if (controller.signal.aborted) return;
        setAnalyser(node);
        setState("speaking");
      },
      end(failed) {
        if (controller.signal.aborted) return;
        stop();
        if (failed) setError("Couldn’t play audio. Try Replay or check your device’s speech settings.");
      },
    });
  }

  async function ask(value: string) {
    const text = value.trim();
    if (!text || request.current) return;
    const next: VoiceTurn[] = [...messages, { role: "user", text }];
    setConfirmClear(false);
    setMessages(next);
    setDraft("");
    setInterim("");
    setError("");
    setState("thinking");
    const controller = new AbortController();
    request.current = controller;
    try {
      const response = onRequest ? await onRequest(next, controller.signal) : sampleReply(text, demoVoiceUrl, name);
      if (controller.signal.aborted) return;
      const answer: VoiceTurn = {
        ...(typeof response === "string" ? { text: response } : response),
        role: "assistant",
      };
      if (!answer.text.trim()) throw new Error("Empty response");
      setMessages([...next, answer]);
      setState("idle");
      if (sound && !document.hidden) speak(answer, next.length);
    } catch {
      if (controller.signal.aborted) return;
      setState("idle");
      setDraft(text);
      setTyping(true);
      setError("Couldn’t get a reply. Edit your message or try again.");
      setMessages(messages);
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  function listen() {
    const browser = window as SpeechWindow;
    const Recognizer = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Recognizer) {
      setError("This browser doesn’t support voice input. Type a message instead.");
      setTyping(true);
      return;
    }
    setError("");
    setInterim("");
    setState("connecting");
    try {
      const mic = new Recognizer();
      recognition.current = mic;
      mic.lang = lang;
      mic.interimResults = true;
      let final = "";
      mic.onstart = () => {
        if (mic === recognition.current) setState("listening");
      };
      mic.onresult = ({ results }) => {
        if (mic !== recognition.current) return;
        const parts = Array.from(results);
        setInterim(parts.map((result) => result[0].transcript).join(" "));
        final = parts
          .filter((result) => result.isFinal)
          .map((result) => result[0].transcript)
          .join(" ")
          .trim();
      };
      mic.onerror = ({ error }) => {
        if (mic !== recognition.current) return;
        stop();
        setError(
          error === "not-allowed"
            ? "Microphone access was denied. Allow it in your browser or type instead."
            : "Couldn’t hear you. Try again or type a message.",
        );
        setTyping(true);
      };
      mic.onend = () => {
        if (mic !== recognition.current) return;
        recognition.current = null;
        setState("idle");
        setInterim("");
        if (final) void ask(final);
        else setError("No speech detected. Tap the microphone to try again.");
      };
      mic.start();
    } catch {
      stop();
      setError("Microphone unavailable. Type a message instead.");
      setTyping(true);
    }
  }

  const caption = listening
    ? interim || (state === "connecting" ? "Connecting…" : "Listening…")
    : state === "thinking"
      ? "Thinking…"
      : reply?.role === "assistant"
        ? reply.text
        : "How can I help?";
  const greeting = !busy && reply?.role !== "assistant";
  const speaker = (turn: VoiceTurn) => (turn.role === "user" ? "You" : name);
  const toggleHistory = () => {
    setHistory(!history);
    setConfirmClear(false);
  };

  return (
    <section
      data-slot="voice-assistant"
      data-state={state}
      aria-label={`${name} voice assistant`}
      className={cn(
        "@container/voice flex min-h-[40rem] w-full flex-col overflow-hidden rounded-shape-extra-large border border-outline-variant/60 bg-surface-container-lowest text-on-surface",
        className,
      )}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          if (busy) stop();
          else if (history) toggleHistory();
          else setTyping(false);
        }
      }}
    >
      <header className="flex items-center gap-2 px-4 py-4 @md/voice:px-8 @md/voice:py-6">
        <span className="text-primary [&_svg]:size-7 [&_svg]:stroke-[2.5]">
          <Icon name="wave" />
        </span>
        <h2 className="min-w-0 truncate font-display text-title-large font-semibold tracking-tight">{name}</h2>
        {!onRequest && (
          <span className="rounded-shape-small bg-surface-container px-2 py-0.5 text-label-small text-on-surface-variant">
            Demo
          </span>
        )}
        <div className="ms-auto flex items-center gap-2">
          {!reduced && (
            <Button
              variant="standard"
              size="icon-sm"
              aria-label={paused ? "Resume animation" : "Pause animation"}
              title={paused ? "Resume animation" : "Pause animation"}
              onClick={() => setPaused(!paused)}
            >
              <Icon name={paused ? "play" : "pause"} />
            </Button>
          )}
          <Button
            variant={history ? "tonal" : "outlined"}
            aria-pressed={history}
            aria-controls={transcriptId}
            aria-label="Transcript"
            onClick={toggleHistory}
          >
            <Icon name="history" />
            <span className="hidden @xs/voice:inline">Transcript</span>
          </Button>
        </div>
      </header>
      <div
        className={cn(
          "grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] pb-6",
          history
            ? "grid-rows-[1fr_auto] @3xl/voice:grid-cols-[minmax(0,1fr)_min(40%,24rem)] @3xl/voice:grid-rows-[1fr_auto_auto_1fr]"
            : "grid-rows-[1fr_auto_auto_1fr]",
        )}
      >
        <div
          className={cn(
            "col-start-1 row-start-2 flex min-w-0 flex-col items-center px-4 pb-9 @md/voice:pb-11",
            history && "hidden @3xl/voice:flex",
          )}
        >
          <VoiceOrb
            variant="ribbon"
            state={state === "loading" ? "thinking" : state}
            analyser={analyser}
            color="var(--ex-color-primary)"
            className="mb-2 w-[min(100%,15rem)] @md/voice:w-72"
            motion={paused ? "none" : undefined}
          />
          <div className="flex w-full max-w-xl flex-col items-center gap-5 text-center">
            {state === "thinking" && (
              <span className="max-w-full truncate text-body-medium text-on-surface-variant">{last?.text}</span>
            )}
            <p
              ref={captionRef}
              role="status"
              aria-live={playing !== null ? "off" : "polite"}
              className={cn(
                "max-h-40 overflow-y-auto text-balance wrap-anywhere",
                greeting
                  ? "font-display text-headline-medium font-semibold tracking-tight @md/voice:text-display-small"
                  : "text-title-medium font-normal leading-relaxed @md/voice:text-title-large @md/voice:leading-snug",
              )}
            >
              {caption}
            </p>
            {!busy && messages.length === 0 && !typing && (
              <div className="flex flex-wrap justify-center gap-2">
                {suggestions.map((prompt, index) => (
                  <SuggestionChip
                    key={prompt}
                    className="h-10 max-w-full border-outline-variant/70 px-3.5 text-on-surface [&_svg]:text-primary"
                    icon={suggestions === starters && <Icon name={starterIcons[index]!} />}
                    onClick={() => void ask(prompt)}
                  >
                    <span className="truncate">{prompt}</span>
                  </SuggestionChip>
                ))}
              </div>
            )}
            {playing !== null && (
              <span className="flex h-8 items-center gap-2 text-label-large text-primary">
                <Icon name="wave" /> {state === "loading" ? "Loading audio…" : "Speaking"}
              </span>
            )}
            {!busy && reply?.role === "assistant" && (
              <Button variant="text" size="xs" aria-label="Replay answer" onClick={() => speak(reply, messages.length - 1)}>
                <Icon name="play" /> Replay
              </Button>
            )}
          </div>
        </div>
        <aside
          id={transcriptId}
          aria-label="Conversation transcript"
          hidden={!history}
          className="col-start-1 row-start-1 flex min-h-0 min-w-0 flex-col border-outline-variant/60 px-5 py-4 @3xl/voice:col-start-2 @3xl/voice:row-span-full @3xl/voice:border-s @3xl/voice:px-6"
        >
          <div className="flex items-center gap-1">
            <h3 className="me-auto text-title-medium">Transcript</h3>
            {messages.length > 0 && (
              <>
                <Button
                  variant="standard"
                  size="icon-xs"
                  aria-label={copied ? "Copied" : "Copy transcript"}
                  onClick={async () => {
                    if (!(await copy(messages.map((m) => `${speaker(m)}: ${m.text}`).join("\n\n"))))
                      setError("Couldn’t copy the transcript.");
                  }}
                >
                  <Icon name={copied ? "check" : "copy"} />
                </Button>
                <Button size="xs" variant="text" disabled={busy} onClick={() => setConfirmClear(true)}>
                  Clear
                </Button>
              </>
            )}
            <Button variant="standard" size="icon-xs" aria-label="Close transcript" onClick={toggleHistory}>
              <Icon name="close" />
            </Button>
          </div>
          {confirmClear && (
            <div className="flex flex-wrap items-center gap-2 py-3 text-body-medium">
              Clear conversation?
              <Button size="xs" variant="text" onClick={() => setConfirmClear(false)}>
                Cancel
              </Button>
              <Button
                size="xs"
                disabled={busy}
                onClick={() => {
                  setMessages([]);
                  setConfirmClear(false);
                  setError("");
                }}
              >
                Clear all
              </Button>
            </div>
          )}
          <div
            ref={transcript}
            className="mt-3 flex min-h-0 max-h-[28rem] flex-1 flex-col gap-5 overflow-auto overscroll-contain p-1"
          >
            {!messages.length && !listening && (
              <p className="my-auto text-center text-body-medium text-on-surface-variant">
                Speak or type to start a conversation.
              </p>
            )}
            {history &&
              messages.map((turn, index) => (
                <Message key={index} from={turn.role}>
                  <span className="text-label-medium text-on-surface-variant">{speaker(turn)}</span>
                  <MessageContent>{turn.text}</MessageContent>
                  {turn.role === "assistant" && (
                    <Button
                      size="xs"
                      variant="text"
                      className="justify-self-start"
                      disabled={busy && playing !== index}
                      onClick={() => (playing === index ? stop() : speak(turn, index))}
                    >
                      <Icon name={playing === index ? "stop" : "play"} />
                      {playing === index ? "Stop" : "Replay"}
                    </Button>
                  )}
                </Message>
              ))}
            {history && (listening || state === "thinking") && (
              <p className="text-body-medium text-on-surface-variant">{caption}</p>
            )}
          </div>
        </aside>
        <footer
          className={cn(
            "col-start-1 flex w-full flex-col items-center gap-3 px-3",
            history ? "row-start-2 @3xl/voice:row-start-3" : "row-start-3",
          )}
        >
          {error && (
            <p role="alert" className="max-w-lg text-center text-body-medium text-error">
              {error}
            </p>
          )}
          {typing && !busy ? (
            <form
              className="flex w-full max-w-xl items-center gap-2 rounded-full bg-surface-container p-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary"
              onSubmit={(event) => {
                event.preventDefault();
                void ask(draft);
              }}
            >
              <Button
                type="button"
                variant="standard"
                size="icon-sm"
                aria-label="Switch to voice"
                onClick={() => {
                  setError("");
                  setTyping(false);
                }}
              >
                <Icon name="mic" />
              </Button>
              <input
                className="min-w-0 flex-1 bg-transparent text-body-large outline-none placeholder:text-on-surface-variant"
                ref={input}
                aria-label="Message"
                placeholder="Type a message"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
              />
              <Button
                type="button"
                variant="standard"
                size="icon-sm"
                aria-label="Spoken replies"
                aria-pressed={sound}
                onClick={() => setSound(!sound)}
              >
                <Icon name={sound ? "sound" : "mute"} />
              </Button>
              <Button type="submit" size="icon-sm" aria-label="Send message" disabled={!draft.trim()}>
                <Icon name="send" />
              </Button>
            </form>
          ) : (
            <div className="flex items-center justify-center gap-3 rounded-full border border-outline-variant/50 bg-surface-container-low p-2">
              <Button
                variant="standard"
                size="icon-md"
                aria-label="Switch to text"
                onClick={() => {
                  stop();
                  setTyping(true);
                }}
              >
                <Icon name="keyboard" />
              </Button>
              {busy && !listening ? (
                <Button
                  size="icon-md"
                  className="size-14"
                  aria-label={state === "thinking" ? "Stop response" : "Stop speaking"}
                  onClick={stop}
                >
                  <Icon name="stop" />
                </Button>
              ) : (
                <VoiceInput
                  className="border-transparent bg-primary text-on-primary [--ex-control-height:3.5rem] shadow-none hover:bg-primary hover:text-on-primary"
                  label={listening ? "Stop listening" : "Start listening"}
                  state={listening ? "listening" : "idle"}
                  onStart={listen}
                  onStop={() => {
                    if (state === "connecting") stop();
                    else recognition.current?.stop();
                  }}
                />
              )}
              <Button
                variant="standard"
                size="icon-md"
                aria-label="Spoken replies"
                aria-pressed={sound}
                disabled={state === "thinking" || listening}
                onClick={() => {
                  if (speech.current) stop();
                  setSound(!sound);
                }}
              >
                <Icon name={sound ? "sound" : "mute"} />
              </Button>
            </div>
          )}
          <span className="text-label-large text-on-surface-variant">
            {listening ? "Tap to finish" : busy ? "Tap to stop" : typing ? "Press Enter to send" : "Tap to talk"}
          </span>
        </footer>
      </div>
    </section>
  );
}
