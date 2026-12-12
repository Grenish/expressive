export type BlockCategory = "authentication" | "ai" | "dashboard" | "media";

export type BlockSlug = "sign-in" | "sign-up" | "ai-chatbox" | "ai-copilot" | "analytics-dashboard" | "music-player";

export interface BlockMeta {
  slug: BlockSlug;
  title: string;
  category: BlockCategory;
  categoryLabel: string;
  description: string;
  /** Registry component slugs composed inside this block. */
  components: string[];
  /** Whether the block fills a full page canvas or sits as a contained panel. */
  layout: "page" | "panel";
  /** Source path relative to packages/registry/src/. */
  sourcePath: string;
  /** Default install destination shown in the code header. */
  displayPath: string;
  /** Exported React component symbol. */
  exportName: string;
}

export const BLOCKS: BlockMeta[] = [
  {
    slug: "sign-in",
    title: "Sign in",
    category: "authentication",
    categoryLabel: "Authentication",
    description:
      "A split sign-in screen with password and magic-link modes, Google and GitHub sign-in, passkeys, inline validation and a brand panel in your seed color.",
    components: ["text-field", "button", "button-group", "checkbox", "alert", "divider", "progress", "shape"],
    layout: "page",
    sourcePath: "components/blocks/sign-in.tsx",
    displayPath: "components/expressive/blocks/sign-in.tsx",
    exportName: "SignInBlock",
  },
  {
    slug: "sign-up",
    title: "Sign up",
    category: "authentication",
    categoryLabel: "Authentication",
    description:
      "Account creation for a person or a team, with a live password strength meter and checklist, Google and GitHub sign-up, inline validation and a check-your-inbox step.",
    components: ["text-field", "button", "button-group", "checkbox", "alert", "divider", "progress", "shape"],
    layout: "page",
    sourcePath: "components/blocks/sign-up.tsx",
    displayPath: "components/expressive/blocks/sign-up.tsx",
    exportName: "SignUpBlock",
  },
  {
    slug: "ai-chatbox",
    title: "AI chatbox",
    category: "ai",
    categoryLabel: "AI",
    description:
      "A chat workspace with model switching, starter prompts, reasoning traces, inline citations, file attachments and voice dictation.",
    components: ["conversation", "message", "prompt-input", "model-selector", "reasoning", "sources", "voice-input", "button", "shape"],
    layout: "panel",
    sourcePath: "components/blocks/ai-chatbox.tsx",
    displayPath: "components/expressive/blocks/ai-chatbox.tsx",
    exportName: "AiChatboxBlock",
  },
  {
    slug: "ai-copilot",
    title: "AI copilot panel",
    category: "ai",
    categoryLabel: "AI",
    description:
      "An agent panel for a sidebar or drawer: removable file context chips, an Ask / Agent toggle, step-by-step plan progress and tool calls that wait for approval.",
    components: ["conversation", "message", "prompt-input", "model-selector", "plan", "reasoning", "tool-call", "chip", "button-group"],
    layout: "panel",
    sourcePath: "components/blocks/ai-copilot.tsx",
    displayPath: "components/expressive/blocks/ai-copilot.tsx",
    exportName: "AiCopilotBlock",
  },
  {
    slug: "analytics-dashboard",
    title: "Analytics dashboard",
    category: "dashboard",
    categoryLabel: "Dashboard",
    description:
      "An app shell that swaps its navigation bar, rail and expanded rail by its own width. KPI sparklines, revenue against the last period, device and channel breakdowns, and a searchable, sortable orders table with CSV export.",
    components: ["navigation-rail", "navigation-bar", "fab", "chart", "table", "text-field", "button-group", "menu", "badge", "avatar", "shape"],
    layout: "page",
    sourcePath: "components/blocks/analytics-dashboard.tsx",
    displayPath: "components/expressive/blocks/analytics-dashboard.tsx",
    exportName: "AnalyticsDashboardBlock",
  },
  {
    slug: "music-player",
    title: "Music player",
    category: "media",
    categoryLabel: "Media",
    description:
      "An audio player with morphing artwork, a scrubbable waveform, a live five-band Web Audio equalizer, a sleep timer, a filterable queue and synced lyrics.",
    components: ["slider", "button", "button-group", "chip", "shape", "tabs", "list", "scroll-area", "menu", "tooltip"],
    layout: "panel",
    sourcePath: "components/blocks/music-player.tsx",
    displayPath: "components/expressive/blocks/music-player.tsx",
    exportName: "MusicPlayerBlock",
  },
];

export function getBlock(slug: string): BlockMeta | undefined {
  return BLOCKS.find((block) => block.slug === slug);
}
