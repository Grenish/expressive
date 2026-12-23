"use client";

import * as React from "react";
import { MicrophoneIcon, PauseIcon, PlayIcon, StopIcon, WaveformIcon } from "@phosphor-icons/react/ssr";
import { Icon } from "@/components/icons";
import Link from "next/link";
import type { ManifestItem } from "@expressive/manifest";
import { CopyButton } from "@/components/copy-button";
import { BLOCKS, type BlockMeta } from "@/lib/blocks";
import { titles } from "@/lib/site";
import { Button } from "@/registry/components/button";
import { Select } from "@/registry/components/select";
import { ChainOfThought, type ChainOfThoughtStep, type ChainOfThoughtVariant } from "@/registry/components/chain-of-thought";
import { VoiceOrb, useVoiceSession } from "@/registry/components/voice-orb";
import { AgentSwarm, type SwarmAgent } from "@/registry/components/agent-swarm";
import { ContextMeter, contextBudget } from "@/registry/components/context-meter";
import { GenerativeDiff, type DiffToken } from "@/registry/components/generative-diff";
import { Checkpoint } from "@/registry/components/checkpoint";
import { ConversationBranch, type BranchMessage } from "@/registry/components/conversation-branch";
import { ModelArena } from "@/registry/components/model-arena";
import { InlineAssistant } from "@/registry/components/inline-assistant";
import { AiMemory, type MemoryEntry } from "@/registry/components/ai-memory";
import { LiveTranscript } from "@/registry/components/live-transcript";
import { ImageGeneration, type ImageGenerationStatus } from "@/registry/components/image-generation";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";

function Studio({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex w-full max-w-xl flex-col gap-4">{children}</div>;
}

function Options<T extends string>({ values, value, change }: { values: readonly T[]; value: T; change: (value: T) => void }) {
  return (
    <div className="flex flex-wrap justify-center gap-1">
      {values.map((option) => (
        <Button key={option} size="xs" className="capitalize" aria-pressed={value === option}
          variant={option === value ? "filled" : "tonal"} onClick={() => change(option)}>{option}</Button>
      ))}
    </div>
  );
}

type Lookup<T> = { status: "running" } | { status: "done"; result: T; durationMs: number } | { status: "error" };

// Both rows run independently so a failed request can be retried on its own.
function useLookup<T>(url: string, read: (data: unknown) => T) {
  const [attempt, retry] = React.useReducer((value: number) => value + 1, 0);
  const [lookup, setLookup] = React.useState<Lookup<T>>({ status: "running" });
  React.useEffect(() => {
    const controller = new AbortController();
    const started = performance.now();
    setLookup({ status: "running" });
    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error("Unavailable");
        const result = read(await response.json());
        if (!controller.signal.aborted) setLookup({ status: "done", result, durationMs: performance.now() - started });
      } catch {
        if (!controller.signal.aborted) setLookup({ status: "error" });
      }
    }
    void load();
    return () => controller.abort();
  }, [url, read, attempt]);
  return { ...lookup, retry };
}

function readUsage(data: unknown) {
  if (!data || typeof data !== "object" || !("code" in data) || typeof data.code !== "string") throw new Error("Missing example");
  return data.code;
}

