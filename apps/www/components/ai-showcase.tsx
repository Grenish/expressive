"use client";

import * as React from "react";
import { Artifact, ArtifactCard } from "@/registry/components/artifact";
import { Button } from "@/registry/components/button";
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
import { ModelSelector, resolveModelEffort } from "@/registry/components/model-selector";
import { Plan, PlanList, PlanStep, PlanTrigger, type PlanStepStatus } from "@/registry/components/plan";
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
import {
  SideSheet,
  SideSheetBody,
  SideSheetClose,
  SideSheetContent,
  SideSheetHeader,
  SideSheetTitle,
  SideSheetTrigger,
} from "@/registry/components/side-sheet";
import { InlineCitation, SourceItem, Sources, SourcesList, SourcesTrigger } from "@/registry/components/sources";
import {
  ToolCall,
  ToolCallApproval,
  ToolCallContent,
  ToolCallSection,
  ToolCallTrigger,
  type ToolCallState,
} from "@/registry/components/tool-call";
import { TooltipProvider } from "@/registry/components/tooltip";
import { VoiceInput, type VoiceInputState } from "@/registry/components/voice-input";
import { Icon } from "@/components/icons";
import { AI_MODELS } from "@/lib/ai-models";
import { cn } from "@/registry/lib/utils";

interface ShowcaseArtifact {
  id: string;
  title: string;
  subtitle: string;
  language: string;
  code: string;
}

const THEME_CARD_ARTIFACT: ShowcaseArtifact = {
  id: "theme-card",
  title: "SeedThemeCard.tsx",
  subtitle: "React component · v1",
  language: "tsx",
  code: `import { Button } from "@/components/expressive/button";
import { Shape } from "@/components/expressive/shape";

export function SeedThemeCard({ seed = "#0B57D0" }: { seed?: string }) {
  return (
    <div className="flex items-center gap-4 rounded-shape-extra-large bg-tertiary-container p-5 text-on-tertiary-container">
      <Shape name="soft-burst" className="size-11 shrink-0" />
      <div className="min-w-0 flex-1">
        <h3 className="text-title-medium">Dynamic scheme ready</h3>
        <p className="text-body-small opacity-85">
          49 roles derived from {seed} in light and dark mode.
        </p>
      </div>
      <Button size="xs" variant="filled">Apply</Button>
    </div>
  );
}`,
};

const REDUCED_MOTION_ARTIFACT: ShowcaseArtifact = {
  id: "reduced-motion",
  title: "motion-snippet.css",
  subtitle: "Expressive motion tokens",
  language: "css",
  code: `@media (prefers-reduced-motion: reduce) {
  :root,
  [data-motion] {
    --ex-motion-scheme: none;
    --ex-spring-spatial-fast-duration: 0ms;
    --ex-spring-spatial-default-duration: 0ms;
    --ex-spring-effects-fast-duration: 0ms;
  }
}`,
};

interface ShowcaseSource {
  index: number;
  title: string;
  href: string;
  excerpt: string;
}

interface ShowcaseTurn {
  id: string;
  from: "user" | "assistant";
  text: string;
  files?: string[];
  reasoning?: { text: string; streaming: boolean; duration?: number };
  plan?: {
    title: string;
    streaming: boolean;
    steps: Array<{ title: string; description?: string; status: PlanStepStatus }>;
  };
  tool?: {
    name: string;
    summary: string;
    state: ToolCallState;
    duration?: string;
    input: Record<string, unknown>;
    output?: Record<string, unknown>;
    approvalMessage?: string;
  };
  sources?: ShowcaseSource[];
  artifact?: ShowcaseArtifact;
  streaming?: boolean;
}

