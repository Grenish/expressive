import { manifest } from "@expressive/manifest";

export const components = manifest.filter((item) => item.type === "component" && !item.internal);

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
  calendar: "Calendar",
  "date-picker": "Date picker",
  carousel: "Carousel",
  chart: "Chart",
  "code-block": "Code block",
  select: "Select",
  pagination: "Pagination",
  sidebar: "Sidebar",
  "scroll-area": "Scroll area",
  popover: "Popover",
  conversation: "Conversation",
  message: "Message",
  "prompt-input": "Prompt input",
  "model-selector": "Model selector",
  "voice-input": "Voice input",
  collapsible: "Collapsible",
  "preview-card": "Preview card",
  skeleton: "Skeleton",
  reasoning: "Reasoning",
  "tool-call": "Tool call",
  sources: "Sources",
  plan: "Plan",
  artifact: "Artifact",
};

/**
 * Components marked "New" in the sidebar. Clear it a release or two after they ship.
 */
export const newComponents = new Set([
  // AI kit
  "artifact",
  "conversation",
  "message",
  "model-selector",
  "plan",
  "prompt-input",
  "reasoning",
  "sources",
  "tool-call",
  "voice-input",
  // Shipped alongside the AI kit
  "collapsible",
  "popover",
  "preview-card",
  "scroll-area",
  "skeleton",
  // Reworked in this release
  "calendar",
  "card",
  "carousel",
  "chart",
  "navigation-bar",
  "navigation-rail",
  "slider",
  "tabs",
]);

/**
 * Components marked "Deprecated" in the sidebar and on their page, with what to use instead
 * (inline Markdown: `code` and [links](/docs/…)). They still install and work.
 */
export const deprecatedComponents: Record<string, string> = {
  "icon-button":
    "Icon buttons are part of [Button](/docs/components/button) now: use `<Button size=\"icon\">` (and `<ToggleButton size=\"icon\">`). `IconButton` and `ToggleIconButton` still work as aliases that render the same Button, so existing code keeps running.",
};

/** A component's docs status: deprecated wins over new. */
export const componentStatus = (name: string): "new" | "deprecated" | undefined =>
  name in deprecatedComponents ? "deprecated" : newComponents.has(name) ? "new" : undefined;

export const groups: Array<{ title: string; items: string[] }> = [
  { title: "Actions", items: ["button", "icon-button", "button-group", "split-button", "fab", "fab-menu", "chip"] },
  { title: "Selection & input", items: ["calendar", "checkbox", "date-picker", "menu", "radio-group", "select", "slider", "switch", "text-field"] },
  { title: "Navigation", items: ["breadcrumb", "navigation-bar", "navigation-drawer", "navigation-rail", "pagination", "sidebar", "tabs", "toolbar", "top-app-bar"] },
  { title: "Containment", items: ["accordion", "avatar", "bottom-sheet", "card", "carousel", "chart", "code-block", "collapsible", "dialog", "divider", "list", "popover", "preview-card", "scroll-area", "shape", "side-sheet", "table"] },
  { title: "Communication", items: ["alert", "alert-dialog", "badge", "loading", "progress", "skeleton", "snackbar", "toast", "tooltip"] },
  { title: "AI", items: ["artifact", "conversation", "message", "model-selector", "plan", "prompt-input", "reasoning", "sources", "tool-call", "voice-input"] },
];
