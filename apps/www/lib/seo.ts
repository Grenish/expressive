import type { Metadata } from "next";
import { docsNav } from "@/lib/docs-nav";
import { SITE_SEED } from "@/lib/brand";
import { FRAMEWORK_GUIDES } from "@/lib/install-guides";
import { GITHUB_URL, NPM_URL, SITE_URL } from "@/lib/links";
import { groups, shaders, titles } from "@/lib/site";

/*
 * Single source of truth for search and social metadata: titles,
 * descriptions, canonical URLs, Open Graph cards, structured data, the
 * sitemap, llms.txt and the search index all read from here.
 */

export const SITE = {
  url: SITE_URL,
  name: "Expressive",
  description:
    "Material 3 Expressive for React and Tailwind CSS v4. Copy-paste components, seed-based color, spring motion and 35 morphing shapes. Free and open source.",
  author: { name: "Grenish Rai", url: "https://github.com/Grenish" },
  github: GITHUB_URL,
  npm: NPM_URL,
  locale: "en_US",
} as const;

export const TITLE_SUFFIX = " · Expressive";

/** Seed colors for each page's Open Graph card (one hue per section, so the set reads as a family). */
export const OG_SEEDS = {
  signature: SITE_SEED,
  amber: "#B5770D",
  rose: "#B4246E",
  coral: "#C2521C",
  blue: "#1A5FD0",
  green: "#3B7D2E",
} as const;
type Seed = keyof typeof OG_SEEDS;

export type OgArt =
  | "home"
  | "intro"
  | "install"
  | "cli"
  | "theming"
  | "color"
  | "typography"
  | "shape"
  | "motion"
  | "elevation"
  | "interaction"
  | "accessibility"
  | "why"
  | "agents"
  | "changelog"
  | "ai"
  | "blocks"
  | { component: string };

export interface PageSeo {
  path: string;
  /** Title without the site suffix (the home page's is absolute). */
  title: string;
  /** Short name for breadcrumbs and cards. */
  name: string;
  description: string;
  /** Docs section the page belongs to (from the docs navigation). */
  section?: string;
  /** `subtitle` overrides the card line derived from the description. */
  og: { seed: Seed; art: OgArt; eyebrow: string; headline: string; subtitle?: string; command?: string };
}

