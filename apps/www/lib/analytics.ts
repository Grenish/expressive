import posthog from "posthog-js";
import type { PackageManager } from "@/lib/package-managers";

/*
 * What people do on the site, sent to PostHog without cookies (instrumentation-client.ts starts it).
 * PostHog captures page views, clicks and errors by itself and adds the page to every event.
 * The dashboards use these names: renaming an event or a property empties its charts.
 */
interface Events {
  /** Any command from the Expressive or shadcn CLI. `is_install` marks the ones that add something: `init` and `add`. */
  cli_command_copied: CommandInfo & CopyMethod & { command: string };
  code_copied: CopySource & CopyMethod & { line_count: number };
  /** "Copy as Markdown", usually on its way to an AI chat. */
  page_markdown_copied: { markdown_path: string };
  package_manager_selected: { package_manager: PackageManager };

  /**
   * A search someone stopped typing. Pagefind also matches parts of words, so it rarely finds nothing: a query
   * nobody opens a result for, or with an odd `best_match`, is something people want and can't find.
   */
  docs_searched: { query: string; result_count: number; best_match?: string };
  docs_search_result_selected: { result_url: string; source: "result" | "suggestion"; query?: string; query_length: number; position: number };
  docs_search_abandoned: { query: string; query_length: number; result_count: number };

  /** A theme setting changed, wherever on the site. Sent once it settles, not for every step of a drag. */
  theme_customized: { setting: string; value: string };
  theme_share_copied: { method: "cli_command" | "link" } & ThemeInfo;
  /** Someone arrived through a shared theme link. */
  theme_link_opened: Partial<ThemeInfo>;
  color_value_copied: { palette: string; tone: number; color: string };

  /** First use of a live example, once per page. */
  demo_used: { demo: string };
  demo_code_viewed: { demo: string };
  /** Scrolled or jumped from a full-screen block to its docs, once per block. */
  block_docs_viewed: { block_slug: string };
  /** Got as far as the source, once per block. */
  block_code_viewed: { block_slug: string; surface: "full_screen" };
  /** `value` is left out for text controls: that's whatever someone typed. */
  shader_customized: { shader: string; control: string; value?: string };
  /** Scrolled or jumped from a full-screen shader to its docs, once per shader. */
  shader_docs_viewed: { shader: string };

  outbound_link_clicked: { url: string; link_host: string };
  page_not_found: Record<string, never>;
}

interface CommandInfo {
  tool: "expressive" | "shadcn";
  package_manager: PackageManager;
  action: string;
  is_install: boolean;
  /** What `add` installs. */
  items: string[];
  /** Set when it installs exactly one thing, because lists are awkward to chart. */
  item?: string;
}

export interface CopySource {
  label?: string;
  /** Set in the block viewer; elsewhere the page says what it was. */
  block?: string;
  file?: string;
}

interface CopyMethod {
  method: "button" | "selection";
}

interface ThemeInfo {
  seed: string;
  variant: string;
  font: string;
  motion: string;
  engine: string;
}

export function track<Name extends keyof Events>(event: Name, properties: Events[Name]) {
  // Not running without the PostHog variables, as in a fork. Capturing would then log an error every time.
  if (posthog.__loaded) posthog.capture(event, properties);
}

const seen = new Set<string>();

/** For things that happen over and over: only the first time per `key`, until the page reloads. */
export function trackOnce<Name extends keyof Events>(key: string, event: Name, properties: Events[Name]) {
  if (seen.has(key)) return;
  seen.add(key);
  track(event, properties);
}

const settling = new Map<string, ReturnType<typeof setTimeout>>();

/** For sliders and color pickers: only the value they stop on. */
export function trackSettled<Name extends keyof Events>(key: string, event: Name, properties: Events[Name]) {
  clearTimeout(settling.get(key));
  settling.set(
    key,
    setTimeout(() => {
      settling.delete(key);
      track(event, properties);
    }, 1000),
  );
}

const COMMAND = /^\s*\$?\s*(npx|pnpm dlx|yarn dlx|bunx)\s+(?:@grenishrai\/(expressive)|(shadcn))(?:@\S+)?(?:\s+(.*))?$/;
const RUNNER_MANAGERS: Record<string, PackageManager> = { npx: "npm", "pnpm dlx": "pnpm", "yarn dlx": "yarn", bunx: "bun" };
const isInstall = (action?: string) => action === "add" || action === "init";

/** Reads a copied CLI command (or several, one per line). Undefined when the text isn't one. */
function parseCommand(text: string): CommandInfo | undefined {
  const lines = text.split("\n").map((line) => COMMAND.exec(line)).filter((match) => match !== null);
  const first = lines[0];
  if (!first) return undefined;
  const commands = lines.map((match) => (match[4] ?? "").trim().split(/\s+/));
  // A block can show several commands: call it an install if any of them is.
  const action = commands.find(([name]) => isInstall(name))?.[0] ?? commands[0]![0]!;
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
    is_install: isInstall(action),
    items: [...items],
    ...(items.size === 1 && { item: [...items][0] }),
  };
}

/** Records a copy: which command it was, or how much code. Copied code itself is never sent. */
export function trackCopy(text: string, { method = "button", ...source }: CopySource & Partial<CopyMethod> = {}) {
  const command = parseCommand(text);
  // Every shared theme has its own link, which would make each command look different.
  if (command) track("cli_command_copied", { ...command, method, command: text.trim().replace(/--from "[^"]*"/, "--from <theme>") });
  else track("code_copied", { ...source, method, line_count: text.split("\n").length });
}

/** Copies made by selecting text. Copy buttons write to the clipboard directly, which doesn't fire this event. */
export function trackSelectionCopy(event: ClipboardEvent) {
  const target = event.target instanceof Element ? event.target : (event.target as Node | null)?.parentElement;
  if (target?.closest("input, textarea, [contenteditable]")) return;
  const text = window.getSelection()?.toString().trim() ?? "";
  if (text && (parseCommand(text) || target?.closest(".code-block, .block-source"))) trackCopy(text, { method: "selection" });
}
