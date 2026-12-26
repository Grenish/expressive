import type { PostHog } from "posthog-js";
import type { PackageManager } from "@/lib/package-managers";

/*
 * What people do on the site, sent to PostHog without cookies, browser storage or anything that
 * identifies them. Vercel Analytics counts visits next to it (see components/analytics.tsx).
 *
 * Off unless NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN and NEXT_PUBLIC_POSTHOG_HOST are set at build time.
 * They're only set for production on Vercel, so local, preview and forked sites send nothing.
 * The PostHog project needs "Cookieless tracking" on, or it silently drops every event.
 */

/** Every event the site sends, with its properties. PostHog adds the page to each one. */
interface Events {
  $pageview: undefined;
  /** A command that installs something: `init` or `add`, from either CLI. */
  install_command_copied: CommandInfo & CopyMethod;
  /** Any other CLI command, such as `theme` or `doctor`. */
  cli_command_copied: CommandInfo & CopyMethod;
  /** Source or usage code. `block` and `file` are set in the block viewer; elsewhere the page says what it was. */
  code_copied: CopySource & CopyMethod;
  /** "Copy as Markdown", usually on its way to an AI chat. */
  page_markdown_copied: { path: string };
  /**
   * A search someone stopped typing. Pagefind also matches parts of words, so it rarely finds nothing: a query
   * nobody opens a result for, or with an odd `best_match`, is something people want and can't find.
   */
  docs_searched: { query: string; results: number; best_match?: string };
  search_result_opened: { query: string; url: string; position: number };
  /** Scrolled or jumped from a full-screen shader to its docs. */
  shader_docs_viewed: { shader: string };
}

export interface CommandInfo {
  tool: "expressive" | "shadcn";
  package_manager: PackageManager;
  action: string;
  /** What `add` installs. */
  items: string[];
  /** Set when it installs exactly one thing, because lists are awkward to chart. */
  item?: string;
}

export interface CopySource {
  block?: string;
  file?: string;
}

interface CopyMethod {
  method: "button" | "selection";
}

/** Our own path for events, rewritten to PostHog in next.config.ts so blockers don't drop them. */
export const EVENTS_PATH = "/xp";

const TOKEN = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const OPT_OUT_KEY = "expressive-analytics";

let optedOut: boolean | undefined;

/**
 * Whether this browser asked not to be counted, by opening any page with `?analytics=off` once
 * (`?analytics=on` undoes it). Keeps our own visits out of the numbers.
 */
export function isOptedOut() {
  if (optedOut !== undefined) return optedOut;
  const choice = new URLSearchParams(window.location.search).get("analytics");
  optedOut = choice === "off";
  try {
    if (choice === "off") localStorage.setItem(OPT_OUT_KEY, "off");
    else if (choice === "on") localStorage.removeItem(OPT_OUT_KEY);
    else optedOut = localStorage.getItem(OPT_OUT_KEY) === "off";
  } catch {}
  return optedOut;
}

interface Queued {
  event: string;
  properties: Record<string, unknown>;
  timestamp: Date;
}

let client: PostHog | undefined;
/** Holds events until PostHog has loaded; `null` once it's clear that it won't. */
let queue: Queued[] | null = TOKEN ? [] : null;
let started = false;

export function track<Name extends keyof Events>(
  event: Name,
  ...[properties]: Events[Name] extends undefined ? [] : [Events[Name]]
) {
  if (client) client.capture(event, properties);
  // The page can change before PostHog loads, so note where and when this happened.
  else queue?.push({ event, properties: { ...properties, $current_url: location.href, $pathname: location.pathname }, timestamp: new Date() });
}