const INITIAL_TURNS: ShowcaseTurn[] = [
  {
    id: "u-1",
    from: "user",
    text: "Generate a Material 3 Expressive theme preview card that highlights active AI states using our tertiary role.",
  },
  {
    id: "a-1",
    from: "assistant",
    reasoning: {
      text: "Checking Expressive's HCT color pipeline in tokens/colors.ts. Using tertiary-container and on-tertiary-container keeps active AI surfaces distinct while guaranteeing contrast for any user seed.",
      streaming: false,
      duration: 3,
    },
    plan: {
      title: "Build SeedThemeCard",
      streaming: false,
      steps: [
        { title: "Inspect tonal container roles", status: "done" },
        { title: "Compose card with Shape and Button", status: "done" },
        { title: "Verify reduced-motion and dark mode", status: "done" },
      ],
    },
    tool: {
      name: "generate_theme",
      summary: "seed: #0B57D0 · expressive",
      state: "awaiting-approval",
      input: { seed: "#0B57D0", variant: "expressive", contrast: 0 },
      approvalMessage: "Run token generation for preview?",
    },
    text: "I drafted SeedThemeCard using Expressive's tertiary container tokens and a morphable soft-burst shape. Approve the tool call above to run a live token preview, or open the artifact beside this thread.",
    sources: [
      {
        index: 1,
        title: "Material 3 color roles",
        href: "https://m3.material.io/styles/color/roles",
        excerpt: "Tertiary roles supply balanced contrast accents derived from the same seed color.",
      },
      {
        index: 2,
        title: "Expressive spring motion",
        href: "https://m3.material.io/styles/motion/overview",
        excerpt: "Spatial springs animate movement and shape morphs; effects springs animate color and opacity.",
      },
    ],
    artifact: THEME_CARD_ARTIFACT,
  },
];

const FOLLOW_UP_SUGGESTIONS = [
  "How does Expressive handle reduced motion?",
  "Write a tool call that asks for approval",
  "Summarize the AI component tokens",
];