const docs: Array<Omit<PageSeo, "section">> = [
  {
    path: "/docs",
    name: "Introduction",
    title: "Introduction: Material 3 Expressive for React",
    description:
      "What Expressive is: Material 3 Expressive's color, type, shape and motion for React and Tailwind CSS, as source code you copy into your app and own.",
    og: { seed: "signature", art: "intro", eyebrow: "Documentation", headline: "Material 3 Expressive, for React", subtitle: "Color, type, shape and motion for React and Tailwind CSS, as code you own." },
  },
  {
    path: "/docs/why",
    name: "Why Expressive",
    title: "Why Expressive: vs MUI, Material Web and shadcn/ui",
    description:
      "How Expressive compares with MUI, Material Web, shadcn/ui and headless libraries, when each is the better choice, and how to migrate from MUI or shadcn/ui.",
    og: { seed: "signature", art: "why", eyebrow: "Getting started", headline: "Why Expressive", subtitle: "Material 3 Expressive, Tailwind-native, as code you own." },
  },
  {
    path: "/docs/installation",
    name: "Installation",
    title: "Install Material 3 Expressive in React",
    description:
      "Set up Expressive in Next.js, Vite, TanStack Start, Laravel, React Router, Astro, or manually with Tailwind CSS v4. One command with npm, pnpm, Yarn or Bun, then add components.",
    og: { seed: "amber", art: "install", eyebrow: "Getting started", headline: "Installation", command: "npx @grenishrai/expressive init" },
  },
  {
    path: "/docs/cli",
    name: "CLI",
    title: "Expressive CLI: init, add, theme and diff",
    description:
      "Reference for the Expressive CLI: set up tokens, copy Material 3 Expressive components into your project, regenerate your theme and diff your copies.",
    og: { seed: "amber", art: "cli", eyebrow: "Getting started", headline: "The Expressive CLI", command: "npx @grenishrai/expressive add button" },
  },
  {
    path: "/docs/theming",
    name: "Theming",
    title: "Theming with Material 3 design tokens",
    description:
      "Combine color, type, shape, motion and elevation tokens into one theme. Expressive outputs CSS variables for Tailwind CSS v4 that every component reads.",
    og: { seed: "rose", art: "theming", eyebrow: "Getting started", headline: "Theming" },
  },
  {
    path: "/docs/agent-skills",
    name: "Agent skills",
    title: "Agent skills: teach AI coding agents Expressive",
    description:
      "Install Expressive's agent skills so Claude Code, Codex, Cursor and other coding agents use its components, tokens, motion and accessibility rules correctly.",
    og: { seed: "green", art: "agents", eyebrow: "Getting started", headline: "Agent skills", command: "npx skills add Grenish/expressive" },
  },
  {
    path: "/docs/changelog",
    name: "Changelog",
    title: "Changelog: releases and component updates",
    description:
      "Release history for Expressive: ready-to-use blocks, SVG shaders, Material 3 Expressive components, AI kit milestones, shadcn registry support, and bug fixes.",
    og: {
      seed: "signature",
      art: "changelog",
      eyebrow: "Getting started",
      headline: "Changelog",
      subtitle: "Blocks, shaders, expressive components, registry milestones and fixes.",
    },
  },
  {
    path: "/docs/ai",
    name: "AI components",
    title: "AI components: Material 3 Expressive chat and agent UI",
    description:
      "Material 3 Expressive AI components for React: streaming conversations, reasoning traces, tool approvals, citations, plans, voice input and artifacts.",
    og: {
      seed: "rose",
      art: "ai",
      eyebrow: "AI",
      headline: "AI components, in Expressive",
      subtitle: "Chat, reasoning, tools, citations, plans, voice and artifacts, from one seed color.",
    },
  },
  {
    path: "/docs/color",
    name: "Color",
    title: "Material 3 color scheme from one seed color",
    description:
      "Generate a full Material 3 color scheme from one seed: five tonal palettes, every color role in light and dark, nine scheme variants and adjustable contrast.",
    og: { seed: "signature", art: "color", eyebrow: "Foundations", headline: "Color from one seed" },
  },
  {
    path: "/docs/typography",
    name: "Typography",
    title: "Material 3 type scale for React and Tailwind",
    description:
      "Fifteen Material 3 type roles with emphasized variants, as Tailwind CSS utilities. Works with any font, including variable fonts like Roboto Flex.",
    og: { seed: "rose", art: "typography", eyebrow: "Foundations", headline: "Typography" },
  },
  {
    path: "/docs/shape",
    name: "Shape",
    title: "Material 3 Expressive shapes and corner tokens",
    description:
      "All 35 Material 3 Expressive shapes as SVG, a corner scale from none to full, and corners that morph on press. Use them as masks, icons or components.",
    og: { seed: "coral", art: "shape", eyebrow: "Foundations", headline: "Shape", subtitle: "35 shapes that morph into each other, plus a corner scale from none to full." },
  },
  {
    path: "/docs/motion",
    name: "Motion",
    title: "Material 3 Expressive motion and spring physics",
    description:
      "Spring-based motion tokens from M3 Expressive: expressive, standard and fluid schemes, running on CSS, Motion or GSAP, with reduced motion built in.",
    og: { seed: "blue", art: "motion", eyebrow: "Foundations", headline: "Motion that springs" },
  },
  {
    path: "/docs/elevation",
    name: "Elevation",
    title: "Material 3 elevation levels and tonal surfaces",
    description:
      "Six Material 3 elevation levels where depth comes from tonal surface colors first and shadows second, available as design tokens and Tailwind utilities.",
    og: { seed: "green", art: "elevation", eyebrow: "Foundations", headline: "Elevation", subtitle: "Six levels of depth: tonal surfaces first, shadows second." },
  },
  {
    path: "/docs/interaction",
    name: "Interaction",
    title: "Material 3 state layers, ripple and focus rings",
    description:
      "Hover, focus, press and drag states from one set of Material 3 interaction tokens: state layers, pointer ripples and accessible focus rings for React.",
    og: { seed: "blue", art: "interaction", eyebrow: "Foundations", headline: "Interaction" },
  },
  {
    path: "/docs/accessibility",
    name: "Accessibility",
    title: "Accessible Material 3 components for React",
    description:
      "Keyboard support, screen reader semantics, focus management and reduced motion built into every Expressive component, plus what is still up to you.",
    og: { seed: "blue", art: "accessibility", eyebrow: "Foundations", headline: "Accessibility", subtitle: "Keyboard, screen reader, focus and reduced-motion support in every component." },
  },
];