/** Loads PostHog once the page is idle, so it never competes with first paint or an animation. */
export function startAnalytics() {
  if (started || !TOKEN) return;
  started = true;
  if (isOptedOut()) {
    queue = null;
    return;
  }
  document.addEventListener("copy", onCopy);
  const load = async () => {
    try {
      // The slim build is under half the size; it leaves out recordings, surveys and flags, which we don't use.
      const { default: posthog } = await import("posthog-js/dist/module.slim");
      posthog.init(TOKEN, {
        api_host: EVENTS_PATH,
        // Without the trailing slash, which Next would redirect.
        rewriteRequestPath: (url) => {
          url.pathname = url.pathname.replace(/\/$/, "");
          return url;
        },
        defaults: "2026-08-30",
        cookieless_mode: "always",
        person_profiles: "never",
        // Only the events above, plus pageviews (sent on navigation) and the time spent on each page.
        autocapture: false,
        rageclick: false,
        capture_pageview: false,
        capture_pageleave: true,
        capture_performance: false,
        disable_session_recording: true,
        disable_surveys: true,
        advanced_disable_flags: true,
        disable_external_dependency_loading: true,
      });
      client = posthog as unknown as PostHog;
      for (const { event, properties, timestamp } of queue ?? []) client.capture(event, properties, { timestamp });
    } catch {
      // Blocked or offline. The site works the same without it.
    }
    queue = null;
  };
  // Safari has no requestIdleCallback.
  if ("requestIdleCallback" in window) requestIdleCallback(() => void load(), { timeout: 3000 });
  else setTimeout(() => void load(), 1500);
}

const COMMAND = /^\s*\$?\s*(npx|pnpm dlx|yarn dlx|bunx)\s+(?:@grenishrai\/(expressive)|(shadcn))(?:@\S+)?(?:\s+(.*))?$/;
const RUNNER_MANAGERS: Record<string, PackageManager> = { npx: "npm", "pnpm dlx": "pnpm", "yarn dlx": "yarn", bunx: "bun" };

/** Reads a copied CLI command (or several, one per line). Undefined when the text isn't one. */
export function parseCommand(text: string): CommandInfo | undefined {
  const lines = text.split("\n").map((line) => COMMAND.exec(line)).filter((match) => match !== null);
  const first = lines[0];
  if (!first) return undefined;
  const commands = lines.map((match) => (match[4] ?? "").trim().split(/\s+/));
  // A block can show several commands: call it an install if any of them is.
  const action = commands.find(([name]) => name === "add" || name === "init")?.[0] ?? commands[0]![0]!;
  const items = new Set<string>();
  for (const [name, ...args] of commands) {
    if (name !== "add") continue;
    for (const arg of args) {
      if (/^[-#]/.test(arg)) break;
      // shadcn takes `@expressive/button` or a registry URL ending in `button.json`.
      items.add(arg.replace(/^@expressive\//, "").replace(/^https?:.*\/([^/]+)\.json$/, "$1"));
    }
  }
  return {
    tool: first[2] ? "expressive" : "shadcn",
    package_manager: RUNNER_MANAGERS[first[1]!]!,
    action,
    items: [...items],
    ...(items.size === 1 && { item: [...items][0] }),
  };
}

/** Records a copy: which command it was, or that it was code. The copied text itself is never sent. */
export function trackCopy(text: string, { method = "button", ...source }: CopySource & Partial<CopyMethod> = {}) {
  const command = parseCommand(text);
  if (!command) track("code_copied", { ...source, method });
  else track(command.action === "add" || command.action === "init" ? "install_command_copied" : "cli_command_copied", { ...command, method });
}

/** Copies made by selecting text. Copy buttons write to the clipboard directly, which doesn't fire this event. */
function onCopy(event: ClipboardEvent) {
  const target = event.target instanceof Element ? event.target : (event.target as Node | null)?.parentElement;
  if (target?.closest("input, textarea, [contenteditable]")) return;
  const text = window.getSelection()?.toString() ?? "";
  if (parseCommand(text)) trackCopy(text, { method: "selection" });
  else if (text.trim() && target?.closest(".code-block, .block-source")) track("code_copied", { method: "selection" });
}
