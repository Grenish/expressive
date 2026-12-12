"use client";

import * as React from "react";
import { Button, ToggleButton } from "@/registry/components/button";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
  ConversationStarter,
  ConversationStarters,
  type ChatStatus,
} from "@/registry/components/conversation";
import {
  Message,
  MessageAction,
  MessageActions,
  MessageAvatar,
  MessageContent,
  MessageCopyAction,
} from "@/registry/components/message";
import { ModelSelector, resolveModelEffort, type ModelOption } from "@/registry/components/model-selector";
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
  type PromptInputMessage,
} from "@/registry/components/prompt-input";
import { Reasoning, ReasoningContent, ReasoningTrigger } from "@/registry/components/reasoning";
import { Shape } from "@/registry/components/shape";
import { InlineCitation, SourceItem, Sources, SourcesList, SourcesTrigger } from "@/registry/components/sources";
import { TooltipProvider } from "@/registry/components/tooltip";
import { VoiceInput, type VoiceInputState } from "@/registry/components/voice-input";
import { cn } from "@/registry/lib/utils";

/*
 * AI Chatbox block: a drop-in conversational AI interface composed from
 * Expressive's AI kit. Includes model switching, empty-state starters,
 * reasoning traces, grounded inline citations, file attachments, voice
 * dictation orb, message ratings, and streaming stop/regenerate controls.
 *
 * Pass `messages`, `status`, `onSend` and `onStop` to wire it to Vercel AI SDK
 * or your own backend. Omit them to run with the built-in streaming demo.
 */

export interface ChatboxSource {
  index: number;
  title: string;
  href: string;
  excerpt?: string;
}

export interface ChatboxMessage {
  id: string;
  from: "user" | "assistant";
  text: string;
  files?: string[];
  reasoning?: {
    text: string;
    streaming?: boolean;
    duration?: number;
  };
  sources?: ChatboxSource[];
  streaming?: boolean;
}

export interface ChatboxStarter {
  title: string;
  description: string;
  prompt: string;
}

export interface AiChatboxBlockProps {
  title?: string;
  models?: ModelOption[];
  defaultModel?: string;
  model?: string;
  onModelChange?: (modelId: string) => void;
  /** Controlled messages list. Omit to use the built-in interactive demo state. */
  messages?: ChatboxMessage[];
  /** Initial messages when uncontrolled. Pass `[]` to open on the empty greeting state. */
  defaultMessages?: ChatboxMessage[];
  status?: ChatStatus;
  onSend?: (payload: PromptInputMessage & { model: string; effort?: string }) => void;
  onStop?: () => void;
  onNewChat?: () => void;
  onRegenerate?: (messageId: string) => void;
  starters?: ChatboxStarter[];
  suggestions?: string[];
  placeholder?: string;
  className?: string;
}

const tertiaryMark =
  "size-4 text-tertiary in-data-selected:text-on-secondary-container in-data-popup-open:text-on-secondary-container";
const primaryMark =
  "size-4 text-primary in-data-selected:text-on-secondary-container in-data-popup-open:text-on-secondary-container";
const secondaryMark =
  "size-4 text-secondary in-data-selected:text-on-secondary-container in-data-popup-open:text-on-secondary-container";

export const DEFAULT_CHATBOX_MODELS: ModelOption[] = [
  {
    id: "gemini-4-carbon",
    efforts: ["low", "medium", "high"],
    defaultEffort: "medium",
    name: "Gemini 4 Carbon",
    description: "Flagship reasoning and deep research",
    group: "Google",
    icon: <Shape name="soft-burst" className={tertiaryMark} />,
    capabilities: ["reasoning", "tools", "vision", "web"],
  },
  {
    id: "gemini-4-neon",
    efforts: ["low", "high"],
    defaultEffort: "low",
    name: "Gemini 4 Neon",
    description: "Fast multimodal coding and agents",
    group: "Google",
    icon: <Shape name="sunny" className={primaryMark} />,
    capabilities: ["tools", "vision", "web"],
  },
  {
    id: "gemini-4-argon",
    name: "Gemini 4 Argon",
    description: "Long context, files and live audio",
    group: "Google",
    icon: <Shape name="cookie-9" className={secondaryMark} />,
    capabilities: ["files", "audio", "vision"],
  },
  {
    id: "claude-opus-5-5",
    efforts: ["low", "medium", "high", "max"],
    defaultEffort: "high",
    name: "Claude Opus 5.5",
    description: "Complex architecture and deep writing",
    group: "Anthropic",
    icon: <Shape name="flower" className={tertiaryMark} />,
    capabilities: ["reasoning", "tools", "vision", "files"],
  },
  {
    id: "claude-sonnet-5-5",
    efforts: ["low", "medium", "high"],
    defaultEffort: "medium",
    name: "Claude Sonnet 5.5",
    description: "Balanced speed for everyday coding",
    group: "Anthropic",
    icon: <Shape name="clover-4" className={primaryMark} />,
    capabilities: ["tools", "vision", "files"],
  },
  {
    id: "gpt-6-3-astra",
    efforts: ["low", "medium", "high", "xhigh"],
    defaultEffort: "high",
    name: "GPT-6.3 Astra",
    description: "End-to-end agents and spatial UI",
    group: "OpenAI",
    icon: <Shape name="burst" className={secondaryMark} />,
    capabilities: ["reasoning", "tools", "vision", "web"],
  },
];