/** Handwritten so each component page has a unique, specific search snippet. */
const componentDescriptions: Record<string, string> = {
  "chain-of-thought": "Build a chain of thought (CoT) timeline in React with live progress, expandable tool results, source previews and retry controls.",
  "voice-orb": "An audio-reactive ribbon or fog orb with custom colors and five voice states. Built for React with Material 3 Expressive.",
  "context-meter": "Budget tokens for a prompt, reserve room for the reply and remove sources that push a request over its limit. Built for React with Material 3 Expressive.",
  "agent-swarm": "Track parallel jobs, inspect worker output, cancel a task or retry a failed agent independently. Built for React with Material 3 Expressive.",
  "generative-diff": "Review suggested changes to prose or code with per-edit accept, reject and undo actions. Built for React with Material 3 Expressive.",
  "conversation-branch": "Explore alternate replies in a conversation tree and fork a new path from any message. Built for React with Material 3 Expressive.",
  "checkpoint": "Preview saved versions, compare an earlier draft with the current one and restore a checkpoint. Built for React with Material 3 Expressive.",
  "model-arena": "Send a shared prompt, compare streaming responses side by side and choose a winner. Built for React with Material 3 Expressive.",
  "inline-assistant": "Edit a draft, request a change to a selection, review the replacement in context and undo it. Built for React with Material 3 Expressive.",
  "ai-memory": "Choose which preferences an assistant uses. Add, edit, temporarily exclude or forget individual memories. Built for React with Material 3 Expressive.",
  "live-transcript": "Follow a conversation with timed word highlights, speaker labels and a waveform you can scrub. Built for React with Material 3 Expressive.",
  button:
    "Material 3 Expressive buttons for React: filled, tonal, outlined, text and elevated, with shape morphing on press and toggle mode. Copy it in one command.",
  "icon-button":
    "Material 3 Expressive icon buttons for React in four styles and three widths, with toggle mode and press shape morphing. Built on Base UI and Tailwind CSS v4.",
  fab: "Material 3 Expressive floating action buttons for React in three sizes, plus the extended FAB with a label. Accessible, themed from your seed color.",
  chip: "Material 3 chips for React: assist, suggestion, filter and input chips with selected states, styled with Tailwind CSS v4 and Expressive design tokens.",
  card: "Material 3 Expressive cards for React: elevated, filled, outlined and tonal surfaces with inset media, horizontal layout, selection and spring press morph.",
  dialog:
    "Accessible Material 3 Expressive dialog for React with focus trapping, a scrim and spring enter and exit motion. Built on Base UI; copy it with one command.",
  checkbox:
    "Material 3 Expressive checkbox for React with a springy check mark, indeterminate and error states, and full keyboard support. Built on Base UI.",
  "radio-group":
    "Material 3 radio buttons for React with arrow-key navigation, focus rings and accessible labels, styled with Tailwind CSS v4 and Expressive tokens.",
  slider:
    "Material 3 Expressive slider for React with the new bar handle and single or range values. Keyboard accessible, built on Base UI and Tailwind CSS v4.",
  switch:
    "Material 3 switch for React with the growing handle, optional icons and spring motion. An accessible toggle built on Base UI and Tailwind CSS v4.",
  "text-field":
    "Modern Material 3 Expressive text fields for React in five variants (filled, outlined, soft, pill, underlined), with inside or outside labels, prefixes/suffixes, clearable action, password toggle, character counter, and growing multiline mode.",
  "navigation-bar":
    "Material 3 Expressive navigation bar for React: bottom navigation with a springy active indicator, icons, labels and badges. Copy the source in one command.",
  "navigation-rail":
    "Material 3 Expressive navigation rail for React, collapsed or expanded, for tablet and desktop layouts. Accessible and themed from one seed color.",
  "top-app-bar":
    "Material 3 top app bars for React: small, center-aligned, medium and large, tinting on scroll. Built with Tailwind CSS v4 and Expressive design tokens.",
  progress:
    "Material 3 Expressive progress indicators for React: linear, wavy and circular, determinate or indeterminate, with reduced-motion support built in.",
  snackbar:
    "Material 3 snackbar for React with an optional action, shown one at a time through a useSnackbar() hook and announced to screen readers.",
  tooltip:
    "Material 3 plain and rich tooltips for React with hover and keyboard triggers and accessible labels. Built on Base UI, styled by Expressive tokens.",
  shape:
    "All 35 Material 3 Expressive shapes for React: flower, cookies, clovers, bursts and more, as SVG components and masks that morph into each other on springs.",
  loading:
    "Material 3 Expressive loading indicator for React: the shape-morphing loader, plus circular, wavy, spinning-shape, bouncing dots and pulse variants.",
  "button-group":
    "Material 3 Expressive button groups for React: standard groups whose buttons react to each press, and connected toggle groups that replace segmented buttons.",
  "split-button":
    "Material 3 Expressive split button for React: a main action joined to a menu of related actions, with a trailing half that morphs into a circle when open.",
  "fab-menu":
    "Material 3 Expressive FAB menu for React: a floating action button that morphs into a close button as related actions spring up. Keyboard accessible.",
  toolbar:
    "Material 3 Expressive toolbars for React: floating and docked, standard or vibrant, horizontal or vertical, with arrow-key navigation from Base UI.",
  menu: "Material 3 Expressive menus for React with icons, shortcuts, checkbox and radio items, groups and submenus. Keyboard accessible, built on Base UI.",
  tabs: "Material 3 Expressive tabs for React in nine designs: underline, pill, segmented, floating dock, morph, folder, wavy and shape markers. Built on Base UI.",
  list: "Material 3 Expressive lists for React: one-, two- and three-line items with leading and trailing slots, in standard or segmented style.",
  badge: "Material 3 badges for React: a small dot or a numbered badge, capped at 999+, pinned to icons, tabs and navigation items. Accessible by default.",
  divider: "Material 3 dividers for React, horizontal or vertical, full width or inset. An accessible separator styled with Expressive design tokens.",
  "bottom-sheet":
    "Material 3 modal bottom sheet for React with a drag handle, swipe to dismiss, snap points and spring motion. Focus-trapped and built on Base UI.",
  "side-sheet":
    "Material 3 modal side sheet for React from either edge, with header, scrolling body and actions, swipe to dismiss and spring motion. Built on Base UI.",
  "navigation-drawer":
    "Material 3 navigation drawers for React, standard and modal, with section headlines, badges and a springy active indicator. Copy it in one command.",
  table:
    "Data table for React with sortable headers, selectable rows, numeric columns and a sticky header, styled with Material 3 Expressive tokens.",
  toast:
    "Stacked toast notifications for React with titles, type icons, actions, swipe to dismiss and promise states, via a useToast() hook. Built on Base UI.",
  accordion:
    "Accessible accordion for React with segmented or divided sections and spring-animated panels, styled with Material 3 Expressive tokens on Base UI.",
  alert: "Inline alerts for React: info, success, warning and error messages with actions and dismissal, announced to screen readers and themed by tokens.",
  "alert-dialog":
    "Material 3 alert dialog for React that confirms destructive actions, traps focus and can't be dismissed by an outside click. Built on Base UI.",
  avatar: "Avatars for React with image loading and initials fallback, five sizes, any of the 35 Material 3 Expressive shapes, and avatar groups.",
  "file-tree": "Browse nested files and folders in React with keyboard navigation, typeahead, controlled expansion and selection, and Material 3 file icons.",
  breadcrumb: "Accessible breadcrumb navigation for React with chevron separators, router links and the current page, styled with Material 3 tokens.",
  calendar: "Material 3 calendar for React with single, multiple and range selection, keyboard navigation and locales, built on react-day-picker.",
  "date-picker":
    "Material 3 docked date and date-range pickers for React: a field that opens a calendar, with form support, locales and disabled dates.",
  carousel: "Material 3 carousel for React with scroll snapping, masked edge items and parallax, in multi-browse, hero and uncontained layouts.",
  chart: "Zero-dependency Material 3 Expressive charts for React: area, line, bar, gapped donut/pie and sparkline with HCT color tokens, shape markers and keyboard scrubbing.",
  "code-block": "Copyable code blocks and tabbed code for React with icons, file names, line numbers and synced tabs. Plain text or Shiki-highlighted HTML.",
  select: "A Material 3 React select with single and multiple selection, wrapping chips, option icons, keyboard navigation, and five field styles.",
  pagination: "Accessible pagination for React with previous and next, collapsing page ranges, and buttons or links, styled with Material 3 tokens.",
  sidebar: "App sidebar for React that collapses to a Material 3 icon rail or off-canvas, becomes a drawer on phones, toggles with ⌘B and remembers its state.",
  "scroll-area":
    "Scroll area for React: native scrolling with slim Material 3 overlay scrollbars that appear on scroll or hover, and optional faded edges. Built on Base UI.",
  popover:
    "Popover for React: a small anchored Material 3 surface for share sheets, filters and details, with focus management and spring motion. Built on Base UI.",
  conversation:
    "AI chat log for React that sticks to the bottom while replies stream, lets go when you scroll up, and announces status changes without flooding screen readers.",
  message:
    "AI chat messages for React: Material 3 tonal user bubbles, flat assistant prose for any markdown renderer, a streaming caret, shaped avatars and copy actions.",
  "prompt-input":
    "AI prompt input for React: a growing textarea with file attachments, suggestion chips and a send button that morphs into stop while the reply streams.",
  "model-selector":
    "Choose an AI model and set its reasoning effort with a searchable React model selector built on Base UI.",
  "voice-input":
    "Voice input button for React AI apps: a Material 3 Expressive shape that swells and morphs with your voice, plus a Web Audio microphone level hook.",
  collapsible:
    "Accessible Material 3 Expressive collapsible disclosure for React in filled, outlined, tonal, pill, ghost and plain variants with spring height transitions.",
  "preview-card":
    "Accessible hover preview card for links and citations in React, styled with Material 3 Expressive tokens and spring motion on Base UI.",
  skeleton:
    "Material 3 Expressive skeleton placeholders and ShimmerText for React loading and active AI states, with reduced-motion support and zero dependencies.",
  reasoning:
    "Collapsible AI reasoning trace for React with Expressive's morphing loader in tertiary accent, live elapsed timer, auto-collapse and streaming a11y.",
  "tool-call":
    "Compact agent tool call card for React with six lifecycle states, collapsible JSON payloads, copy support and human-in-the-loop Approve / Deny controls.",
  sources:
    "Inline AI citation pills with hover preview cards and a collapsible sources tray for React, built on Base UI and Material 3 Expressive tokens.",
  plan:
    "Collapsible multi-step AI execution plan for React with pending, running, done, error and skipped states, progress rail and tertiary morph loader.",
  artifact:
    "AI artifact side panel for React with Preview and Code tabs, Copy, Download and Close actions; docks on desktop and becomes a bottom sheet on phones.",
  "ascii-peaks": "A monochrome ASCII mountain landscape for React with a striped arch, drifting stars and pointer parallax in pure SVG.",
  echo: "A rising heat wave of luminous SVG arches for React with adjustable curvature, grain, color and pointer parallax.",
  "neon-script": "Create a custom neon sign in React with hand-drawn SVG letters, shifting glass highlights and a replayable writing animation.",
  silk: "A flowing iridescent SVG background for React. Shift the folds with your pointer and keep the space behind your headline clear.",
  sunset: "Sunset is an interactive SVG background for React. Move the sun over a mountain lake and watch the ripples catch its reflection.",
  aurora: "Aurora is an interactive SVG background for React. Bend the northern lights across a starlit sky above a pine forest.",
  meadow: "Meadow is an interactive SVG background for React. Brush through a field of wildflowers as a windmill turns on the hill.",
  "mesh-gradient":
    "Animated mesh gradient for React in pure SVG: drifting blobs from your Material 3 color roles, with grain, warp and a pointer-following blob. No WebGL.",
  "topo-waves":
    "Topographic map background for React in pure SVG: paper-cut terrain bands or contour lines that drift, with a hill that rises under your pointer.",
  "dot-field":
    "Kinetic dot-matrix background for React in pure SVG: dots, diamonds or crosses with traveling wave crests and a magnetic cursor spotlight.",
  "warp-grid":
    "Retro perspective grid background for React in pure SVG: fly a wireframe valley between rolling hills toward a setting sun, steered by your pointer.",
  grain:
    "Film grain overlay for React from one tileable SVG noise texture: static or flickering, blended over gradients and photos, cheap even full screen.",
  liquid:
    "Liquid distortion for React with SVG filters: ripple text, images or cards like water, always on, on hover, or as a lens that follows the pointer.",
  goo:
    "Gooey metaball effects for React in SVG: Material 3 shapes that drift, merge and morph, plus a wrapper that melts your own elements together.",
  halftone:
    "Halftone filter for React in pure SVG: dot or line screens over photos, gradients and text, in a theme ink color or the content's own colors.",
  chromatic:
    "Chromatic aberration for React with SVG filters: text and images split into color fringes with pointer speed, hover or scroll, then spring back.",
};