function BlockActivity({ block, variant }: { block: BlockMeta; variant: ChainOfThoughtVariant }) {
  const readComponents = React.useCallback((data: unknown) => {
    if (!Array.isArray(data)) throw new Error("Missing registry");
    const items = new Map<string, ManifestItem>(data.map((item) => [item.name, item]));
    const entry = items.get(block.slug);
    if (!entry) throw new Error("Unknown block");
    return (entry.registryDependencies ?? []).flatMap((name) => {
      const item = items.get(name);
      if (!item) throw new Error("Missing dependency");
      if (item.type !== "component" || item.internal) return [];
      return [{
        href: `/docs/components/${name}`, title: titles[name] ?? name, domain: "Expressive", excerpt: item.description,
      }];
    });
  }, [block]);
  const components = useLookup("/r/index.json", readComponents);
  const usage = useLookup(`/blocks/source/usage/${block.slug}.tsx`, readUsage);
  const steps: ChainOfThoughtStep[] = [
    {
      id: "block", kind: "search", label: `Found ${block.title}`,
      detail: <div className="space-y-2">
        <p>{block.description}</p>
        <Link className="focus-ring inline-flex items-center gap-1 text-label-medium text-primary hover:underline" href={`/blocks/${block.slug}`}>
          Open block <Icon name="arrow" className="size-3.5" />
        </Link>
      </div>,
    },
    {
      id: "components", kind: "read", status: components.status,
      label: components.status === "done" ? `Checked ${components.result.length} component dependencies`
        : components.status === "running" ? "Checking dependencies" : "Check dependencies",
      ...(components.status === "done" && { sources: components.result, durationMs: components.durationMs }),
      summary: components.status === "error" ? "Couldn’t reach the component registry." : undefined,
    },
    {
      id: "usage", kind: "tool", status: usage.status,
      label: usage.status === "done" ? "Loaded usage example" : usage.status === "running" ? "Loading example" : "Load example",
      summary: usage.status === "error" ? "Couldn’t load the usage example." : undefined,
      ...(usage.status === "done" && {
        durationMs: usage.durationMs,
        detail: <div className="flex items-start gap-2">
          <pre tabIndex={0} aria-label="Usage example" className="focus-ring min-w-0 flex-1 overflow-x-auto font-mono whitespace-pre">{usage.result}</pre>
          <CopyButton value={usage.result} label="Copy usage example" />
        </div>,
      }),
    },
  ];
  const command = `npx @grenishrai/expressive add ${block.slug}`;
  return (
    <>
      <ChainOfThought steps={steps} variant={variant} title="Activity"
        onRetry={({ id }) => id === "components" ? components.retry() : usage.retry()} />
      <div className="flex items-center gap-2 rounded-shape-medium bg-surface-container-low py-2 ps-3 pe-2">
        <Icon name="terminal" className="hidden size-4 shrink-0 text-on-surface-variant sm:block" />
        <code className="min-w-0 flex-1 font-mono text-body-small wrap-anywhere">{command}</code>
        <CopyButton value={command} label="Copy install command" />
      </div>
    </>
  );
}

function ChainOfThoughtDemo() {
  const [block, setBlock] = React.useState(() => BLOCKS.find((item) => item.slug === "voice-assistant")!);
  const [variant, setVariant] = React.useState<ChainOfThoughtVariant>("timeline");
  return (
    <Studio>
      <div className="flex flex-col gap-3 rounded-shape-large bg-surface-container-lowest p-4 text-on-surface sm:p-5">
        <label className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/60 pb-3 text-title-medium">
          Install a block
          <select aria-label="Choose a block" value={block.slug}
            className="focus-ring h-9 max-w-full cursor-pointer rounded-shape-small border border-outline-variant/60 bg-surface-container-lowest px-2 text-label-large"
            onChange={(e) => setBlock(BLOCKS.find((item) => item.slug === e.target.value)!)}>
            {BLOCKS.map((item) => <option key={item.slug} value={item.slug}>{item.title}</option>)}
          </select>
        </label>
        <BlockActivity key={block.slug} block={block} variant={variant} />
      </div>
      <div role="group" aria-label="Activity layout">
        <Options<ChainOfThoughtVariant> values={["timeline", "compact", "cards", "focus"]} value={variant} change={setVariant} />
      </div>
    </Studio>
  );
}

const voiceStates = ["idle", "connecting", "listening", "thinking", "talking"] as const;

const orbColors = {
  Blue: "#638aff", Violet: "#b46bff", Rose: "#ff599b", Amber: "#ff9745", Mint: "#25dcb3",
};

