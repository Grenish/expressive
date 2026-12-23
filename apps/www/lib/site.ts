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
  carousel: "Carousel",
  chart: "Chart",
  "code-block": "Code block",
  combobox: "Combobox",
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
  "ascii-brain": "ASCII Brain",
  "ascii-hand": "ASCII Hand",
  "ascii-peaks": "ASCII Peaks",
  echo: "Echo",
  "neon-script": "Neon script",
  silk: "Silk",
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

/**
 * Components marked "New" in the sidebar. Clear it a release or two after they ship.
 */
export const newComponents = new Set(["combobox", "file-tree", "image-generation", "morphing"]);

/**
 * Components marked "Deprecated" in the sidebar and on their page, with what to use instead
 * (inline Markdown: `code` and [links](/docs/…)). They still install and work.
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

/** Recent improvements, including motion updates beyond the original report. */
export const updatedComponents = new Set([
  "accordion",
  "alert",
  "artifact",
  "calendar",
  "chain-of-thought",
  "chart",
  "checkbox",
  "code-block",
  "collapsible",
  "conversation",
  "date-picker",
  "fab-menu",
  "loading",
  "menu",
  "message",
  "model-selector",
  "navigation-bar",
  "navigation-drawer",
  "navigation-rail",
  "plan",
  "popover",
  "preview-card",
  "progress",
  "prompt-input",
  "reasoning",
  "select",
  "sidebar",
  "snackbar",
  "sources",
  "table",
  "tabs",
  "toast",
  "tool-call",
  "tooltip",
  "voice-orb",
]);

/** Components directly reported in issue #22. */
const fixedComponents = new Set(["select", "text-field"]);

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
  { title: "Actions", items: ["button", "icon-button", "button-group", "split-button", "fab", "fab-menu", "chip"] },
  { title: "Selection & input", items: ["calendar", "checkbox", "combobox", "date-picker", "menu", "radio-group", "select", "slider", "switch", "text-field"] },
  { title: "Navigation", items: ["breadcrumb", "file-tree", "navigation-bar", "navigation-drawer", "navigation-rail", "pagination", "sidebar", "tabs", "toolbar", "top-app-bar"] },
  { title: "Containment", items: ["accordion", "avatar", "bottom-sheet", "card", "carousel", "chart", "code-block", "collapsible", "dialog", "divider", "list", "morphing", "popover", "preview-card", "scroll-area", "shape", "side-sheet", "table"] },
  { title: "Communication", items: ["alert", "alert-dialog", "badge", "loading", "progress", "skeleton", "snackbar", "toast", "tooltip"] },
  { title: "AI", items: ["agent-swarm", "ai-memory", "artifact", "chain-of-thought", "checkpoint", "context-meter", "conversation", "conversation-branch", "generative-diff", "image-generation", "inline-assistant", "live-transcript", "message", "model-arena", "model-selector", "plan", "prompt-input", "reasoning", "sources", "tool-call", "voice-input", "voice-orb"] },
];