/** One short line for each component's social card. */
const componentTaglines: Record<string, string> = {
  "voice-orb": "An audio-reactive ribbon or fog orb with custom colors and five voice states.",
  "context-meter": "Budget tokens for a prompt, reserve room for the reply and remove sources that push a request over its limit.",
  "agent-swarm": "Track parallel jobs, inspect worker output, cancel a task or retry a failed agent independently.",
  "generative-diff": "Review suggested changes to prose or code with per-edit accept, reject and undo actions.",
  "conversation-branch": "Explore alternate replies in a conversation tree and fork a new path from any message.",
  "checkpoint": "Preview saved versions, compare an earlier draft with the current one and restore a checkpoint.",
  "model-arena": "Send a shared prompt, compare streaming responses side by side and choose a winner.",
  "inline-assistant": "Edit a draft, request a change to a selection, review the replacement in context and undo it.",
  "ai-memory": "Choose which preferences an assistant uses. Add, edit, temporarily exclude or forget individual memories.",
  "live-transcript": "Follow a conversation with timed word highlights, speaker labels and a waveform you can scrub.",
  button: "Five styles, with shape morphing on press and toggle mode.",
  "icon-button": "Four styles and three widths, with toggle mode.",
  fab: "Three sizes, plus the extended FAB with a label.",
  chip: "Assist, suggestion, filter and input chips.",
  card: "Elevated, filled, outlined and tonal cards with inset media and spring press morph.",
  dialog: "Focus trapping, a scrim and spring enter and exit motion.",
  checkbox: "A springy check mark, indeterminate and error states.",
  "radio-group": "Radio buttons with arrow-key navigation.",
  slider: "The new bar handle, with single or range values.",
  switch: "The growing handle, optional icons and spring motion.",
  "text-field": "Five modern styles with floating or outside labels, adornments, clearable and password toggles.",
  "navigation-bar": "Bottom navigation with a springy indicator and badges.",
  "navigation-rail": "Collapsed or expanded navigation for larger screens.",
  "top-app-bar": "Small, center-aligned, medium and large, tinting on scroll.",
  progress: "Linear, wavy and circular; determinate or indeterminate.",
  snackbar: "One-at-a-time messages with an optional action.",
  tooltip: "Plain and rich tooltips with hover and keyboard triggers.",
  shape: "All 35 Material 3 Expressive shapes, morphing on springs.",
  loading: "The shape-morphing loader, plus five more variants.",
  "button-group": "Buttons that react to each other, and connected toggles.",
  "split-button": "A main action plus a menu that morphs open.",
  "fab-menu": "A FAB that springs open into related actions.",
  toolbar: "Floating and docked toolbars, standard or vibrant.",
  menu: "Icons, shortcuts, checkable items and submenus.",
  tabs: "Nine expressive tab designs with spring indicators.",
  list: "Standard and segmented lists with leading and trailing slots.",
  badge: "Dots and counts for icons, tabs and navigation.",
  divider: "Full-width and inset lines, horizontal or vertical.",
  "bottom-sheet": "Drag to dismiss, snap points and spring motion.",
  "side-sheet": "Filters and details that slide in from either edge.",
  "navigation-drawer": "Standard and modal drawers with a springy indicator.",
  table: "Sortable headers, selectable rows and numeric columns.",
  toast: "Stacked notifications with actions and promise states.",
  accordion: "Expandable sections with springy panels.",
  alert: "Inline messages that stay until they're resolved.",
  "alert-dialog": "Confirm consequential actions before they happen.",
  avatar: "Initials fallback, five sizes, any Material shape.",
  "file-tree": "Browse nested folders and select a file.",
  breadcrumb: "Where this page sits in the hierarchy.",
  calendar: "Single, multiple and range selection, keyboard first.",
  "date-picker": "A field that opens a calendar, for dates and ranges.",
  carousel: "Snapping items with masked edges and parallax.",
  chart: "Area, line, bar, donut and sparkline charts from your seed color.",
  "code-block": "Copyable snippets and synced tabs, with icons.",
  select: "Pick one option or choose several with chips.",
  pagination: "Move through pages, with collapsing ranges.",
  sidebar: "Collapses to an icon rail, becomes a drawer on phones.",
  "scroll-area": "Native scrolling with slim overlay scrollbars.",
  popover: "Anchored surfaces for more than a tooltip.",
  conversation: "A chat log that follows the reply as it streams.",
  message: "Tonal bubbles, flat prose and a streaming caret.",
  "prompt-input": "A growing prompt with a send button that morphs to stop.",
  "model-selector": "Pick a model and set its reasoning effort.",
  "voice-input": "A mic whose shape swells with your voice.",
  collapsible: "Single expandable disclosure in six variants on spatial springs.",
  "preview-card": "Hover destination previews without disrupting focus.",
  skeleton: "Calm loading bars and tertiary ShimmerText.",
  "chain-of-thought": "Inspect the searches, tools and sources behind an AI reply.",
  reasoning: "Collapsible \"Thinking…\" trace with morph loader and timer.",
  "tool-call": "Six tool states, JSON payloads and Approve / Deny.",
  sources: "Inline citation pills with hover previews and sources tray.",
  plan: "Multi-step agent progress with tertiary active states.",
  artifact: "Preview / Code side panel that becomes a sheet on phones.",
  "ascii-peaks": "Drift past mountains drawn in ASCII under an arch of light.",
  echo: "Grainy arches of light rise like heat waves.",
  "neon-script": "Your words in neon, stroke by stroke.",
  silk: "Iridescent folds with room for a headline.",
  sunset: "A mountain lake at golden hour.",
  aurora: "Ribbons of light over a midnight forest.",
  meadow: "A breeze through the wildflowers.",
  "mesh-gradient": "Drifting gradients from your color roles.",
  "topo-waves": "A living topographic map, cut from paper.",
  "dot-field": "A kinetic matrix that blooms under your cursor.",
  "warp-grid": "Fly a wireframe valley toward the setting sun.",
  grain: "Film grain from one SVG noise tile.",
  liquid: "Ripple anything like it's under water.",
  goo: "Material shapes that melt into each other.",
  halftone: "Print-style dots over photos and gradients.",
  chromatic: "Color fringes that follow your pointer.",
};