const DEFAULT_STARTERS: ChatboxStarter[] = [
  {
    title: "Design a color scheme",
    description: "Generate accessible roles from one seed",
    prompt: "How do Material 3 tonal palettes guarantee contrast in light and dark mode?",
  },
  {
    title: "Explain spring motion",
    description: "Spatial vs effects springs in UI",
    prompt: "When should I use a spatial spring instead of an effects spring?",
  },
  {
    title: "Audit form accessibility",
    description: "Labels, errors, focus and keyboard flow",
    prompt: "Give me a short checklist for accessible authentication forms.",
  },
  {
    title: "Summarize release notes",
    description: "Turn commits into a clean changelog",
    prompt: "Draft concise release notes for shipping an AI chat component kit.",
  },
];

const DEFAULT_SUGGESTIONS = [
  "Spatial vs effects springs",
  "Dark mode with HCT",
  "Accessible form checklist",
];

const DEFAULT_MESSAGES: ChatboxMessage[] = [
  {
    id: "chat-u-1",
    from: "user",
    text: "How does Material 3 Expressive handle light and dark surfaces without manually picking hex shades?",
  },
  {
    id: "chat-a-1",
    from: "assistant",
    reasoning: {
      text: "Mapping HCT tonal palettes to surface container roles (surface-container-lowest through surface-container-highest) so elevation reads cleanly in both light and dark themes.",
      streaming: false,
      duration: 2,
    },
    text: "Every surface derives from a single seed color in HCT space. Instead of picking manual gray shades, components step along five container roles—from surface-container-lowest for crisp cards to surface-container-highest for emphasized controls—while every container pairs automatically with a contrast-checked on-color.",
    sources: [
      {
        index: 1,
        title: "Material 3 color roles",
        href: "https://m3.material.io/styles/color/roles",
        excerpt: "Container roles and paired on-colors maintain accessible contrast across light, dark and high-contrast schemes.",
      },
      {
        index: 2,
        title: "Surface elevation hierarchy",
        href: "https://m3.material.io/styles/elevation/overview",
        excerpt: "Tonal surface steps separate stacked surfaces clearly without relying on heavy drop shadows.",
      },
    ],
  },
];

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4">
      <path d="M11 19v-6H5v-2h6V5h2v6h6v2h-6v6Z" />
    </svg>
  );
}

function RedoIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4">
      <path d="M21 12a9 9 0 1 1-2.64-6.36" />
      <path d="M21 3v6h-6" />
    </svg>
  );
}

function ThumbUpIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4">
      <path d="M7 10v12" />
      <path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
    </svg>
  );
}

function ThumbDownIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4">
      <path d="M17 14V2" />
      <path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z" />
    </svg>
  );
}

function SparkIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4.5">
      <path d="M12 2 14.4 9.6 22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4Z" />
    </svg>
  );
}