function VoiceOrbDemo() {
  const [color, setColor] = React.useState(orbColors.Blue);
  const [variant, setVariant] = React.useState<"ribbon" | "fog">("ribbon");
  const custom = !Object.values(orbColors).includes(color);
  const [preview, previewState] = React.useState<(typeof voiceStates)[number]>("idle");
  const [paused, pause] = React.useState(false);
  const reduced = useReducedMotion();
  const picker = React.useRef<HTMLInputElement>(null);
  const { state, error, analyser, start, stop } = useVoiceSession();
  const live = state !== "idle";
  const shown = live ? (state === "speaking" ? "talking" : state) : preview;
  function play(file?: File) {
    previewState("idle");
    pause(false);
    void start(file);
  }
  const control = "focus-ring inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-label-large";
  return (
    <Studio>
      <div className="relative flex flex-col items-center overflow-hidden rounded-[2rem] bg-[#0a0b10] px-3 pt-3 pb-5 text-white"
        style={{ "--fog": color } as React.CSSProperties}>
        <div role="group" aria-label="Orb color" className="absolute top-4 left-4 z-10 flex h-9 items-center">
          {Object.entries(orbColors).map(([name, value]) => (
            <button key={name} type="button" aria-label={name} title={name} aria-pressed={color === value}
              className="focus-ring grid size-7 cursor-pointer place-items-center rounded-full sm:size-8" onClick={() => setColor(value)}>
              <span className="size-4 rounded-full outline-offset-3" style={{ background: value, outline: color === value ? "1.5px solid white" : undefined }} />
            </button>
          ))}
          <label className="relative grid size-7 place-items-center rounded-full focus-within:outline sm:size-8" title="Custom color">
            <span className="size-4 rounded-full outline-offset-3"
              style={{ background: custom ? color : "conic-gradient(#ff6489, #ffc65c, #5af5bf, #6093ff, #c375ff, #ff6489)", outline: custom ? "1.5px solid white" : undefined }} />
            <input type="color" aria-label="Custom color" value={color} onChange={(event) => setColor(event.target.value)}
              className="absolute inset-0 size-full cursor-pointer opacity-0" />
          </label>
        </div>
        {!reduced && <button type="button" className="focus-ring absolute top-4 right-4 z-10 grid size-9 cursor-pointer place-items-center rounded-full bg-white/8 hover:bg-white/15"
          aria-label={paused ? "Resume animation" : "Pause animation"} onClick={() => pause(!paused)}>
          {paused ? <PlayIcon size={16} weight="fill" /> : <PauseIcon size={16} weight="fill" />}
        </button>}
        <VoiceOrb variant={variant} color={color} state={shown} analyser={analyser} motion={paused ? "none" : undefined} className="mt-5 -mb-3 w-[23rem]" />
        <div role="group" aria-label="Orb style" className="mb-3 flex rounded-full bg-white/10 p-1">
          {(["ribbon", "fog"] as const).map((style) => (
            <button key={style} type="button" aria-pressed={variant === style} onClick={() => setVariant(style)}
              className="focus-ring h-8 cursor-pointer rounded-full px-4 text-label-large capitalize text-white/75 aria-pressed:bg-white aria-pressed:text-black">
              {style}
            </button>
          ))}
        </div>
        <div aria-label="Preview voice states" role="group" className="flex max-w-full flex-wrap justify-center gap-1">
          {voiceStates.map((name) => (
            <button key={name} type="button" aria-pressed={shown === name} disabled={live}
              className="focus-ring h-9 cursor-pointer rounded-full px-3 text-label-medium text-white/70 hover:bg-white/5 disabled:cursor-default aria-pressed:bg-[color-mix(in_srgb,var(--fog)_22%,#171820)] aria-pressed:text-white"
              onClick={() => { if (error) stop(); previewState(name); pause(false); }}>
              {name.charAt(0).toUpperCase() + name.slice(1)}
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {live ? <button type="button" className={control + " bg-[color-mix(in_srgb,var(--fog)_32%,white)] text-[#0a0b10]"} onClick={() => stop()}>
            <StopIcon weight="fill" />{state === "connecting" ? "Cancel" : "Stop"}</button> : <>
            <button type="button" className={control + " bg-[color-mix(in_srgb,var(--fog)_32%,white)] text-[#0a0b10] hover:bg-white"} onClick={() => play()}><MicrophoneIcon size={18} weight="bold" />Use mic</button>
            <button type="button" className={control + " bg-white/10 hover:bg-white/20"} onClick={() => picker.current?.click()}><WaveformIcon size={19} />Open audio</button>
          </>}
        </div>
        <input hidden ref={picker} type="file" accept="audio/*" aria-label="Audio file" onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) play(file);
        }} />
        <p role="status" className="mt-3 text-center text-body-small text-white/65">
          {error || (state === "connecting" ? "Connecting…" : state === "listening" ? "Listening… Audio stays on this device."
            : state === "speaking" ? "Playing audio on this device." : preview !== "idle" ? "State preview · Microphone off"
            : reduced || paused ? "Audio stays on your device."
            : variant === "ribbon" ? "Move to tilt the ribbon. Tap to send a ripple."
            : "Move through the fog to stir it. Tap to scatter it.")}
        </p>
      </div>
    </Studio>
  );
}