const groupSeeds: Record<string, Seed> = {
  Actions: "signature",
  "Selection & input": "blue",
  Navigation: "blue",
  Containment: "coral",
  Communication: "green",
  AI: "rose",
};

function componentTitle(name: string) {
  const full = `${name}: Material 3 Expressive React component`;
  return full.length + TITLE_SUFFIX.length <= 60 ? full : `${name}: M3 Expressive React component`;
}

const componentPages: Array<Omit<PageSeo, "section">> = groups.flatMap((group) =>
  group.items.map((slug) => {
    const name = titles[slug] ?? slug;
    return {
      path: `/docs/components/${slug}`,
      name,
      title: componentTitle(name),
      description: componentDescriptions[slug] ?? "",
      og: {
        seed: groupSeeds[group.title] ?? "signature",
        art: { component: slug },
        eyebrow: `Component · ${group.title}`,
        headline: name,
        subtitle: componentTaglines[slug],
        command: `npx @grenishrai/expressive add ${slug}`,
      },
    };
  }),
);

/**
 * The shader gallery and viewers (/shaders). Shaders are in preview and live outside the docs, so
 * these pages stay out of the sitemap, search and Markdown copies: this is only for their social cards.
 */
const shaderPages: Array<Omit<PageSeo, "section">> = [
  {
    path: "/shaders",
    name: "Shaders",
    title: "Shaders: live SVG effects for React",
    description:
      "Explore interactive SVG scenery, gradients, film grain, liquid ripples, goo, halftone and chromatic aberration for React.",
    og: { seed: "amber", art: { component: "mesh-gradient" }, eyebrow: "Shaders · Preview", headline: "Shaders", subtitle: "Interactive scenery and effects in pure SVG." },
  },
  ...shaders.map((slug) => {
    const name = titles[slug] ?? slug;
    return {
      path: `/shaders/${slug}`,
      name,
      title: `${name} shader for React`,
      description: componentDescriptions[slug] ?? "",
      og: {
        seed: "amber" as const,
        art: { component: slug },
        eyebrow: "Shader · Preview",
        headline: name,
        subtitle: componentTaglines[slug],
        command: `npx @grenishrai/expressive add ${slug}`,
      },
    };
  }),
];

