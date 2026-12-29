import { manifest } from "@expressive/manifest";

/** Shaders live in components/shaders/: in preview, they're shown at /shaders, outside the docs. */
const isShader = (item: (typeof manifest)[number]) => item.type === "component" && item.files.some((file) => file.path.startsWith("components/shaders/"));

/** Components with a docs page. */
export const components = manifest.filter((item) => item.type === "component" && !item.internal && !isShader(item));

/** The shaders, in gallery order (the /shaders routes). */
export const shaders = manifest.filter(isShader).map((item) => item.name);

export const titles: Record<string, string> = {
  button: "Button",
  "icon-button": "Icon button",
  fab: "FAB",
  chip: "Chips",
  card: "Card",
  dialog: "Dialog",
  checkbox: "Checkbox",
  "radio-group": "Radio group",
  slider: "Slider",
  switch: "Switch",
  "text-field": "Text field",
  "navigation-bar": "Navigation bar",
  "navigation-rail": "Navigation rail",
  "top-app-bar": "Top app bar",
  progress: "Progress",
  gauge: "Gauge",
  snackbar: "Snackbar",
  tooltip: "Tooltip",
  shape: "Shape",
  morphing: "Morphing",
  loading: "Loading",
  "button-group": "Button group",
  "split-button": "Split button",
  "fab-menu": "FAB menu",
  toolbar: "Toolbar",
  menu: "Menu",
  tabs: "Tabs",
  list: "List",
  badge: "Badge",
  divider: "Divider",
  "bottom-sheet": "Bottom sheet",
  "side-sheet": "Side sheet",
  "navigation-drawer": "Navigation drawer",
  table: "Table",
  toast: "Toast",
  accordion: "Accordion",
  alert: "Alert",
  "alert-dialog": "Alert dialog",
  avatar: "Avatar",
  breadcrumb: "Breadcrumb",
  "file-tree": "File tree",
  calendar: "Calendar",
  "date-picker": "Date picker",
  "time-picker": "Time picker",
  carousel: "Carousel",
  chart: "Chart",
  "code-block": "Code block",
  combobox: "Combobox",
  search: "Search",
  "command-palette": "Command palette",
  "number-field": "Number field",
  "otp-field": "OTP field",
  "file-upload": "File upload",
  "color-picker": "Color picker",
  "rolling-number": "Rolling number",
  "text-marker": "Text marker",
  "empty-state": "Empty state",
  stepper: "Stepper",
  "swipe-actions": "Swipe actions",
  rating: "Rating",
  "reaction-button": "Reaction button",
  "message-bubble": "Message bubble",
  "message-input": "Message input",
  select: "Select",
  pagination: "Pagination",
  sidebar: "Sidebar",
  "scroll-area": "Scroll area",
  popover: "Popover",
  "voice-orb": "Voice orb",
  "context-meter": "Context meter",
  "agent-swarm": "Agent swarm",
  "generative-diff": "Generative diff",
  "conversation-branch": "Conversation branch",
  "checkpoint": "Checkpoint",
  "model-arena": "Model arena",
  "image-generation": "Image generation",
  "inline-assistant": "Inline assistant",
  "ai-memory": "AI memory",
  "live-transcript": "Live transcript",
  conversation: "Conversation",
  message: "Message",
  "prompt-input": "Prompt input",
  mentions: "Mentions",
  questionnaire: "Questionnaire",
  "task-queue": "Task queue",
  "model-selector": "Model selector",
  "voice-input": "Voice input",
  collapsible: "Collapsible",
  "preview-card": "Preview card",
  skeleton: "Skeleton",
  "chain-of-thought": "Chain of thought",
  reasoning: "Reasoning",
  "tool-call": "Tool call",
  sources: "Sources",
  plan: "Plan",
  artifact: "Artifact",
  dither: "Dither",
  "paper-crane": "Paper Crane",
  umbra: "Umbra",
  ethereal: "Ethereal",
  cloudscape: "Cloudscape",
  "milky-way": "Milky Way",
  guilloche: "Guilloché",
  nebula: "Nebula",
  "ascii-brain": "ASCII Brain",
  "ascii-phoenix": "ASCII Phoenix",
  "ascii-yin-yang": "ASCII Yin Yang",
  "ascii-loong": "ASCII Loong",
  "ascii-koi": "ASCII Koi",
  "ascii-rose": "ASCII Rose",
  "ascii-donut": "ASCII Donut",
  "ascii-reach": "ASCII Reach",
  "ascii-hand": "ASCII Hand",
  "ascii-peaks": "ASCII Peaks",
  echo: "Echo",
  "neon-script": "Neon script",
  silk: "Silk",
  hedgerow: "Hedgerow",
  sunset: "Sunset",
  aurora: "Aurora",
  meadow: "Meadow",
  "mesh-gradient": "Mesh gradient",
  "topo-waves": "Topo waves",
  "dot-field": "Dot field",
  "warp-grid": "Warp grid",
  grain: "Grain",
  liquid: "Liquid",
  goo: "Goo",
  halftone: "Halftone",
  chromatic: "Chromatic",
};

