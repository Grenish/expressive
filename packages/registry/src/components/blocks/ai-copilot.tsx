"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import { AssistChip, InputChip } from "@/registry/components/chip";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
  type ChatStatus,
} from "@/registry/components/conversation";
import { Message, MessageActions, MessageAvatar, MessageContent, MessageCopyAction } from "@/registry/components/message";
import { ModelSelector, resolveModelEffort, type ModelOption } from "@/registry/components/model-selector";
import { Plan, PlanList, PlanStep, PlanTrigger, type PlanStepStatus } from "@/registry/components/plan";
import {
  PromptInput,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputToolbar,
  PromptInputTools,
  PromptSuggestion,
  PromptSuggestions,
} from "@/registry/components/prompt-input";
import { Reasoning, ReasoningContent, ReasoningTrigger } from "@/registry/components/reasoning";
import { Shape } from "@/registry/components/shape";
import {
  ToolCall,
  ToolCallApproval,
  ToolCallContent,
  ToolCallSection,
  ToolCallTrigger,
  type ToolCallState,
} from "@/registry/components/tool-call";
import { TooltipProvider } from "@/registry/components/tooltip";
import { cn } from "@/registry/lib/utils";

/*
 * AI Copilot block: a compact, embedded agentic assistant designed to dock
 * beside an app workspace, dashboard or inside a SideSheet. Pairs active file
 * context chips, an Ask / Agent mode switch, multi-step Plan progress and
 * human-in-the-loop ToolCall approvals with Expressive's compact composer.
 */

export type CopilotMode = "ask" | "agent";

export interface CopilotContextItem {
  id: string;
  label: string;
}

export interface CopilotTurn {
  id: string;
  from: "user" | "assistant";
  text: string;
  streaming?: boolean;
  reasoning?: { text: string; streaming?: boolean; duration?: number };
  plan?: {
    title: string;
    streaming?: boolean;
    steps: Array<{ title: string; status: PlanStepStatus }>;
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
}

export interface AiCopilotBlockProps {
  title?: string;
  models?: ModelOption[];
  defaultModel?: string;
  defaultMode?: CopilotMode;
  contextItems?: CopilotContextItem[];
  onRemoveContext?: (id: string) => void;
  onAddContext?: () => void;
  onSend?: (payload: { text: string; mode: CopilotMode; model: string; effort?: string; context: CopilotContextItem[] }) => void;
  onApproveTool?: (turnId: string) => void;
  onDenyTool?: (turnId: string) => void;
  onClose?: () => void;
  className?: string;
}

const tertiaryMark =
  "size-4 text-tertiary in-data-selected:text-on-secondary-container in-data-popup-open:text-on-secondary-container";
const primaryMark =
  "size-4 text-primary in-data-selected:text-on-secondary-container in-data-popup-open:text-on-secondary-container";
const secondaryMark =
  "size-4 text-secondary in-data-selected:text-on-secondary-container in-data-popup-open:text-on-secondary-container";

export const DEFAULT_COPILOT_MODELS: ModelOption[] = [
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

const DEFAULT_CONTEXT: CopilotContextItem[] = [
  { id: "ctx-1", label: "sign-in.tsx" },
  { id: "ctx-2", label: "tokens/colors.ts" },
];

const EXTRA_CONTEXT: CopilotContextItem[] = [
  { id: "ctx-3", label: "app/globals.css" },
  { id: "ctx-4", label: "button.tsx" },
];

const QUICK_PROMPTS = ["Audit contrast", "Write unit test", "Check focus order"];

const INITIAL_TURNS: CopilotTurn[] = [
  {
    id: "cop-u-1",
    from: "user",
    text: "Check the sign-in form for missing autocomplete attributes and patch any gaps.",
  },
  {
    id: "cop-a-1",
    from: "assistant",
    reasoning: {
      text: "Scanning sign-in.tsx inputs: email uses autoComplete=\"email\" and spellCheck={false}; password uses autoComplete=\"current-password\". Preparing non-destructive patch check.",
      streaming: false,
      duration: 2,
    },
    plan: {
      title: "Audit form accessibility",
      streaming: false,
      steps: [
        { title: "Verify input types & autocomplete", status: "done" },
        { title: "Confirm inline error announcements", status: "done" },
        { title: "Apply focus-first-error patch", status: "running" },
      ],
    },
    tool: {
      name: "apply_patch",
      summary: "sign-in.tsx · +4 / -1",
      state: "awaiting-approval",
      input: {
        file: "components/expressive/blocks/sign-in.tsx",
        changes: ["focus first invalid field on submit", "preserve paste on password field"],
      },
      approvalMessage: "Apply this patch to sign-in.tsx?",
    },
    text: "Found one improvement: move focus to the first invalid input on submit so keyboard and screen-reader users land directly on the error. Approve the patch above to apply it.",
  },
];

function FileIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-3.5">
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
    </svg>
  );
}

function PlusSmallIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4">
      <path d="M11 19v-6H5v-2h6V5h2v6h6v2h-6v6Z" />
    </svg>
  );
}

function ResetIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4">
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4.5">
      <path d="M6.4 19 5 17.6l5.6-5.6L5 6.4 6.4 5l5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6Z" />
    </svg>
  );
}

function SparkIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-3.5">
      <path d="M12 2 14.4 9.6 22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4Z" />
    </svg>
  );
}

export function AiCopilotBlock({
  title = "Workspace Copilot",
  models = DEFAULT_COPILOT_MODELS,
  defaultModel = "claude-opus-5-5",
  defaultMode = "agent",
  contextItems: controlledContext,
  onRemoveContext,
  onAddContext,
  onSend,
  onApproveTool,
  onDenyTool,
  onClose,
  className,
}: AiCopilotBlockProps) {
  const [turns, setTurns] = React.useState<CopilotTurn[]>(INITIAL_TURNS);
  const [status, setStatus] = React.useState<ChatStatus>("ready");
  const [mode, setMode] = React.useState<CopilotMode>(defaultMode);
  const [model, setModel] = React.useState<string>(defaultModel);
  const [effort, setEffort] = React.useState<string>();
  const [internalContext, setInternalContext] = React.useState<CopilotContextItem[]>(DEFAULT_CONTEXT);
  const [draft, setDraft] = React.useState("");

  const contextItems = controlledContext ?? internalContext;

  const timers = React.useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const clearTimers = React.useCallback(() => {
    for (const id of timers.current) clearTimeout(id);
    timers.current = [];
  }, []);

  React.useEffect(() => clearTimers, [clearTimers]);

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

  const handleRemoveContext = (id: string) => {
    if (onRemoveContext) {
      onRemoveContext(id);
    } else {
      setInternalContext((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const handleAddContext = () => {
    if (onAddContext) {
      onAddContext();
      return;
    }
    const pool = [...DEFAULT_CONTEXT, ...EXTRA_CONTEXT];
    const next = pool.find((candidate) => !internalContext.some((item) => item.id === candidate.id));
    if (next) setInternalContext((prev) => [...prev, next]);
  };

  const handleApprove = (turnId: string) => {
    onApproveTool?.(turnId);
    setTurns((prev) =>
      prev.map((turn) =>
        turn.id === turnId && turn.tool ? { ...turn, tool: { ...turn.tool, state: "running" } } : turn,
      ),
    );
    timers.current.push(
      setTimeout(() => {
        setTurns((prev) =>
          prev.map((turn) =>
            turn.id === turnId
              ? {
                  ...turn,
                  plan: turn.plan
                    ? { ...turn.plan, steps: turn.plan.steps.map((s) => ({ ...s, status: "done" as const })) }
                    : undefined,
                  tool: turn.tool
                    ? {
                        ...turn.tool,
                        state: "done",
                        duration: "118ms",
                        output: { status: "applied", testsPassed: true },
                      }
                    : undefined,
                }
              : turn,
          ),
        );
      }, 900),
    );
  };

  const handleDeny = (turnId: string) => {
    onDenyTool?.(turnId);
    setTurns((prev) =>
      prev.map((turn) =>
        turn.id === turnId
          ? {
              ...turn,
              plan: turn.plan
                ? {
                    ...turn.plan,
                    steps: turn.plan.steps.map((s) => (s.status === "running" ? { ...s, status: "skipped" as const } : s)),
                  }
                : undefined,
              tool: turn.tool ? { ...turn.tool, state: "denied" } : undefined,
            }
          : turn,
      ),
    );
  };

  const runPrompt = React.useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setDraft("");
      const activeModel = models.find((m) => m.id === model);
      const activeEffort = resolveModelEffort(activeModel, effort);
      onSend?.({ text: trimmed, mode, model, context: contextItems, ...(activeEffort && { effort: activeEffort }) });

      clearTimers();
      const uid = `cop-u-${Date.now()}`;
      const aid = `cop-a-${Date.now() + 1}`;
      const activeModelName = activeModel?.name ?? "Claude Opus 5.5";
      const fileList = contextItems.map((c) => c.label).join(", ") || "active workspace";

      const isAgent = mode === "agent";
      const reply = isAgent
        ? `Scanned ${fileList} with ${activeModelName}. Prepared a targeted update—approve the tool call above to run it against your working tree.`
        : `Checked ${fileList} with ${activeModelName}. All container pairs use matching on-colors and focus rings use :focus-visible via the focus-ring utility.`;

      const words = reply.split(" ");
      const userTurn: CopilotTurn = { id: uid, from: "user", text: trimmed };
      const assistantTurn: CopilotTurn = {
        id: aid,
        from: "assistant",
        text: "",
        streaming: true,
        reasoning: {
          text: `${activeModelName} inspecting ${fileList} in ${mode} mode…`,
          streaming: true,
        },
        ...(isAgent
          ? {
              plan: {
                title: trimmed.slice(0, 36),
                streaming: true,
                steps: [
                  { title: `Read ${contextItems[0]?.label ?? "workspace files"}`, status: "done" },
                  { title: "Draft minimal change", status: "running" },
                ],
              },
              tool: {
                name: "run_check",
                summary: contextItems[0]?.label ?? "workspace",
                state: "awaiting-approval",
                input: { target: contextItems.map((c) => c.label), task: trimmed },
                approvalMessage: "Run verification check on attached files?",
              },
            }
          : {}),
      };

      setTurns((prev) => [...prev, userTurn, assistantTurn]);
      setStatus("submitted");

      timers.current.push(setTimeout(() => setStatus("streaming"), 240));
      timers.current.push(
        setTimeout(() => {
          setTurns((prev) =>
            prev.map((turn) =>
              turn.id === aid
                ? {
                    ...turn,
                    reasoning: turn.reasoning ? { ...turn.reasoning, streaming: false, duration: 1 } : undefined,
                    plan: turn.plan ? { ...turn.plan, streaming: false } : undefined,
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
                    turn.id === aid ? { ...turn, text: words.slice(0, idx + 1).join(" "), streaming: !done } : turn,
                  ),
                );
                if (done) setStatus("ready");
              }, idx * 28),
            );
          });
        }, 900),
      );
    },
    [clearTimers, contextItems, mode, model, models, effort, onSend],
  );

  const canAddMore =
    Boolean(onAddContext) ||
    [...DEFAULT_CONTEXT, ...EXTRA_CONTEXT].some((c) => !internalContext.some((item) => item.id === c.id));

  return (
    <TooltipProvider>
      <aside
        data-slot="ai-copilot-block"
        aria-label={title}
        className={cn(
          "flex h-[40rem] w-full max-w-md flex-col overflow-hidden rounded-shape-extra-large border border-outline-variant/70 bg-surface text-on-surface shadow-elevation-1",
          className,
        )}
      >
        {/* Top bar */}
        <header className="flex items-center justify-between gap-2 border-b border-outline-variant/60 bg-surface-container-low px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="grid size-7 shrink-0 place-items-center rounded-shape-small bg-tertiary-container text-on-tertiary-container">
              <Shape name="flower" className="size-4" />
            </span>
            <span className="truncate text-title-small font-semibold text-on-surface">{title}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <ConnectedButtonGroup
              aria-label="Copilot mode"
              size="xs"
              value={[mode]}
              onValueChange={(next) => {
                const picked = next[0] as CopilotMode | undefined;
                if (picked) setMode(picked);
              }}
            >
              <ConnectedButton value="ask">Ask</ConnectedButton>
              <ConnectedButton value="agent">Agent</ConnectedButton>
            </ConnectedButtonGroup>

            <Button
              size="icon-xs"
              variant="standard"
              aria-label="Reset copilot thread"
              onClick={() => {
                stopStream();
                setTurns([]);
              }}
            >
              <ResetIcon />
            </Button>

            {onClose && (
              <Button size="icon-xs" variant="standard" aria-label="Close copilot" onClick={onClose}>
                <CloseIcon />
              </Button>
            )}
          </div>
        </header>

        {/* Attached workspace context strip */}
        <div
          role="group"
          aria-label="Attached context"
          className="flex flex-wrap items-center gap-1.5 border-b border-outline-variant/50 bg-surface-container-lowest px-3.5 py-2 dark:bg-surface-container-low/60"
        >
          <span className="me-1 font-mono text-[11px] uppercase tracking-[0.06em] text-on-surface-variant">Context</span>
          {contextItems.map((item) => (
            <InputChip
              key={item.id}
              icon={<FileIcon />}
              onRemove={() => handleRemoveContext(item.id)}
              className="h-7 text-label-medium"
            >
              {item.label}
            </InputChip>
          ))}
          {canAddMore && (
            <AssistChip icon={<PlusSmallIcon />} onClick={handleAddContext} className="h-7 px-2.5 text-label-medium">
              Add file
            </AssistChip>
          )}
        </div>

        {/* Agentic conversation stream */}
        <Conversation status={status}>
          {turns.length === 0 ? (
            <ConversationEmptyState
              icon={<Shape name="flower" className="size-10 text-tertiary" />}
              title="Ready to assist"
              description="Ask about the attached files or switch to Agent mode to plan and apply edits."
            />
          ) : (
            <ConversationContent className="gap-5 px-3.5 pt-4 pb-10">
              {turns.map((turn) => (
                <Message key={turn.id} from={turn.from} streaming={turn.streaming}>
                  {turn.from === "assistant" && <MessageAvatar size="xs" fallback={<SparkIcon />} />}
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
                      defaultOpen
                    >
                      <PlanTrigger title={turn.plan.title} />
                      <PlanList>
                        {turn.plan.steps.map((step) => (
                          <PlanStep key={step.title} status={step.status} title={step.title} />
                        ))}
                      </PlanList>
                    </Plan>
                  )}
                  {turn.tool && (
                    <ToolCall state={turn.tool.state} defaultOpen={turn.tool.state === "awaiting-approval"}>
                      <ToolCallTrigger name={turn.tool.name} summary={turn.tool.summary} duration={turn.tool.duration} />
                      <ToolCallContent>
                        <ToolCallSection label="Input" value={turn.tool.input} />
                        {turn.tool.output && <ToolCallSection label="Output" value={turn.tool.output} />}
                      </ToolCallContent>
                      <ToolCallApproval
                        message={turn.tool.approvalMessage}
                        onApprove={() => handleApprove(turn.id)}
                        onDeny={() => handleDeny(turn.id)}
                      />
                    </ToolCall>
                  )}
                  {(turn.text || turn.streaming) && (
                    <MessageContent>
                      <p>{turn.text}</p>
                    </MessageContent>
                  )}
                  {turn.from === "assistant" && !turn.streaming && turn.text && (
                    <MessageActions reveal="always">
                      <MessageCopyAction text={turn.text} />
                    </MessageActions>
                  )}
                </Message>
              ))}
            </ConversationContent>
          )}
          <ConversationScrollButton />
        </Conversation>

        {/* Compact composer */}
        <div className="border-t border-outline-variant/50 bg-surface-container-low/50 p-3">
          <PromptInput
            value={draft}
            onValueChange={setDraft}
            onSubmit={({ text }) => runPrompt(text)}
            status={status}
            onStop={stopStream}
          >
            {status === "ready" && (
              <PromptSuggestions>
                {QUICK_PROMPTS.map((item) => (
                  <PromptSuggestion key={item} suggestion={item} onSelect={runPrompt} />
                ))}
              </PromptSuggestions>
            )}
            <PromptInputTextarea
              maxRows={4}
              placeholder={mode === "agent" ? "Describe a change to apply…" : "Ask about attached context…"}
            />
            <PromptInputToolbar>
              <PromptInputTools>
                <ModelSelector models={models} value={model} onValueChange={(next) => next && setModel(next)} effort={effort} onEffortChange={setEffort} />
              </PromptInputTools>
              <PromptInputSubmit />
            </PromptInputToolbar>
          </PromptInput>
        </div>
      </aside>
    </TooltipProvider>
  );
}