const attachments = [
  { label: "product-brief.md", text: "We’re launching guest checkout on mobile and desktop. Customers can now buy without creating an account. Existing customers can still sign in to use saved addresses. The feature rolls out to all stores on Monday." },
  { label: "style-guide.txt", text: "Use a conversational tone. Lead with the customer benefit. Avoid superlatives and technical jargon. Keep the announcement under 80 words. End with one action the reader can take." },
];
function ContextDemo() {
  const [files, setFiles] = React.useState(attachments);
  const [prompt, setPrompt] = React.useState("Write a launch email for our new checkout.");
  const [capacity, setCapacity] = React.useState(256);
  const [message, notify] = React.useState("");
  const input = React.useRef<HTMLInputElement>(null);
  const source = files.map((file) => `# ${file.label}\n${file.text}\n\n`);
  const budget = {
    reserve: 96, capacity,
    segments: [
      { label: "Prompt", tokens: Math.ceil(prompt.length / 4) },
      ...files.map((file, index) => ({
        label: file.label, tokens: Math.ceil(source[index]!.length / 4),
        onRemove: () => { setFiles(files.filter((_, i) => i !== index)); notify(""); },
      })),
    ],
  };
  const { overCapacity } = contextBudget(budget);
  return (
    <Studio>
      <div className="rounded-shape-extra-large border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-elevation-1">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <strong className="text-title-medium">Prompt builder</strong>
          <select aria-label="Token budget" value={capacity} onChange={(e) => { setCapacity(Number(e.target.value)); notify(""); }}
            className="focus-ring rounded-shape-small bg-surface-container-low p-2 text-label-medium">
            {[192, 256, 4096, 32000, 128000].map((n) => <option key={n} value={n}>{n.toLocaleString("en-US")} tokens</option>)}
          </select>
        </div>
        <textarea aria-label="Prompt" rows={3} value={prompt} onChange={(e) => { setPrompt(e.target.value); notify(""); }}
          className="focus-ring mb-1 w-full resize-y rounded-shape-medium bg-surface-container-low p-3 text-body-medium" />
        <ContextMeter defaultOpen {...budget} />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/50 pt-3">
          <input hidden type="file" accept=".txt,.md,.csv,.json" aria-label="Attach text file" ref={input}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              if (file.size > 1024 * 1024) return notify("Choose a text file under 1 MB.");
              try {
                const text = await file.text();
                setFiles((items) => [...items, { label: file.name, text }]);
                notify("");
              } catch { notify("Couldn’t read the file."); }
            }} />
          <Button size="xs" variant="tonal" onClick={() => input.current?.click()}><Icon name="add" className="size-4" />Attach</Button>
          <Button size="xs" disabled={overCapacity || !prompt.trim()} onClick={async () => {
            try { await navigator.clipboard.writeText(source.join("") + prompt); notify("Prompt and attached text copied."); }
            catch { notify("Clipboard access unavailable."); }
          }}><Icon name="copy" className="size-4" />Copy prompt</Button>
        </div>
        <p role="status" className="mt-3 text-body-small text-on-surface-variant">{message || (overCapacity ? "Remove a file or raise the budget to fit the reply." : "Estimated at 4 characters per token. Files stay local.")}</p>
      </div>
    </Studio>
  );
}

const checks = [
  { id: "types", name: "Type checker", task: "Check 12 changed files", meta: "8s", output: "All changed files passed strict type checking." },
  { id: "tests", name: "Test runner", task: "Run the checkout suite", meta: "24s", output: "42 tests passed, including the new guest checkout flow." },
  { id: "a11y", name: "Accessibility reviewer", task: "Audit the payment form", meta: "11s", output: "The expiry date input needs a visible label. See PaymentForm.tsx, line 83." },
];
function SwarmDemo() {
  const [runs, update] = React.useState<SwarmAgent["status"][]>(["done", "failed", "done"]);
  const running = runs.includes("running");
  React.useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => update((items) => items.map((item) => item === "running" ? "done" : item)), 2600);
    return () => window.clearTimeout(timer);
  }, [running]);
  function change(agent: SwarmAgent, status: SwarmAgent["status"]) {
    update((items) => items.map((item, i) => checks[i]?.id === agent.id ? status : item));
  }
  return (
    <Studio>
      <AgentSwarm coordinator="Review checkout changes" defaultExpanded="tests"
        onRetry={(a) => change(a, "running")} onCancel={(a) => change(a, "cancelled")}
        agents={checks.map(({ id, name, task, meta, output }, i) => {
          const status = runs[i]!;
          const detail = status === "done" ? output : status === "failed" ? "The test worker timed out before it returned results. Retry on a fresh worker."
            : status === "running" ? "Running checks on a fresh worker…" : "Stopped before completion.";
          return { id, name, task, meta: status === "done" ? meta : undefined, status, detail };
        })} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-body-small text-on-surface-variant">Sample run · PR #248</span>
        <Button size="xs" variant="tonal" disabled={running} onClick={() => update(checks.map(() => "running"))}><Icon name="redo" className="size-4" />Run all</Button>
      </div>
    </Studio>
  );
}

const routeFile = `import { stops } from "@/data/stops";

const WALKING_PACE = 80;

export interface Route {
  name: string;
  stops: string[];
  length: number;
}

function minutes(length: number) {
  return Math.round(length / WALKING_PACE);
}

export function getRoute(id: string) {
  const route = stops[id];
  return { ...route, duration: minutes(route.length) };
}

export function RouteCard({ route }: { route: Route }) {
  return (
    <article>
      <img src={\`/maps/\${route.name}.png\`} />
      <h2>{route.name}</h2>
      <p>{route.length} m</p>
    </article>
  );
}
`;