function ArtifactPreviewCard({ artifact }: { artifact: ShowcaseArtifact }) {
  const [applied, setApplied] = React.useState(false);

  if (artifact.id === "reduced-motion") {
    return (
      <div className="flex flex-col gap-3">
        <div className="rounded-shape-large border border-outline-variant/60 bg-surface p-4">
          <div className="text-title-small text-on-surface">Reduced motion override</div>
          <p className="mt-1 text-body-small text-on-surface-variant">
            Every spring duration collapses to <code className="font-mono text-on-surface">0ms</code> and shimmer animations
            fall back to static readable text automatically.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3.5 rounded-shape-extra-large bg-tertiary-container p-4 text-on-tertiary-container">
        <Shape name={applied ? "flower" : "soft-burst"} className="size-10 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="text-title-small">Dynamic scheme ready</div>
          <p className="text-body-small opacity-85">
            {applied ? "Applied to preview surface." : "49 roles derived from #0B57D0 in light and dark mode."}
          </p>
        </div>
        <Button size="xs" variant="filled" onClick={() => setApplied((v) => !v)}>
          {applied ? "Reset" : "Apply"}
        </Button>
      </div>
      <p className="text-body-small text-on-surface-variant">
        Click <strong>Apply</strong> to watch the shape morph on Expressive&apos;s spatial spring.
      </p>
    </div>
  );
}

const stay = (event: React.MouseEvent) => event.preventDefault();

export function AiShowcase({ landing = false }: { landing?: boolean }) {
  const [turns, setTurns] = React.useState<ShowcaseTurn[]>(landing ? [] : INITIAL_TURNS);
  const [status, setStatus] = React.useState<ChatStatus>("ready");
  const [model, setModel] = React.useState("gemini-4-carbon");
  const [effort, setEffort] = React.useState<string>();
  const [draft, setDraft] = React.useState("");
  const [activeArtifact, setActiveArtifact] = React.useState<ShowcaseArtifact | null>(landing ? null : THEME_CARD_ARTIFACT);
  // Only dock the initial preview when both the thread and the preview fit.
  const root = React.useRef<HTMLDivElement>(null);
  const [artifactOpen, setArtifactOpen] = React.useState(false);
  React.useEffect(() => {
    if (!landing && (root.current?.offsetWidth ?? 0) >= 900) setArtifactOpen(true);
  }, [landing]);
  const [voiceState, setVoiceState] = React.useState<VoiceInputState>("idle");
  const [voiceLevel, setVoiceLevel] = React.useState(0);
  const [sheetOpen, setSheetOpen] = React.useState(false);

  const timers = React.useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const clearTimers = React.useCallback(() => {
    for (const id of timers.current) clearTimeout(id);
    timers.current = [];
  }, []);

  React.useEffect(() => clearTimers, [clearTimers]);

  // Simulated microphone amplitude while voice input is listening.
  React.useEffect(() => {
    if (voiceState !== "listening") {
      setVoiceLevel(0);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      const level = 0.45 + 0.3 * Math.sin(t * 5.2) + 0.18 * Math.sin(t * 11.7);
      setVoiceLevel(Math.min(1, Math.max(0.08, level)));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [voiceState]);

  const stopStream = React.useCallback(() => {
    clearTimers();
    setStatus("ready");
    setTurns((prev) =>
      prev.map((turn) =>
        turn.streaming
          ? {
              ...turn,
              streaming: false,
              reasoning: turn.reasoning ? { ...turn.reasoning, streaming: false } : undefined,
              plan: turn.plan ? { ...turn.plan, streaming: false } : undefined,
            }
          : turn,
      ),
    );
  }, [clearTimers]);

  const handleVoiceStart = () => {
    setVoiceState("listening");
  };

  const handleVoiceStop = () => {
    setVoiceState("processing");
    const id = setTimeout(() => {
      setVoiceState("idle");
      setDraft("How does Expressive handle reduced motion?");
    }, 650);
    timers.current.push(id);
  };

  const handleToolApprove = (turnId: string) => {
    setTurns((prev) =>
      prev.map((turn) =>
        turn.id === turnId && turn.tool ? { ...turn, tool: { ...turn.tool, state: "running" } } : turn,
      ),
    );
    const id = setTimeout(() => {
      setTurns((prev) =>
        prev.map((turn) =>
          turn.id === turnId && turn.tool
            ? {
                ...turn,
                tool: {
                  ...turn.tool,
                  state: "done",
                  duration: "145ms",
                  output: { primary: "#0B57D0", tertiary: "#6B5778", roles: 49 },
                },
              }
            : turn,
        ),
      );
    }, 1100);
    timers.current.push(id);
  };

  const handleToolDeny = (turnId: string) => {
    setTurns((prev) =>
      prev.map((turn) =>
        turn.id === turnId && turn.tool ? { ...turn, tool: { ...turn.tool, state: "denied" } } : turn,
      ),
    );
  };

  const runPrompt = React.useCallback(
    (text: string, files: File[] = []) => {
      const trimmed = text.trim();
      if (!trimmed && files.length === 0) return;

      clearTimers();
      const uid = `u-${Date.now()}`;
      const aid = `a-${Date.now() + 1}`;
      const isReducedMotion = /motion|reduced/i.test(trimmed);
      const needsApproval = /approv|tool|migrat/i.test(trimmed);

      const userTurn: ShowcaseTurn = {
        id: uid,
        from: "user",
        text: trimmed || `Attached ${files.map((f) => f.name).join(", ")}`,
        files: files.map((f) => f.name),
      };

      const fullReply = isReducedMotion
        ? "Expressive collapses every spring duration to 0ms under prefers-reduced-motion or motion=\"none\". ShimmerText stops sweeping and renders solid readable text, while loading indicators calm their motion without disappearing."
        : "Every AI component reads Material 3 Expressive semantic tokens—surface containers for depth, tertiary for assistant identity and active work, and Base UI primitives for keyboard and screen-reader behavior.";

      const selection = AI_MODELS.find((m) => m.id === model);
      const level = resolveModelEffort(selection, effort);
      const activeModel = selection?.name ?? "Gemini 4 Carbon";
      const words = fullReply.split(" ");
      const assistantSeed: ShowcaseTurn = {
        id: aid,
        from: "assistant",
        text: "",
        streaming: true,
        reasoning: {
          text: isReducedMotion
            ? "Checking tokens/theme.ts reduced-motion block and skeleton.tsx ShimmerText fallbacks…"
            : `Running with ${activeModel}${level ? ` at ${level} effort` : ""}. Reviewing M3 Expressive token rules and accessible streaming patterns…`,
          streaming: true,
        },
        tool: needsApproval
          ? {
              name: "update_registry",
              summary: "packages/registry/registry.ts",
              state: "awaiting-approval",
              input: { action: "register", items: ["reasoning", "tool-call", "sources", "plan", "artifact"] },
              approvalMessage: "Allow simulated registry write?",
            }
          : {
              name: "search_docs",
              summary: trimmed.slice(0, 40),
              state: "running",
              input: { query: trimmed, scope: "tokens+components" },
            },
      };

      setTurns((prev) => [...prev, userTurn, assistantSeed]);
      setDraft("");
      setStatus("submitted");

      timers.current.push(
        setTimeout(() => {
          setStatus("streaming");
        }, 250),
      );

      // Finish reasoning and tool call, then stream words.
      timers.current.push(
        setTimeout(() => {
          setTurns((prev) =>
            prev.map((turn) =>
              turn.id === aid
                ? {
                    ...turn,
                    reasoning: turn.reasoning ? { ...turn.reasoning, streaming: false, duration: 2 } : undefined,
                    tool:
                      turn.tool && !needsApproval
                        ? { ...turn.tool, state: "done", duration: "92ms", output: { matches: 3, top: "tokens/theme.ts" } }
                        : turn.tool,
                  }
                : turn,
            ),
          );

          words.forEach((_, idx) => {
            timers.current.push(
              setTimeout(() => {
                const done = idx === words.length - 1;
                setTurns((prev) =>
                  prev.map((turn) =>
                    turn.id === aid
                      ? {
                          ...turn,
                          text: words.slice(0, idx + 1).join(" "),
                          streaming: !done,
                          sources: done
                            ? [
                                {
                                  index: 1,
                                  title: isReducedMotion ? "Expressive motion tokens" : "Material 3 Expressive",
                                  href: "https://m3.material.io/styles/motion/overview",
                                  excerpt: "All springs respect prefers-reduced-motion and per-component motion=\"none\".",
                                },
                              ]
                            : undefined,
                          artifact: done && isReducedMotion ? REDUCED_MOTION_ARTIFACT : undefined,
                        }
                      : turn,
                  ),
                );
                if (done) {
                  setStatus("ready");
                  if (isReducedMotion) {
                    setActiveArtifact(REDUCED_MOTION_ARTIFACT);
                    setArtifactOpen(true);
                  }
                }
              }, idx * 38),
            );
          });
        }, 1450),
      );
    },
    [clearTimers, model, effort],
  );

  const handleSubmit = ({ text, files }: PromptInputMessage) => {
    runPrompt(text, files);
  };

  const renderThread = (compact = false) => (
    <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col", landing && artifactOpen && !compact && "md:hidden")}>
      <Conversation status={status}>
        {turns.length === 0 && landing ? (
          <ConversationEmptyState
            className="gap-2 px-3 py-5 [&>h2]:font-display max-sm:[&>h2]:text-xl [&>h2]:font-bold [&>h2]:tracking-tight"
            icon={<Shape name="soft-burst" className="size-12 text-[#8660eb]" />}
            title="What shall we design?"
          >
            <div className="grid w-full max-w-[21rem] gap-2">
              <Button
                variant="standard"
                className="justify-start bg-[#e9e1ff] text-[#37266d]"
                icon={<Icon name="palette" />}
                onClick={() => {
                  setTurns(INITIAL_TURNS);
                  setActiveArtifact(THEME_CARD_ARTIFACT);
                  if (compact) setSheetOpen(false);
                  setArtifactOpen(true);
                }}
              >
                Preview a theme card
              </Button>
              <Button variant="standard" className="justify-start bg-[#ccf5e6] text-[#004e3c]" icon={<Icon name="bolt" />} onClick={() => runPrompt("How does Expressive handle reduced motion?")}>
                Explore reduced motion
              </Button>
              <Button variant="standard" className="justify-start bg-[#ffdfeb] text-[#7e173e]" icon={<Icon name="terminal" />} onClick={() => runPrompt("Write a tool call that asks for approval")}>
                Try a tool approval
              </Button>
            </div>
          </ConversationEmptyState>
        ) : turns.length === 0 ? (
          <ConversationEmptyState
            icon={<Shape name="soft-burst" className="size-12 text-tertiary" />}
            title="What shall we design?"
            description="Try a starter prompt, speak with the voice orb, or type anything to see simulated streaming."
          >
            <ConversationStarters>
              <ConversationStarter
                title="Reduced motion in springs"
                description="Inspect CSS fallbacks and ShimmerText"
                icon={<Icon name="bolt" className="size-5 text-tertiary" />}
                onClick={() => runPrompt("How does Expressive handle reduced motion?")}
              />
              <ConversationStarter
                title="Tool approval flow"
                description="Trigger a human-in-the-loop tool call"
                icon={<Icon name="terminal" className="size-5 text-tertiary" />}
                onClick={() => runPrompt("Write a tool call that asks for approval")}
              />
            </ConversationStarters>
          </ConversationEmptyState>
        ) : (
          <ConversationContent className={compact ? "gap-6 px-3 pt-4 pb-12" : undefined}>
            {turns.map((turn) => (
              <Message key={turn.id} from={turn.from} streaming={turn.streaming}>
                {turn.from === "assistant" && <MessageAvatar />}
                {turn.reasoning && (
                  <Reasoning streaming={turn.reasoning.streaming} duration={turn.reasoning.duration}>
                    <ReasoningTrigger />
                    <ReasoningContent>{turn.reasoning.text}</ReasoningContent>
                  </Reasoning>
                )}
                {turn.plan && (
                  <Plan
                    streaming={turn.plan.streaming}
                    completed={turn.plan.steps.filter((s) => s.status === "done").length}
                    total={turn.plan.steps.length}
                    defaultOpen={!compact}
                  >
                    <PlanTrigger title={turn.plan.title} />
                    <PlanList>
                      {turn.plan.steps.map((step) => (
                        <PlanStep key={step.title} status={step.status} title={step.title} description={step.description} />
                      ))}
                    </PlanList>
                  </Plan>
                )}
                {turn.tool && (
                  <ToolCall state={turn.tool.state} defaultOpen={turn.tool.state === "awaiting-approval"}>
                    <ToolCallTrigger
                      name={turn.tool.name}
                      summary={turn.tool.summary}
                      duration={turn.tool.duration}
                    />
                    <ToolCallContent>
                      <ToolCallSection label="Input" value={turn.tool.input} />
                      {turn.tool.output && <ToolCallSection label="Output" value={turn.tool.output} />}
                    </ToolCallContent>
                    <ToolCallApproval
                      message={turn.tool.approvalMessage}
                      onApprove={() => handleToolApprove(turn.id)}
                      onDeny={() => handleToolDeny(turn.id)}
                    />
                  </ToolCall>
                )}
                {(turn.text || turn.streaming) && (
                  <MessageContent>
                    <p>
                      {turn.text}
                      {turn.sources?.map((src) => (
                        <InlineCitation
                          key={src.index}
                          index={src.index}
                          href={src.href}
                          title={src.title}
                          excerpt={src.excerpt}
                        />
                      ))}
                    </p>
                    {turn.files && turn.files.length > 0 && (
                      <p className="mt-1 text-body-small text-on-surface-variant">Attached: {turn.files.join(", ")}</p>
                    )}
                  </MessageContent>
                )}
                {turn.artifact && (
                  <ArtifactCard
                    title={turn.artifact.title}
                    subtitle={turn.artifact.subtitle}
                    language={turn.artifact.language}
                    active={artifactOpen && activeArtifact?.id === turn.artifact.id}
                    onClick={() => {
                      setActiveArtifact(turn.artifact!);
                      setArtifactOpen(true);
                    }}
                  />
                )}
                {turn.sources && turn.sources.length > 0 && (
                  <Sources count={turn.sources.length}>
                    <SourcesTrigger />
                    <SourcesList>
                      {turn.sources.map((src) => (
                        <SourceItem
                          key={src.index}
                          index={src.index}
                          href={src.href}
                          title={src.title}
                          excerpt={src.excerpt}
                          onClick={stay}
                        />
                      ))}
                    </SourcesList>
                  </Sources>
                )}
                {turn.from === "assistant" && !turn.streaming && turn.text && (
                  <MessageActions reveal="always">
                    <MessageCopyAction text={turn.text} />
                    <MessageAction label="Regenerate" onClick={() => runPrompt("Summarize the AI component tokens")}>
                      <Icon name="redo" className="size-4" />
                    </MessageAction>
                  </MessageActions>
                )}
              </Message>
            ))}
          </ConversationContent>
        )}
        <ConversationScrollButton />
      </Conversation>

      <div className={compact ? "px-3 pb-3" : "mx-auto w-full max-w-3xl px-4 pb-4"}>
        <PromptInput
          value={draft}
          onValueChange={setDraft}
          onSubmit={handleSubmit}
          status={status}
          onStop={stopStream}
          accept="image/*,.txt,.md,.json"
        >
          <PromptInputAttachments />
          {!compact && turns.length > 0 && status === "ready" && (
            <PromptSuggestions>
              {FOLLOW_UP_SUGGESTIONS.map((item) => (
                <PromptSuggestion key={item} suggestion={item} onSelect={(s) => runPrompt(s)} />
              ))}
            </PromptSuggestions>
          )}
          <PromptInputTextarea placeholder={landing ? "Ask about Expressive…" : "Ask about Expressive tokens, motion, or components…"} />
          <PromptInputToolbar>
            <PromptInputTools>
              <PromptInputAttachButton />
              {!compact && <ModelSelector className={landing ? "max-[400px]:[&_.truncate_.truncate]:sr-only" : undefined} models={AI_MODELS} value={model} effort={effort} onEffortChange={setEffort} onValueChange={(next) => next && setModel(next)} />}
            </PromptInputTools>
            <div className="flex items-center gap-1.5">
              <VoiceInput
                state={voiceState}
                level={voiceLevel}
                onStart={handleVoiceStart}
                onStop={handleVoiceStop}
              />
              <PromptInputSubmit />
            </div>
          </PromptInputToolbar>
        </PromptInput>
      </div>
    </div>
  );

  return (
    <TooltipProvider>
      <div ref={root} className={landing
        ? "flex flex-col overflow-hidden rounded-[1.85rem] bg-surface-container-lowest dark:bg-surface [&_[data-slot=prompt-input]]:bg-on-surface/4 [&_[data-slot=prompt-input]]:shadow-none"
        : "flex flex-col overflow-hidden rounded-shape-extra-large border border-outline-variant/60 bg-surface shadow-elevation-1"
      }>
        {/* Workspace bar */}
        <div className={landing
          ? "flex flex-wrap items-center justify-between gap-2 border-b border-on-surface/10 px-4 py-3"
          : "flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/60 bg-surface-container-low px-4 py-2.5"
        }>
          <div className="flex items-center gap-2.5">
            <Shape name="soft-burst" className="size-5 text-tertiary" />
            <span className="text-title-small text-on-surface">Expressive Assistant</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(!landing || turns.length > 0) && (
              <Button
                size="xs"
                variant="text"
                icon={<Icon name="add" />}
                onClick={() => {
                  stopStream();
                  setTurns([]);
                  if (landing) setActiveArtifact(null);
                  setArtifactOpen(false);
                }}
              >
                New chat
              </Button>
            )}
            {activeArtifact && (
              <Button
                size="xs"
                variant="tonal"
                onClick={() => setArtifactOpen((v) => !v)}
              >
                {artifactOpen ? "Hide artifact" : "Show artifact"}
              </Button>
            )}
            <SideSheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SideSheetTrigger render={landing
                ? <Button size="icon-xs" variant="standard" aria-label="Try in side sheet" />
                : <Button size="xs" variant="outlined" />
              }>
                {landing ? <Icon name="arrow" className="-rotate-45" /> : "Try in side sheet"}
              </SideSheetTrigger>
              <SideSheetContent>
                <SideSheetHeader
                  action={
                    <SideSheetClose
                      render={
                        <Button aria-label="Close assistant sheet" size="icon-xs" variant="standard">
                          <Icon name="close" />
                        </Button>
                      }
                    />
                  }
                >
                  <SideSheetTitle>Assistant</SideSheetTitle>
                </SideSheetHeader>
                <SideSheetBody className="flex flex-col p-0">{renderThread(true)}</SideSheetBody>
              </SideSheetContent>
            </SideSheet>
          </div>
        </div>

        {/* Full-page assistant + docked Artifact panel */}
        <div className={cn("flex min-h-0 w-full", landing ? "h-[30rem]" : "h-[42rem]")}>
          {renderThread(false)}
          {activeArtifact && (
            <Artifact
              open={artifactOpen}
              onOpenChange={setArtifactOpen}
              title={activeArtifact.title}
              subtitle={activeArtifact.subtitle}
              language={activeArtifact.language}
              code={activeArtifact.code}
              width={landing ? "100%" : "25rem"}
              className="relative rounded-none border-y-0 border-e-0 shadow-none"
              preview={<ArtifactPreviewCard artifact={activeArtifact} />}
            />
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}
