export type BlockCategory = "authentication" | "ai" | "dashboard" | "media" | "application" | "productivity";

export type BlockSlug =
  | "sign-in"
  | "sign-up"
  | "ai-chatbox"
  | "ai-copilot"
  | "voice-assistant"
  | "analytics-dashboard"
  | "music-player"
  | "settings"
  | "file-manager"
  | "calendar-scheduler"
  | "onboarding"
  | "photo-gallery"
  | "messenger"
  | "team-chat";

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
    slug: "voice-assistant",
    title: "Voice assistant",
    category: "ai",
    categoryLabel: "AI",
    description:
      "Speak or type to Sona. Follow live captions, interrupt spoken replies and replay or copy the conversation. The demo plays prerecorded replies. Connect onRequest to return text or a recording of your own.",
    components: ["voice-orb", "voice-input", "message", "chip", "button"],
    layout: "panel",
    sourcePath: "components/blocks/voice-assistant.tsx",
    displayPath: "components/expressive/blocks/voice-assistant.tsx",
    exportName: "VoiceAssistantBlock",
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
  {
    slug: "settings",
    title: "Settings",
    category: "application",
    categoryLabel: "Application",
    description:
      "Preview color palettes, light and dark modes, text size and contrast. Edit your profile, notifications, privacy and connected accounts in one draft. The demo saves until you leave the preview. Supply onSave to persist changes and authorize connections.",
    components: ["button", "shape", "slider", "switch", "text-field"],
    layout: "page",
    sourcePath: "components/blocks/settings.tsx",
    displayPath: "components/expressive/blocks/settings.tsx",
    exportName: "SettingsBlock",
  },
  {
    slug: "file-manager",
    title: "File manager",
    category: "productivity",
    categoryLabel: "Productivity",
    description:
      "Navigate nested folders with breadcrumbs, switch between grid and sortable list views, filter by file kind, upload files with inline retry, act on multiple selections from a floating toolbar, and inspect metadata in a side sheet. Supply onUpload and mutation callbacks to connect your storage backend.",
    components: [
      "navigation-rail",
      "navigation-bar",
      "fab",
      "breadcrumb",
      "toolbar",
      "table",
      "side-sheet",
      "dialog",
      "alert-dialog",
      "checkbox",
      "chip",
      "menu",
      "progress",
      "text-field",
      "button-group",
      "shape",
      "avatar",
    ],
    layout: "page",
    sourcePath: "components/blocks/file-manager.tsx",
    displayPath: "components/expressive/blocks/file-manager.tsx",
    exportName: "FileManagerBlock",
  },
  {
    slug: "calendar-scheduler",
    title: "Calendar & scheduler",
    category: "productivity",
    categoryLabel: "Productivity",
    description:
      "Switch between month, week, day and agenda views, jump dates with a synced mini calendar, filter multiple calendars, click time slots to create events, and inspect, edit or delete them. Supply onSaveEvent and onDeleteEvent to persist changes.",
    components: [
      "calendar",
      "date-picker",
      "button-group",
      "fab",
      "side-sheet",
      "dialog",
      "alert-dialog",
      "select",
      "switch",
      "checkbox",
      "chip",
      "text-field",
      "avatar",
      "shape",
    ],
    layout: "page",
    sourcePath: "components/blocks/calendar-scheduler.tsx",
    displayPath: "components/expressive/blocks/calendar-scheduler.tsx",
    exportName: "CalendarSchedulerBlock",
  },
  {
    slug: "onboarding",
    title: "Onboarding",
    category: "application",
    categoryLabel: "Application",
    description:
      "Pick a role, choose topics from searchable chips or add your own, and preview an accent color across the whole flow. A profile preview morphs with each answer, Back keeps every choice, and the summary reopens any step. Supply onComplete to save the answers.",
    components: ["text-field", "chip", "progress", "button", "switch", "alert", "shape"],
    layout: "page",
    sourcePath: "components/blocks/onboarding.tsx",
    displayPath: "components/expressive/blocks/onboarding.tsx",
    exportName: "OnboardingBlock",
  },
  {
    slug: "photo-gallery",
    title: "Photo gallery",
    category: "media",
    categoryLabel: "Media",
    description:
      "Explore a Material 3 Memories carousel and asymmetric editorial bento or compact contact-sheet grids, multi-select photos with Shift+click and a floating toolbar, inspect shots in an ambient fullscreen slideshow viewer with pan, zoom, rotate and editable EXIF/tags, and organize albums, favorites and archived photos.",
    components: [
      "carousel",
      "navigation-rail",
      "navigation-bar",
      "fab",
      "toolbar",
      "dialog",
      "alert-dialog",
      "slider",
      "progress",
      "checkbox",
      "chip",
      "menu",
      "text-field",
      "button-group",
      "shape",
    ],
    layout: "page",
    sourcePath: "components/blocks/photo-gallery.tsx",
    displayPath: "components/expressive/blocks/photo-gallery.tsx",
    exportName: "PhotoGalleryBlock",
  },
  {
    slug: "messenger",
    title: "Messenger",
    category: "application",
    categoryLabel: "Application",
    description:
      "Chats, groups, calls and contacts in one app. Send photos, files, voice messages and polls, reply, react and forward. Every chat wears its own color, and an avatar opens into its Material shape when someone comes online. In the demo people write back. Supply onSend and connect to use your own server.",
    components: [
      "message-bubble",
      "message-input",
      "conversation",
      "swipe-actions",
      "search",
      "command-palette",
      "navigation-rail",
      "navigation-bar",
      "fab",
      "list",
      "badge",
      "menu",
      "side-sheet",
      "dialog",
      "alert-dialog",
      "snackbar",
      "color-picker",
      "rolling-number",
      "button-group",
      "switch",
      "empty-state",
      "shape",
    ],
    layout: "page",
    sourcePath: "components/blocks/messenger.tsx",
    displayPath: "components/expressive/blocks/messenger.tsx",
    exportName: "MessengerBlock",
  },
  {
    slug: "team-chat",
    title: "Team chat",
    category: "productivity",
    categoryLabel: "Productivity",
    description:
      "Chat with a team or a community in spaces and channels. Reply in threads, mention people, react, vote in polls and share photos, code and files. Join a voice room and see who’s talking, jump anywhere with the quick switcher, and catch up in the activity list.",
    components: [
      "message-input",
      "mentions",
      "reaction-button",
      "conversation",
      "command-palette",
      "navigation-drawer",
      "message-bubble",
      "toolbar",
      "menu",
      "popover",
      "avatar",
      "badge",
      "collapsible",
      "dialog",
      "bottom-sheet",
      "code-block",
      "shape",
    ],
    layout: "page",
    sourcePath: "components/blocks/team-chat.tsx",
    displayPath: "components/expressive/blocks/team-chat.tsx",
    exportName: "TeamChatBlock",
  },
];

/** Status tags for blocks. They follow the same rule as components and clear together with them: see `lib/site.ts`. */
export const blockStatuses: Partial<Record<BlockSlug, "new" | "updated" | "fixed">> = { messenger: "new", "team-chat": "new", "music-player": "fixed" };

/** As the gallery shows them, and as Previous and Next go through them: the newest first. */
export const blockGallery: BlockMeta[] = [...BLOCKS].reverse();

export function getBlock(slug: string): BlockMeta | undefined {
  return BLOCKS.find((block) => block.slug === slug);
}