const revisions = {
  prose: {
    name: "Harbor walk intro",
    before: "The harbor walk is a very nice walk that you can do in around two hours. You can start here at the pier, and there is a cafe next to it.\n\nFollow the painted blue line along the water. It is quite windy in winter, so bring a jacket. The walk ends at the lighthouse, which is open on weekends.",
    after: "The harbor walk takes about two hours. Start at Old North Pier, and there is a cafe next to it.\n\nFollow the painted blue line along the water. It gets windy in winter, so bring a jacket. The walk ends at the lighthouse, which is open on weekends from 10 to 4.",
  },
  code: {
    name: "route-card.tsx",
    before: routeFile,
    after: routeFile
      .replace("const WALKING_PACE = 80;", "/** Meters per minute, with time to look around. */\nconst WALKING_PACE = 65;")
      .replace("  const route = stops[id];\n", "  const route = stops[id];\n  if (!route) return null;\n")
      .replace(".png`} />", ".png`} alt={`Map of ${route.name}`} />")
      .replace("{route.length} m<", "{(route.length / 1000).toFixed(1)} km<"),
  },
};

/** Load Shiki only when code is on screen, and color it the way the docs do. */
function useHighlight(active: boolean) {
  const [highlight, setHighlight] = React.useState<(code: string) => DiffToken[][]>();
  React.useEffect(() => {
    if (!active) return;
    let wanted = true;
    void Promise.all([
      import("shiki/core"), import("shiki/engine/javascript"), import("shiki/langs/tsx.mjs"),
      import("shiki/themes/github-light.mjs"), import("shiki/themes/github-dark.mjs"),
    ]).then(async ([{ createHighlighterCore }, { createJavaScriptRegexEngine }, tsx, light, dark]) => {
      const shiki = await createHighlighterCore({ langs: [tsx.default], themes: [light.default, dark.default], engine: createJavaScriptRegexEngine() });
      if (!wanted) return;
      setHighlight(() => (code: string) => shiki
        .codeToTokens(code, { lang: "tsx", themes: { light: "github-light", dark: "github-dark" }, defaultColor: false })
        .tokens.map((line) => line.map(({ content, htmlStyle }) => ({
          content, style: htmlStyle as React.CSSProperties, className: "text-(--shiki-light) dark:text-(--shiki-dark)",
        }))));
    });
    return () => { wanted = false; };
  }, [active]);
  return highlight;
}

function DiffDemo() {
  const [format, setFormat] = React.useState<"prose" | "code">("code");
  const { name, before, after } = revisions[format];
  const [written, setWritten] = React.useState(Infinity);
  const streaming = written < after.length;
  const highlight = useHighlight(format === "code");

  React.useEffect(() => {
    if (!streaming) return;
    const timer = window.setInterval(() => setWritten((now) => now + 9), 50);
    return () => window.clearInterval(timer);
  }, [streaming]);

  return (
    <Studio>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Options values={["code", "prose"] as const} value={format} change={(next) => { setFormat(next); setWritten(Infinity); }} />
        <Button size="xs" variant="text" disabled={streaming} onClick={() => setWritten(0)}>{streaming ? "Writing…" : "Replay the edit"}</Button>
      </div>
      <GenerativeDiff format={format} name={name} before={before} after={after.slice(0, written)} streaming={streaming} highlight={highlight} />
    </Studio>
  );
}

const opening: BranchMessage = {
  id: "root", speaker: "You", content: "Give the first stop a name.", replies: [
    { id: "a", speaker: "Guide", content: "The last ferry" },
    { id: "b", speaker: "Guide", content: "Where the sea begins", replies: [
      { id: "c", speaker: "You", content: "Make this the opening chapter." },
    ] },
  ],
};