const installGuidePages: PageSeo[] = FRAMEWORK_GUIDES.map((guide) => ({
  path: `/docs/installation/${guide.slug}`,
  name: guide.name,
  title: guide.slug === "manual" ? "Manual installation" : `Install Expressive in ${guide.name}`,
  description: guide.description,
  section: "Getting started",
  og: {
    seed: "amber",
    art: "install",
    eyebrow: "Installation",
    headline: guide.name,
    subtitle: guide.tagline,
    command: guide.slug === "manual" ? "npm install @base-ui/react" : "npx @grenishrai/expressive init",
  },
}));

const sectionOf = (path: string) => docsNav.find((section) => section.links.some((link) => link.href === path))?.title;

export const PAGES: Record<string, PageSeo> = Object.fromEntries(
  [
    {
      path: "/",
      name: "Expressive",
      title: "Expressive: Material 3 Expressive components for React",
      description: SITE.description,
      og: { seed: "signature", art: "home", eyebrow: "Material 3 Expressive for React", headline: "One color. A whole design system." },
    } satisfies PageSeo,
    {
      path: "/blocks",
      name: "Blocks",
      title: "Blocks: Ready-to-use Material 3 Expressive screens & AI blocks",
      description:
        "12 ready-to-use Material 3 Expressive screens for React and Tailwind CSS: authentication, AI chatbox, copilot, voice assistant, analytics dashboard, music player, settings, file manager, calendar scheduler, onboarding and photo gallery.",
      og: {
        seed: "signature",
        art: "blocks",
        eyebrow: "Blocks",
        headline: "Ready-to-use Expressive blocks",
        subtitle: "12 complete screens for auth, AI, dashboards, media and productivity — one seed, copy or install.",
      },
    } satisfies PageSeo,
    ...docs,
    ...installGuidePages,
    ...componentPages,
    ...shaderPages,
  ].map((page): [string, PageSeo] => [
    page.path,
    {
      ...page,
      section: page.path === "/" ? undefined : ("section" in page && typeof page.section === "string" ? page.section : sectionOf(page.path)),
    },
  ]),
);