function pickSimulatedReply(prompt: string, modelName: string): { reasoning: string; reply: string; sources: ChatboxSource[] } {
  if (/spring|motion/i.test(prompt)) {
    return {
      reasoning: `${modelName} comparing spatial and effects spring tokens in tokens/motion.ts…`,
      reply:
        "Use spatial springs (`spring-spatial-*`) when elements move, resize or morph shape—a slight overshoot gives momentum and feels physical when interrupted. Use effects springs (`spring-effects-*`) for color, opacity and elevation so fades settle crisply without flashing past their target.",
      sources: [
        {
          index: 1,
          title: "Expressive spring motion",
          href: "https://m3.material.io/styles/motion/overview",
          excerpt: "Spatial springs carry overshoot for position and shape; effects springs are critically damped.",
        },
      ],
    };
  }
  if (/form|auth|accessib/i.test(prompt)) {
    return {
      reasoning: `${modelName} checking WCAG form labeling, autocomplete attributes and error focus management…`,
      reply:
        "Keep every input paired with a visible label, set exact autocomplete tokens (`email`, `current-password`, `new-password`), never block paste, announce inline errors with `aria-invalid` and `errorText`, and move focus to the first invalid control on submit.",
      sources: [
        {
          index: 1,
          title: "Accessible forms reference",
          href: "https://www.w3.org/WAI/tutorials/forms/",
          excerpt: "Explicit labels, clear error recovery and keyboard focus management reduce friction for every user.",
        },
      ],
    };
  }
  return {
    reasoning: `${modelName} synthesizing answer from active design tokens and component guidelines…`,
    reply:
      "Every Expressive block composes directly from semantic role tokens and accessible Base UI primitives. Swap your seed color once and the entire chat surface—user bubbles, assistant prose, tertiary thinking traces and model menus—re-themes coherently in light and dark mode.",
    sources: [
      {
        index: 1,
        title: "Material 3 Expressive tokens",
        href: "https://m3.material.io/styles/color/roles",
        excerpt: "One seed color generates five tonal palettes across light, dark and high-contrast themes.",
      },
    ],
  };
}