function BranchDemo() {
  const [root, update] = React.useState(opening);
  const [selected, select] = React.useState("b");
  const [parent, fork] = React.useState<BranchMessage>();
  const [text, write] = React.useState("");
  const next = React.useRef(0);
  return (
    <Studio>
      <ConversationBranch root={root} selected={selected} onSelect={(m) => { select(m.id); fork(undefined); }}
        onFork={(m) => { select(m.id); fork(m); write(""); }} />
      {parent && (
        <form key={parent.id} className="space-y-2 rounded-shape-large bg-surface-container-low p-3" onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          const reply = { id: String(++next.current), speaker: "You", content: text.trim() };
          function append(m: BranchMessage): BranchMessage {
            return { ...m, replies: m.id === parent?.id ? [...(m.replies ?? []), reply] : m.replies?.map(append) };
          }
          update(append(root)); select(reply.id); fork(undefined);
        }}>
          <input autoFocus className="focus-ring w-full rounded-shape-small bg-surface p-3 text-body-medium" placeholder="Write an alternate reply"
            aria-label="Alternate reply" value={text} onChange={(e) => write(e.target.value)} />
          <Button size="xs" type="submit" disabled={!text.trim()}>Add branch</Button>
          <Button size="xs" variant="text" type="button" onClick={() => fork(undefined)}>Cancel</Button>
        </form>
      )}
    </Studio>
  );
}

const versions = [
  ["01", "First draft", "09:15", "Harbor walk", "The trail passes by the shore. Allow an hour."],
  ["02", "New opening", "09:31", "Walk the tide line", "From the pier, follow the blue markers past the old salt store."],
  ["03", "Audio edition", "10:04", "Listen for the bell", "Let the ferry bell fade before you head toward the lighthouse."],
].map(([id, title, time, heading, copy]) => ({
  id: id!, title: title!, time: time!, preview: <><p className="font-display text-headline-medium">{heading}</p><p className="mt-2 text-body-medium">{copy}</p></>,
}));

function CheckpointDemo() {
  const [current, restore] = React.useState("03");
  return (
    <Studio>
      <Checkpoint versions={versions} current={current} onRestore={(version) => restore(version.id)} />
      <p role="status" className="text-center text-body-small">Version {current} is current. Select another version to compare or restore.</p>
    </Studio>
  );
}

const initialPrompt = "Name a coastal walking guide";
function ArenaDemo() {
  const [prompt, set] = React.useState(initialPrompt);
  const [limit, stream] = React.useState<number | null>(null);
  const [winner, choose] = React.useState<string>();
  const [stopped, stop] = React.useState(false);
  const answers = prompt === initialPrompt ? [
    "The Salt Path. A short, memorable name that brings the sea air to mind.",
    "Between the Bells. A reference to the ferry at one end and the lighthouse at the other.",
  ] : [`I’d open with a question. “${prompt}” Then invite the reader to picture the first stop along the route.`,
    `Try a more direct title, “${prompt.replace(/[?.!]$/, "")}”. Pair it with a short field recording and a map of the coast.`];
  const length = Math.max(...answers.map((a) => a.length));
  React.useEffect(() => {
    if (limit === null || stopped) return;
    const timer = window.setTimeout(() => stream(limit + 4 >= length ? null : limit + 4), 75);
    return () => window.clearTimeout(timer);
  }, [limit, length, stopped]);
  return (
    <Studio>
      <ModelArena defaultPrompt={initialPrompt} winner={winner} onChoose={(item) => choose(item.id)}
        responses={answers.map((answer, i) => ({
          id: String(i), name: i ? "Cove" : "Atlas", content: answer.slice(0, limit ?? undefined),
          status: limit !== null && limit < answer.length ? (stopped ? "stopped" : "streaming") : "done",
        }))}
        onSend={(next) => { set(next); choose(undefined); stop(false); stream(0); }} onStop={() => stop(true)} />
      <p className="text-center text-body-small text-on-surface-variant">Two simulated models · Prompts stay on this page</p>
    </Studio>
  );
}

const passage = "I just wanted to let you know that we have moved the design review to Friday. please take a look at the mockups in advance of the meeting. Let me know if you have any questions.";
function InlineDemo() {
  const [text, apply] = React.useState(passage);
  return (
    <Studio>
      <div className="rounded-shape-extra-large border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-elevation-1">
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-outline-variant/50 pb-3">
          <strong className="text-title-medium">Team update</strong>
          <span className="text-label-medium text-on-surface-variant">{text.trim().split(/\s+/).filter(Boolean).length} words</span>
        </div>
        <InlineAssistant defaultOpen text={text} onApply={apply} onTextChange={apply} customInstruction={false}
          actions={["Shorten", "Bullet list", "Clean up"]} onRequest={(selection, instruction) => {
            if (instruction === "Shorten") return selection
              .replace(/I just wanted to let you know that we have/i, "We’ve")
              .replace(/Please take a look at/i, "Please review")
              .replace(/in advance of/gi, "before").replace(/in order to/gi, "to")
              .replace(/at this point in time/gi, "now").replace(/due to the fact that/gi, "because")
              .replace(/Let me know if you have any questions\./i, "Questions?")
              .replace(/\b(really|very|basically|actually|just) +/gi, "");
            if (instruction === "Bullet list") return selection.split(/(?<=[.!?])\s+|\n+/)
              .filter((line) => line.trim()).map((line) => "• " + line.trim().replace(/^[•*-]\s*/, "")).join("\n");
            return selection.replace(/[ \t]+/g, " ").replace(/ +([.!?,])/g, "$1")
              .replace(/(^|[.!?]\s+)([a-z])/g, (s) => s.toUpperCase()).replace(/\bi\b/g, "I");
          }} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-body-small text-on-surface-variant">Select text or use Ctrl / ⌘ + J. Edits run locally.</span>
        <Button size="xs" variant="outlined" disabled={text === passage} onClick={() => apply(passage)}>Reset</Button>
      </div>
    </Studio>
  );
}