/** Every indexable path, in navigation order. */
export const PATHS = [
  "/",
  "/blocks",
  ...docsNav.flatMap((section) =>
    section.links.flatMap((link) =>
      link.href === "/docs/installation"
        ? [link.href, ...installGuidePages.map((guide) => guide.path)]
        : [link.href],
    ),
  ),
];

/** Absolute URL; the root has no trailing slash, matching the canonical Next.js emits. */
export const absoluteUrl = (path: string) => (path === "/" ? SITE.url : new URL(path, SITE.url).toString());

/** Where the Markdown copy of a page is published (written by scripts/postbuild.mjs). */
export const markdownPath = (path: string) => (path === "/" ? "/index.md" : `${path}.md`);

export function fullTitle(page: PageSeo) {
  return page.path === "/" ? page.title : page.title + TITLE_SUFFIX;
}

export function getPage(path: string) {
  const page = PAGES[path];
  if (!page) throw new Error(`No SEO entry for ${path}`);
  return page;
}

/** Complete metadata for a page: title, description, canonical URL, social cards and its Markdown alternate. */
export function pageMetadata(path: string): Metadata {
  const page = getPage(path);
  const title = fullTitle(page);
  return {
    title: path === "/" ? { absolute: page.title } : page.title,
    description: page.description,
    alternates: { canonical: path, types: { "text/markdown": markdownPath(path) } },
    openGraph: {
      type: path === "/" ? "website" : "article",
      url: path,
      title,
      description: page.description,
      siteName: SITE.name,
      locale: SITE.locale,
    },
    twitter: { card: "summary_large_image", title, description: page.description },
  };
}