export function AiChatboxBlock({
  title = "AI Assistant",
  models = DEFAULT_CHATBOX_MODELS,
  defaultModel = "gemini-4-carbon",
  model: controlledModel,
  onModelChange,
  messages: controlledMessages,
  defaultMessages = DEFAULT_MESSAGES,
  status: controlledStatus,
  onSend,
  onStop,
  onNewChat,
  onRegenerate,
  starters = DEFAULT_STARTERS,
  suggestions = DEFAULT_SUGGESTIONS,
  placeholder = "Ask anything, paste an image or drop a file…",
  className,
}: AiChatboxBlockProps) {
  const [internalMessages, setInternalMessages] = React.useState<ChatboxMessage[]>(defaultMessages);
  const [internalStatus, setInternalStatus] = React.useState<ChatStatus>("ready");
  const [internalModel, setInternalModel] = React.useState<string>(defaultModel);
  const [draft, setDraft] = React.useState("");
  const [ratings, setRatings] = React.useState<Record<string, "up" | "down" | null>>({});
  const [voiceState, setVoiceState] = React.useState<VoiceInputState>("idle");
  const [voiceLevel, setVoiceLevel] = React.useState(0);

  const messages = controlledMessages ?? internalMessages;
  const status = controlledStatus ?? internalStatus;
  const [effort, setEffort] = React.useState<string>();
  const activeModel = controlledModel ?? internalModel;
  const activeModelMeta = models.find((m) => m.id === activeModel);
  const activeEffort = resolveModelEffort(activeModelMeta, effort);

  const timers = React.useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const clearTimers = React.useCallback(() => {
    for (const id of timers.current) clearTimeout(id);
    timers.current = [];
  }, []);

  React.useEffect(() => clearTimers, [clearTimers]);

  // Simulated microphone level when voice input is listening.
  React.useEffect(() => {
    if (voiceState !== "listening") {
      setVoiceLevel(0);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      const level = 0.42 + 0.3 * Math.sin(t * 5.6) + 0.2 * Math.sin(t * 11.2);
      setVoiceLevel(Math.min(1, Math.max(0.1, level)));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [voiceState]);

  const setModel = (next: string | null) => {
    if (!next) return;
    if (controlledModel === undefined) setInternalModel(next);
    onModelChange?.(next);
  };

  const handleStop = React.useCallback(() => {
    if (onStop) {
      onStop();
      return;
    }
    clearTimers();
    setInternalStatus("ready");
    setInternalMessages((prev) =>
      prev.map((m) =>
        m.streaming
          ? { ...m, streaming: false, reasoning: m.reasoning ? { ...m.reasoning, streaming: false } : undefined }
          : m,
      ),
    );
  }, [clearTimers, onStop]);

  const simulateSend = React.useCallback(
    (text: string, files: File[] = []) => {
      clearTimers();
      const uid = `u-${Date.now()}`;
      const aid = `a-${Date.now() + 1}`;
      const modelName = models.find((m) => m.id === activeModel)?.name ?? "Gemini 4 Carbon";
      const { reasoning, reply, sources } = pickSimulatedReply(text, modelName);
      const words = reply.split(" ");

      const userMessage: ChatboxMessage = {
        id: uid,
        from: "user",
        text: text || `Attached ${files.map((f) => f.name).join(", ")}`,
        files: files.map((f) => f.name),
      };
      const assistantMessage: ChatboxMessage = {
        id: aid,
        from: "assistant",
        text: "",
        streaming: true,
        reasoning: { text: reasoning, streaming: true },
      };

      setInternalMessages((prev) => [...prev, userMessage, assistantMessage]);
      setInternalStatus("submitted");

      timers.current.push(setTimeout(() => setInternalStatus("streaming"), 260));
      timers.current.push(
        setTimeout(() => {
          setInternalMessages((prev) =>
            prev.map((m) =>
              m.id === aid ? { ...m, reasoning: m.reasoning ? { ...m.reasoning, streaming: false, duration: 2 } : undefined } : m,
            ),
          );
          words.forEach((_, idx) => {
            timers.current.push(
              setTimeout(() => {
                const done = idx === words.length - 1;
                setInternalMessages((prev) =>
                  prev.map((m) =>
                    m.id === aid
                      ? { ...m, text: words.slice(0, idx + 1).join(" "), streaming: !done, sources: done ? sources : undefined }
                      : m,
                  ),
                );
                if (done) setInternalStatus("ready");
              }, idx * 32),
            );
          });
        }, 1050),
      );
    },
    [activeModel, clearTimers, models],
  );

  const submitPrompt = React.useCallback(
    (text: string, files: File[] = []) => {
      const trimmed = text.trim();
      if (!trimmed && files.length === 0) return;
      setDraft("");
      if (onSend) {
        onSend({ text: trimmed, files, model: activeModel, ...(activeEffort && { effort: activeEffort }) });
      } else {
        simulateSend(trimmed, files);
      }
    },
    [activeModel, activeEffort, onSend, simulateSend],
  );

  const handleNewChat = () => {
    handleStop();
    setDraft("");
    if (onNewChat) {
      onNewChat();
    } else {
      setInternalMessages([]);
    }
  };

  return (
    <TooltipProvider>
      <section
        data-slot="ai-chatbox-block"
        aria-label={title}
        className={cn(
          "flex h-[38rem] w-full flex-col overflow-hidden rounded-shape-extra-large border border-outline-variant/70 bg-surface text-on-surface shadow-elevation-1",
          className,
        )}
      >
        {/* Header bar */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/60 bg-surface-container-low px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-shape-medium bg-tertiary-container text-on-tertiary-container">
              <Shape name="soft-burst" className="size-4.5" />
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-title-small font-semibold text-on-surface">{title}</span>
              {activeModelMeta && (
                <span className="truncate text-label-small text-on-surface-variant">
                  {activeModelMeta.group ? `${activeModelMeta.group} · ` : ""}
                  {activeModelMeta.name}
                </span>
              )}
            </div>
          </div>

          <Button size="xs" variant="tonal" icon={<PlusIcon />} onClick={handleNewChat}>
            New chat
          </Button>
        </header>

        {/* Scrollable conversation log */}
        <Conversation status={status}>
          {messages.length === 0 ? (
            <ConversationEmptyState
              icon={<Shape name="soft-burst" className="size-12 text-tertiary" />}
              title="What are we building today?"
              description="Choose a starter below, attach a file, or switch models in the prompt bar."
            >
              <ConversationStarters>
                {starters.map((starter) => (
                  <ConversationStarter
                    key={starter.title}
                    title={starter.title}
                    description={starter.description}
                    icon={<SparkIcon />}
                    onClick={() => submitPrompt(starter.prompt)}
                  />
                ))}
              </ConversationStarters>
            </ConversationEmptyState>
          ) : (
            <ConversationContent className="pb-10">
              {messages.map((message) => (
                <Message key={message.id} from={message.from} streaming={message.streaming}>
                  {message.from === "assistant" && <MessageAvatar fallback={<SparkIcon />} />}
                  {message.reasoning && (
                    <Reasoning streaming={message.reasoning.streaming} duration={message.reasoning.duration}>
                      <ReasoningTrigger />
                      <ReasoningContent>{message.reasoning.text}</ReasoningContent>
                    </Reasoning>
                  )}
                  {(message.text || message.streaming) && (
                    <MessageContent>
                      <p>
                        {message.text}
                        {message.sources?.map((src) => (
                          <InlineCitation
                            key={src.index}
                            index={src.index}
                            href={src.href}
                            title={src.title}
                            excerpt={src.excerpt}
                          />
                        ))}
                      </p>
                      {message.files && message.files.length > 0 && (
                        <p className="mt-1 text-body-small text-on-surface-variant">Attached: {message.files.join(", ")}</p>
                      )}
                    </MessageContent>
                  )}
                  {message.sources && message.sources.length > 0 && (
                    <Sources count={message.sources.length}>
                      <SourcesTrigger />
                      <SourcesList>
                        {message.sources.map((src) => (
                          <SourceItem
                            key={src.index}
                            index={src.index}
                            href={src.href}
                            title={src.title}
                            excerpt={src.excerpt}
                            onClick={(event) => event.preventDefault()}
                          />
                        ))}
                      </SourcesList>
                    </Sources>
                  )}
                  {message.from === "assistant" && !message.streaming && message.text && (
                    <MessageActions reveal="always">
                      <MessageCopyAction text={message.text} />
                      <ToggleButton
                        size="icon-xs"
                        variant="standard"
                        aria-label="Helpful response"
                        pressed={ratings[message.id] === "up"}
                        onPressedChange={(on) => setRatings((prev) => ({ ...prev, [message.id]: on ? "up" : null }))}
                      >
                        <ThumbUpIcon />
                      </ToggleButton>
                      <ToggleButton
                        size="icon-xs"
                        variant="standard"
                        aria-label="Unhelpful response"
                        pressed={ratings[message.id] === "down"}
                        onPressedChange={(on) => setRatings((prev) => ({ ...prev, [message.id]: on ? "down" : null }))}
                      >
                        <ThumbDownIcon />
                      </ToggleButton>
                      <MessageAction
                        label="Regenerate"
                        onClick={() => {
                          if (onRegenerate) onRegenerate(message.id);
                          else submitPrompt("Compare spatial vs effects springs");
                        }}
                      >
                        <RedoIcon />
                      </MessageAction>
                    </MessageActions>
                  )}
                </Message>
              ))}
            </ConversationContent>
          )}
          <ConversationScrollButton />
        </Conversation>

        {/* Prompt composer */}
        <div className="mx-auto w-full max-w-3xl px-3 pb-3 sm:px-4 sm:pb-4">
          <PromptInput
            value={draft}
            onValueChange={setDraft}
            onSubmit={({ text, files }) => submitPrompt(text, files)}
            status={status}
            onStop={handleStop}
            accept="image/*,.pdf,.txt,.md,.json"
          >
            <PromptInputAttachments />
            {messages.length > 0 && status === "ready" && suggestions.length > 0 && (
              <PromptSuggestions>
                {suggestions.map((item) => (
                  <PromptSuggestion key={item} suggestion={item} onSelect={(picked) => submitPrompt(picked)} />
                ))}
              </PromptSuggestions>
            )}
            <PromptInputTextarea placeholder={placeholder} />
            <PromptInputToolbar>
              <PromptInputTools>
                <PromptInputAttachButton />
                <ModelSelector models={models} value={activeModel} onValueChange={setModel} effort={effort} onEffortChange={setEffort} />
              </PromptInputTools>
              <div className="flex items-center gap-1.5">
                <VoiceInput
                  state={voiceState}
                  level={voiceLevel}
                  onStart={() => setVoiceState("listening")}
                  onStop={() => {
                    setVoiceState("processing");
                    const id = setTimeout(() => {
                      setVoiceState("idle");
                      setDraft("When should I use a spatial spring instead of an effects spring?");
                    }, 600);
                    timers.current.push(id);
                  }}
                />
                <PromptInputSubmit />
              </div>
            </PromptInputToolbar>
          </PromptInput>
        </div>
      </section>
    </TooltipProvider>
  );
}