const memory: MemoryEntry[] = [
  { id: "project", label: "Stack", value: "I use Next.js, TypeScript and Tailwind." },
  { id: "examples", label: "Examples", value: "Include a test for each code sample." },
  { id: "team", label: "Team", value: "I work on the billing team.", enabled: false },
];
function MemoryDemo() {
  const [entries, set] = React.useState(memory);
  const [copied, mark] = React.useState(false);
  const nextId = React.useRef(0);
  function update(items: MemoryEntry[]) { set(items); mark(false); }
  const instructions = entries.filter((e) => e.enabled !== false).map((entry) => entry.value).join("\n");
  return (
    <Studio>
      <AiMemory entries={entries} defaultOpen onSave={(next) => update(entries.map((item) => item.id === next.id ? next : item))}
        onAdd={(entry) => update([...entries, { ...entry, id: String(++nextId.current) }])}
        onToggle={(entry, enabled) => update(entries.map((item) => item.id === entry.id ? { ...item, enabled } : item))}
        onForget={(item) => update(entries.filter((entry) => entry.id !== item.id))} />
      <div className="rounded-shape-large bg-surface-container-high px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <span className="flex items-center gap-2 text-label-large"><Icon name="sparkle" className="size-4 text-primary" />Custom instructions</span>
          <Button size="xs" variant="text" disabled={!instructions} onClick={async () => {
            try { await navigator.clipboard.writeText(instructions); mark(true); }
            catch { mark(false); }
          }}><Icon name={copied ? "check" : "copy"} className="size-4" />{copied ? "Copied" : "Copy"}</Button>
        </div>
        <p aria-live="polite" className="mt-1 text-body-medium whitespace-pre-wrap wrap-anywhere">{instructions || "No memory included."}</p>
      </div>
    </Studio>
  );
}

const transcript = [
  ["Ari", "What’s the first sound you remember from this harbor?"],
  ["Sam", "The ferry bell. You can hear it all the way up the hill."],
  ["Ari", "Let’s start our walk there, just before sunrise."],
] as const;
let cursor = 0;
const turns = transcript.map(([speaker, phrase], i) => ({
  id: String(i), speaker, words: phrase.split(" ").map((text) => {
    const start = cursor;
    cursor += 0.22 + text.length * 0.045;
    return { text, start, end: cursor };
  }),
}));
const peaks = Array.from({ length: 72 }, (_, i) => 0.15 + Math.abs(Math.sin(i * 0.48) * Math.cos(i * 0.14)) * 0.85);
function TranscriptDemo() {
  const [time, seek] = React.useState(2);
  const [playing, play] = React.useState(false);
  React.useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => seek((t) => Math.min(t + 0.1, cursor)), 100);
    return () => window.clearInterval(timer);
  }, [playing]);
  React.useEffect(() => { if (time >= cursor) play(false); }, [time]);
  return (
    <Studio>
      <LiveTranscript turns={turns} time={time} duration={cursor} peaks={peaks} onSeek={seek} />
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button size="xs" onClick={() => { if (time >= cursor) seek(0); play(!playing); }}>{playing ? "Pause" : "Play transcript"}</Button>
        <Button size="xs" variant="tonal" onClick={() => seek(0)}>Restart</Button>
        <span className="text-body-small text-on-surface-variant">Simulated playback</span>
      </div>
    </Studio>
  );
}

/** One photo at any size and sharpness, standing in for what a model would send. */
const generationPhoto = (width: number, blur = 0) =>
  `https://images.unsplash.com/photo-1697438858951-b57b577db305?auto=format&fit=crop&w=${width}&h=${width * 1.25}&q=80${blur ? `&blur=${blur}` : ""}`;