/*
 * Status tags (the full rule is under "Status tags" in CONTRIBUTING.md):
 *   New      the component was added
 *   Updated  it has new options, or looks or behaves differently on purpose
 *   Fixed    a bug in it was fixed, whoever found it
 *
 * They cover the latest PR that added, updated or fixed a component or block. A PR that tags one
 * clears every older tag from these three lists and from `blockStatuses` in blocks-gallery.tsx.
 */
export const newComponents = new Set(["message-bubble", "message-input", "reaction-button", "text-marker"]);
export const updatedComponents = new Set(["scroll-area", "snackbar"]);
const fixedComponents = new Set(["conversation", "file-upload", "scroll-area"]);

/**
 * Components marked "Deprecated" in the sidebar and on their page, with what to use instead
 * (inline Markdown: `code` and [links](/docs/…)). They still install and work, and keep the tag
 * when the others are cleared.
 */
export const deprecatedComponents: Record<string, string> = {
  "icon-button":
    "Icon buttons are part of [Button](/docs/components/button) now: use `<Button size=\"icon\">` (and `<ToggleButton size=\"icon\">`). `IconButton` and `ToggleIconButton` still work as aliases that render the same Button, so existing code keeps running.",
};

/**
 * Components in preview: they install with the Expressive CLI only (`cliOnly` in the manifest),
 * not from the shadcn registry yet, and their API may still change.
 */
export const previewComponents = new Set(components.filter((item) => item.cliOnly).map((item) => item.name));

export type DocStatus = "new" | "updated" | "fixed" | "preview" | "deprecated";

export function componentStatuses(name: string): DocStatus[] {
  if (name in deprecatedComponents) return ["deprecated"];
  if (previewComponents.has(name)) return ["preview"];
  if (newComponents.has(name)) return ["new"];

  const statuses: DocStatus[] = [];
  if (updatedComponents.has(name)) statuses.push("updated");
  if (fixedComponents.has(name)) statuses.push("fixed");
  return statuses;
}

export const groups: Array<{ title: string; items: string[] }> = [
  { title: "Actions", items: ["button", "icon-button", "button-group", "split-button", "fab", "fab-menu", "chip", "reaction-button"] },
  { title: "Selection & input", items: ["calendar", "checkbox", "color-picker", "combobox", "date-picker", "file-upload", "menu", "number-field", "otp-field", "radio-group", "rating", "search", "select", "slider", "switch", "text-field", "time-picker"] },
  { title: "Navigation", items: ["breadcrumb", "command-palette", "file-tree", "navigation-bar", "navigation-drawer", "navigation-rail", "pagination", "sidebar", "stepper", "tabs", "toolbar", "top-app-bar"] },
  { title: "Containment", items: ["accordion", "avatar", "bottom-sheet", "card", "carousel", "chart", "code-block", "collapsible", "dialog", "divider", "list", "morphing", "popover", "preview-card", "scroll-area", "shape", "side-sheet", "swipe-actions", "table"] },
  { title: "Communication", items: ["alert", "alert-dialog", "badge", "empty-state", "gauge", "loading", "message-bubble", "message-input", "progress", "rolling-number", "skeleton", "snackbar", "text-marker", "toast", "tooltip"] },
  { title: "AI", items: ["agent-swarm", "ai-memory", "artifact", "chain-of-thought", "checkpoint", "context-meter", "conversation", "conversation-branch", "generative-diff", "image-generation", "inline-assistant", "live-transcript", "mentions", "message", "model-arena", "model-selector", "plan", "prompt-input", "questionnaire", "reasoning", "sources", "task-queue", "tool-call", "voice-input", "voice-orb"] },
];