// --- Structured data (schema.org JSON-LD) -------------------------------------

const person = { "@type": "Person", name: SITE.author.name, url: SITE.author.url } as const;
const WEBSITE_ID = `${SITE.url}/#website`;

/** URL of a page's generated Open Graph card. */
export const ogImagePath = (path: string) => (path === "/" ? "/opengraph-image" : `${path}/opengraph-image`);

/** Visible and structured breadcrumb trail: Docs, then the page (the home page has none). */
export function breadcrumbs(path: string): Array<{ name: string; path: string }> {
  if (path === "/") return [];
  const trail = [{ name: "Docs", path: "/docs" }];
  if (path !== "/docs") trail.push({ name: getPage(path).name, path });
  return trail;
}

export function siteJsonLd() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": WEBSITE_ID,
      name: SITE.name,
      url: SITE.url,
      description: SITE.description,
      inLanguage: "en",
      publisher: person,
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareSourceCode",
      name: "Expressive",
      description: SITE.description,
      url: SITE.url,
      codeRepository: SITE.github,
      programmingLanguage: ["TypeScript", "React"],
      runtimePlatform: "React 19",
      license: "https://opensource.org/licenses/MIT",
      author: person,
      keywords: ["Material 3 Expressive", "React", "Tailwind CSS", "design system", "components", "Base UI"],
    },
  ];
}

export function pageJsonLd(path: string) {
  const page = getPage(path);
  const items = [{ name: SITE.name, path: "/" }, ...breadcrumbs(path)];
  return [
    {
      "@context": "https://schema.org",
      "@type": "TechArticle",
      headline: page.title,
      description: page.description,
      url: absoluteUrl(path),
      mainEntityOfPage: absoluteUrl(path),
      image: absoluteUrl(ogImagePath(path)),
      inLanguage: "en",
      author: person,
      publisher: person,
      isPartOf: { "@id": WEBSITE_ID },
      ...(page.section ? { articleSection: page.section } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.name, item: absoluteUrl(item.path) })),
    },
  ];
}

export function faqJsonLd(faq: ReadonlyArray<{ q: string; a: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
}