const STEPS = 28;
/** What different APIs report while they work, in milliseconds from the start. */
const generationApis: Record<"steps" | "partials" | "final", { label: string; note: string; length: number; previews: Array<[at: number, width: number, blur: number]> }> = {
  steps: {
    label: "Steps",
    note: "Open diffusion models can report every step, with a small preview now and then.",
    length: 7500,
    previews: [[1100, 128, 220], [2200, 128, 130], [3300, 160, 75], [4400, 240, 40], [5500, 320, 18], [6600, 480, 0]],
  },
  partials: {
    label: "Partial images",
    note: "OpenAI streams up to three partial images and no percentage, so the frame shows the time.",
    length: 8000,
    previews: [[2200, 240, 110], [4300, 320, 45], [6300, 480, 14]],
  },
  final: { label: "Final image only", note: "Many APIs send nothing until the image is ready.", length: 5500, previews: [] },
};

function ImageGenerationDemo() {
  const [api, setApi] = React.useState<keyof typeof generationApis>("steps");
  const [status, setStatus] = React.useState<ImageGenerationStatus>("done");
  const [time, setTime] = React.useState(0);
  const { length, note, previews } = generationApis[api];
  const generating = status === "generating";

  React.useEffect(() => {
    if (!generating) return;
    const start = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now() - start;
      setTime(now);
      if (now >= length) setStatus("done");
    }, 100);
    return () => window.clearInterval(timer);
  }, [generating, length]);

  const run = () => { setTime(0); setStatus("generating"); };
  const latest = previews.filter(([at]) => time >= at).at(-1);
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-5">
      <ImageGeneration
        className="max-w-xs"
        aspectRatio="4:5"
        status={status}
        progress={api === "steps" ? Math.floor((time / length) * STEPS) / STEPS : undefined}
        previewSrc={latest && generationPhoto(latest[1], latest[2])}
        src={generationPhoto(800)}
        alt="Milky Way above a quiet rocky bay"
        error="This prompt was blocked. Try describing the scene another way."
        onCancel={() => setStatus("canceled")}
        onRetry={run}
        downloadName="rocky-bay.jpg"
      />
      <div className="flex flex-col items-center gap-3">
        <div role="group" aria-label="What the API reports" className="flex flex-wrap justify-center gap-1">
          {(Object.keys(generationApis) as Array<keyof typeof generationApis>).map((key) => (
            <Button key={key} size="xs" aria-pressed={api === key} variant={api === key ? "filled" : "tonal"} disabled={generating} onClick={() => setApi(key)}>
              {generationApis[key].label}
            </Button>
          ))}
        </div>
        <p className="min-h-10 max-w-xs text-center text-body-small text-balance text-on-surface-variant">{note}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button size="sm" disabled={generating} onClick={run}>{generating ? "Generating…" : "Generate"}</Button>
          <Button size="sm" variant="text" disabled={!generating} onClick={() => setStatus("error")}>Make it fail</Button>
        </div>
      </div>
    </div>
  );
}

export const aiPlaygrounds = {
  "voice-orb": VoiceOrbDemo,
  "chain-of-thought": ChainOfThoughtDemo,
  "context-meter": ContextDemo,
  "agent-swarm": SwarmDemo,
  "generative-diff": DiffDemo,
  "conversation-branch": BranchDemo,
  checkpoint: CheckpointDemo,
  "model-arena": ArenaDemo,
  "inline-assistant": InlineDemo,
  "ai-memory": MemoryDemo,
  "live-transcript": TranscriptDemo,
  "image-generation": ImageGenerationDemo,
};

type PlaygroundSlug = keyof typeof aiPlaygrounds;
const playgroundSlugs = Object.keys(aiPlaygrounds) as PlaygroundSlug[];

export function AiPlayground({ titles }: { titles: Record<string, string> }) {
  const container = React.useRef<HTMLDivElement>(null);
  const [slug, setSlug] = React.useState<PlaygroundSlug>("voice-orb");
  const Example = aiPlaygrounds[slug];
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div ref={container} className="flex flex-wrap items-center justify-between gap-2">
        <Select
          label="Choose an AI component"
          labelPlacement="outside"
          variant="pill"
          size="sm"
          className="w-56 max-w-full [&_[data-slot=select-label]]:sr-only [&_[data-slot=select-container]]:bg-primary-container [&_[data-slot=select-trigger]]:text-on-primary-container"
          items={playgroundSlugs.map((value) => ({ value, label: titles[value] }))}
          value={slug}
          onValueChange={(value) => { if (value != null) setSlug(value); }}
          portalContainer={container}
        />
        <Link href={`/docs/components/${slug}`} className="focus-ring rounded-shape-small text-label-large text-primary hover:underline">
          View {titles[slug]} <span aria-hidden>↗</span>
        </Link>
      </div>
      <Example />
    </div>
  );
}
