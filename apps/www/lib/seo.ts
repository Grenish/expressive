import { BLOCKS, type BlockSlug } from "@/lib/blocks";
import type { Metadata } from "next";
import { docsNav } from "@/lib/docs-nav";
import { SITE_SEED } from "@/lib/brand";
import { FRAMEWORK_GUIDES } from "@/lib/install-guides";
import { GITHUB_URL, NPM_URL, SITE_URL } from "@/lib/links";
import { pageDates } from "@/lib/page-dates";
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
    "Copy open-source Material 3 Expressive components into React and Tailwind CSS v4. Explore AI chat UI, app templates, spring motion and seed-based themes.",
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
  | { framework: string; cssEntry: string }
  | { component: string };

export interface PageSeo {
  updated?: string;
  path: string;
  /** Title without the site suffix (the home page's is absolute). */
  title: string;
  /** Short name for breadcrumbs and cards. */
  name: string;
  description: string;
  /** Search section for a docs or block page. */
  section?: string;
  /** `subtitle` overrides the card line derived from the description. */
  og: { seed: Seed; art: OgArt; eyebrow: string; headline: string; subtitle?: string; command?: string };
}

const docs: Array<Omit<PageSeo, "section">> = [
  {
    path: "/docs",
    name: "Introduction",
    title: "Material 3 Expressive for React developers",
    description:
      "Start with Material 3 Expressive in React. Learn how the CLI copies components into your app and how color, shape, typography and motion work together.",
    og: { seed: "signature", art: "intro", eyebrow: "Documentation", headline: "Getting started", subtitle: "Build your first theme and add a component." },
  },
  {
    path: "/docs/why",
    name: "Why Expressive",
    title: "Expressive vs MUI, shadcn/ui and Material Web",
    description:
      "Compare styling, source ownership and accessibility across React UI libraries. See when Expressive fits and how to migrate from MUI or shadcn/ui.",
    og: { seed: "signature", art: "why", eyebrow: "Getting started", headline: "Why Expressive", subtitle: "Compare libraries and plan a migration." },
  },
  {
    path: "/docs/installation",
    name: "Installation",
    title: "Install Material 3 Expressive in React",
    description:
      "Set up React and Tailwind CSS v4 with the Expressive CLI. Choose Next.js, Vite, TanStack Start, Laravel, React Router, Astro or a manual setup.",
    og: { subtitle: "Choose a framework and add your first component.", seed: "amber", art: "install", eyebrow: "Getting started", headline: "Installation", command: "npx @grenishrai/expressive init" },
  },
  {
    path: "/docs/cli",
    name: "CLI",
    title: "Expressive CLI commands for React projects",
    description:
      "Initialize a React project, add components, rebuild a theme and compare local changes with the registry. See CLI flags and package manager examples.",
    og: { subtitle: "Initialize, add components and compare changes.", seed: "amber", art: "cli", eyebrow: "Getting started", headline: "The Expressive CLI", command: "npx @grenishrai/expressive add button" },
  },
  {
    path: "/docs/theming",
    name: "Theming",
    title: "Material 3 design tokens for Tailwind CSS v4",
    description:
      "Create a React theme with color, type, corner, motion and elevation tokens. See how Expressive generates CSS variables for Tailwind CSS v4.",
    og: { subtitle: "One theme for color, type, corners and motion.", seed: "rose", art: "theming", eyebrow: "Getting started", headline: "Theming" },
  },
  {
    path: "/docs/agent-skills",
    name: "Agent skills",
    title: "Expressive skills for Claude Code and Codex",
    description:
      "Install coding agent skills for Material 3 Expressive. Give Claude Code and Codex guidance on React components, design tokens, motion and accessibility.",
    og: { subtitle: "Teach coding agents your design system.", seed: "green", art: "agents", eyebrow: "Getting started", headline: "Agent skills", command: "npx skills add Grenish/expressive" },
  },
  {
    path: "/docs/changelog",
    name: "Changelog",
    title: "Expressive release notes and changelog",
    description:
      "Track new React components, CLI changes, registry updates and bug fixes. Browse dated releases for the AI kit, blocks and SVG effects.",
    og: {
      seed: "signature",
      art: "changelog",
      eyebrow: "Getting started",
      headline: "Changelog",
      subtitle: "Component releases, registry updates and fixes.",
    },
  },
  {
    path: "/docs/ai",
    name: "AI components",
    title: "React AI components for chat and agent UIs",
    description:
      "Build a React chat interface with streaming messages, prompt input, model selection and citations. Add tool approvals, voice and artifact previews.",
    og: {
      seed: "rose",
      art: "ai",
      eyebrow: "AI",
      headline: "AI components",
      subtitle: "Streaming chat, tool approvals and voice.",
    },
  },
  {
    path: "/docs/color",
    name: "Color",
    title: "Material 3 Expressive color palette from a seed",
    description:
      "Make a Material 3 Expressive color palette from one seed: five tonal palettes, every role in light and dark, nine variants, as Tailwind CSS v4 variables.",
    og: { seed: "signature", art: "color", eyebrow: "Foundations", headline: "Color from one seed", subtitle: "Five palettes, nine variants and every color role." },
  },
  {
    path: "/docs/typography",
    name: "Typography",
    title: "Material 3 type scale for Tailwind CSS v4",
    description:
      "Explore all 15 Material 3 type roles and their emphasized variants. Apply Tailwind utilities and adapt the scale to variable fonts such as Roboto Flex.",
    og: { subtitle: "Fifteen roles from display to label.", seed: "rose", art: "typography", eyebrow: "Foundations", headline: "Typography" },
  },
  {
    path: "/docs/shape",
    name: "Shape",
    title: "Material 3 shape scale and corner tokens",
    description:
      "The Material 3 corner scale from none to full as design tokens and Tailwind utilities, with corners that morph on press. The 35 shapes live on Shape.",
    og: { seed: "coral", art: "shape", eyebrow: "Foundations", headline: "Corner tokens", subtitle: "From square corners to pills that morph on press." },
  },
  {
    path: "/docs/motion",
    name: "Motion",
    title: "Material 3 Expressive motion: spring tokens",
    description:
      "Spring motion tokens from Material 3 Expressive for React and CSS: expressive, standard, tactile, fluid and gooey springs, with Motion or GSAP, and reduced motion built in.",
    og: { seed: "blue", art: "motion", eyebrow: "Foundations", headline: "Spring motion", subtitle: "Expressive, standard, tactile, fluid and gooey springs for React and CSS." },
  },
  {
    path: "/docs/elevation",
    name: "Elevation",
    title: "Material 3 elevation and tonal surfaces",
    description:
      "Compare six Material 3 elevation levels. Combine tonal surface colors and shadows with design tokens and Tailwind CSS utilities in React.",
    og: { seed: "green", art: "elevation", eyebrow: "Foundations", headline: "Elevation", subtitle: "Six levels of depth through tone and shadow." },
  },
  {
    path: "/docs/interaction",
    name: "Interaction",
    title: "Material 3 ripples, focus and state layers",
    description:
      "Preview hover, focus, press and drag feedback in React. Apply Material 3 state layers, pointer ripples and keyboard focus rings with interaction tokens.",
    og: { subtitle: "See how controls respond to touch and keyboard.", seed: "blue", art: "interaction", eyebrow: "Foundations", headline: "Interaction" },
  },
  {
    path: "/docs/accessibility",
    name: "Accessibility",
    title: "Accessibility in Material 3 React components",
    description:
      "Check keyboard navigation, focus handling, screen reader labels and reduced motion. Learn which accessibility details to test in your own React app.",
    og: { seed: "blue", art: "accessibility", eyebrow: "Foundations", headline: "Accessibility", subtitle: "Focus, keyboard controls and reduced motion." },
  },
];

// Search copy is separate from the shorter names and captions used in the UI.
const searchCopy: Record<string, { title: string; description: string }> = {
  "button": {
    title: "React buttons with Material 3 press motion",
    description: "Try filled, tonal, outlined, text and elevated buttons in React. Copy the source for toggle states, icon sizes and corners that morph on press.",
  },
  "icon-button": {
    title: "React icon buttons and toggle buttons",
    description: "Build compact Material 3 actions with Button and ToggleButton. Compare sizes, widths and styles, and migrate from the deprecated IconButton aliases.",
  },
  "button-group": {
    title: "React button groups and segmented controls",
    description: "Group related React actions with responsive press effects, or connect buttons into a segmented control for single or multiple selection.",
  },
  "split-button": {
    title: "React split button with a dropdown menu",
    description: "Pair a primary action with a menu of alternatives. Try a Material 3 split button in React and copy the trigger, menu and keyboard behavior.",
  },
  "fab": {
    title: "React floating action button and extended FAB",
    description: "Add a floating action button to a React screen. Compare three Material 3 FAB sizes and an extended button with an icon and a text label.",
  },
  "fab-menu": {
    title: "React FAB menu for related actions",
    description: "Expand a floating action button into a menu of related shortcuts. Explore the React example, motion settings and accessible labels.",
  },
  "chip": {
    title: "React chips for filters, input and suggestions",
    description: "Try all four Material 3 chip types in React. Toggle filter chips, remove input chips and surface suggestions or quick actions with Tailwind CSS.",
  },
  "calendar": {
    title: "React calendar with date range selection",
    description: "Build a calendar with react-day-picker and Material 3 styling. Try single dates, multiple dates, ranges, disabled days and localized labels.",
  },
  "checkbox": {
    title: "React checkbox with an indeterminate state",
    description: "Show partial selections with a Material 3 checkbox for React. Explore checked, unchecked, mixed and error states with keyboard controls.",
  },
  "date-picker": {
    title: "React date picker and date range picker",
    description: "Pick a date or a range by typing, dragging or winding through the months. A Material 3 React date picker with locales, disabled dates and form values.",
  },
  "time-picker": {
    title: "React time picker with a springy clock dial",
    description: "Pick a time by dragging soft clock hands or typing it. A Material 3 React time picker with 12 or 24 hours, minute steps, opening hours and form values.",
  },
  "menu": {
    title: "React dropdown menu with nested submenus",
    description: "Build a keyboard-friendly React menu with grouped commands, checkbox items, radio choices and nested submenus using Base UI.",
  },
  "search": {
    title: "React search bar with docked and full-screen results",
    description: "A Material 3 search bar that opens into results, full-screen on phones. Matches words in any order, or searches your server. With groups and shortcuts.",
  },
  "command-palette": {
    title: "React command palette with nested pages",
    description: "Open every action and page of your React app with ⌘K. A Material 3 command palette with groups, nested pages, links and fast matching on Base UI.",
  },
  "otp-field": {
    title: "React OTP input with loading, success and error states",
    description: "Take a one-time code or PIN in React. Paste it, autofill it from a text message, and show whether it’s right with Material 3 spring motion.",
  },
  "rating": {
    title: "React star rating with half steps and custom shapes",
    description: "Rate by pressing, dragging or typing a number. A Material 3 React rating with stars, hearts or 35 other shapes, half steps and read-only averages.",
  },
  "message-bubble": {
    title: "React chat message bubbles with reactions",
    description: "Material 3 chat bubbles for React: grouped by sender, with avatars, animated reactions, replies, photos, a typing indicator and delivery status.",
  },
  "message-input": {
    title: "React chat input with mentions and files",
    description: "A message composer for React chats: text that grows, @mentions, photos, videos, files, voice messages and replies. Paste or drop files, Enter sends.",
  },
  "reaction-button": {
    title: "React reaction button with animated faces",
    description: "Like, or hover and hold for more, as on Facebook. A Material 3 reaction button whose icon morphs into the laugh, heart or tear you choose.",
  },
  "number-field": {
    title: "React number input with plus and minus buttons",
    description: "Enter a quantity, price or temperature, or step it with buttons and arrow keys. A Material 3 number field with units, limits and hold to repeat.",
  },
  "radio-group": {
    title: "React radio group for forms",
    description: "Let people choose one option in a form. See how Material 3 radio buttons handle keyboard navigation, disabled choices and controlled React values.",
  },
  "combobox": {
    title: "React combobox with search and async items",
    description: "Filter long lists as you type, or search on your server. Try groups, loading states and removable chips in a Material 3 combobox built on Base UI.",
  },
  "select": {
    title: "React select with multiple values and chips",
    description: "Select one or more options in a React form. Compare five field styles, wrapping chips and keyboard controls with a Base UI example.",
  },
  "slider": {
    title: "React slider and dual-thumb range slider",
    description: "Adjust one value or a range with Material 3 bar handles. Try keyboard input, steps and controlled values in a React slider built on Base UI.",
  },
  "switch": {
    title: "React toggle switch with Material 3 motion",
    description: "Turn a setting on or off immediately with a React switch. Try optional icons, a growing thumb, spring motion and keyboard interaction.",
  },
  "text-field": {
    title: "React text fields and multiline inputs",
    description: "Compare five Material 3 text field styles in React. Add floating labels, password visibility, character counts or an automatically growing textarea.",
  },
  "breadcrumb": {
    title: "React breadcrumbs with router links",
    description: "Show a page’s location in a React app with accessible breadcrumb navigation. Use router links and mark the current page for screen readers.",
  },
  "file-tree": {
    title: "React file tree with keyboard navigation",
    description: "Browse nested folders and files with arrow keys and typeahead. Control selection and expansion in React with Material 3 file icons.",
  },
  "navigation-bar": {
    title: "React bottom navigation bar with badges",
    description: "Build mobile navigation in React with labeled destinations, icons and badges. See how the Material 3 active indicator moves between tabs.",
  },
  "navigation-drawer": {
    title: "React navigation drawer for app menus",
    description: "Compare standard and modal navigation drawers for React. Group destinations under headings and add badges and an animated active indicator.",
  },
  "navigation-rail": {
    title: "React navigation rail for tablet and desktop",
    description: "Switch between compact and expanded side navigation. Build a Material 3 rail in React with icons, labels and space for a floating action button.",
  },
  "pagination": {
    title: "React pagination with page links",
    description: "Navigate long result sets with previous and next controls, numbered page links and ellipses. See the React API and accessible labels.",
  },
  "sidebar": {
    title: "Collapsible React sidebar and mobile drawer",
    description: "Build a responsive app sidebar that collapses to an icon rail or opens as a mobile drawer. Toggle it by keyboard and remember the expanded state.",
  },
  "tabs": {
    title: "React tabs with animated indicators",
    description: "Compare nine React tab designs, including underline, pill, segmented and folder tabs. Explore keyboard navigation and animated active indicators.",
  },
  "toolbar": {
    title: "React floating and docked toolbars",
    description: "Group commands in a floating or docked Material 3 toolbar. Try horizontal and vertical layouts with arrow-key navigation in React.",
  },
  "top-app-bar": {
    title: "React top app bar with scroll behavior",
    description: "Compare small, centered, medium and large Material 3 app bars in React. Add navigation and actions and change the bar’s tint on scroll.",
  },
  "accordion": {
    title: "React accordion with animated panels",
    description: "Group expandable sections in a React accordion. Try single and multiple open panels, keyboard navigation and spring transitions with Base UI.",
  },
  "avatar": {
    title: "React avatars, initials and avatar groups",
    description: "Display a profile photo with an initials fallback. Compare five avatar sizes, 35 Material shapes and grouped avatars in React.",
  },
  "bottom-sheet": {
    title: "React bottom sheet with drag and snap points",
    description: "Open a modal sheet from the bottom of a React screen. Configure snap points, a drag handle, swipe dismissal and keyboard focus.",
  },
  "card": {
    title: "React cards with Material 3 layouts",
    description: "Compare elevated, filled, outlined and tonal cards. Build a React card with inset media, a horizontal layout, selection or press feedback.",
  },
  "carousel": {
    title: "React carousel with scroll snapping",
    description: "Try multi-browse, hero and uncontained Material 3 carousels in React. See how masked edges, scroll snapping and parallax affect each layout.",
  },
  "chart": {
    title: "React line, area, bar and donut charts",
    description: "Plot data in React without a chart library. Try seed-based colors, Material shape markers, rounded donut segments and keyboard scrubbing.",
  },
  "code-block": {
    title: "React code blocks with syntax highlighting",
    description: "Show copyable code examples in React. Group languages into tabs, add line numbers and render plain text or highlighted HTML from Shiki.",
  },
  "collapsible": {
    title: "React collapsible panels with spring motion",
    description: "Reveal supporting details with a single disclosure. Compare six React variants, compose custom triggers and animate panel height with Base UI.",
  },
  "dialog": {
    title: "Accessible React modal dialog with Base UI",
    description: "Open a Material 3 dialog with a scrim, focus trapping and spring transitions. Copy the React example and review dismissal and focus behavior.",
  },
  "divider": {
    title: "React horizontal and vertical dividers",
    description: "Separate groups of content with Material 3 dividers in React. Compare full-width and inset lines and use separator semantics for assistive technology.",
  },
  "list": {
    title: "React lists with Material 3 list items",
    description: "Build one-, two- and three-line React list items. Compare standard and segmented layouts with leading icons, supporting text and trailing actions.",
  },
  "popover": {
    title: "React popover with anchored content",
    description: "Anchor a share panel, filter form or details view to a React trigger. See how Base UI manages focus, placement and dismissal.",
  },
  "preview-card": {
    title: "React link preview card on hover or focus",
    description: "Preview a destination before opening a link. Try a React preview card with hover and keyboard focus triggers, delays and spring motion.",
  },
  "scroll-area": {
    title: "React scroll area with overlay scrollbars",
    description: "Keep native scrolling and style the scrollbars in React. Try slim Material 3 overlays, hover feedback and optional fades at the edges.",
  },
  "side-sheet": {
    title: "React side sheet for filters and details",
    description: "Slide a modal panel in from either edge of a React app. Compose a header, scrollable body and actions with swipe dismissal and focus trapping.",
  },
  "table": {
    title: "React data table with sorting and selection",
    description: "Build a Material 3 table with sortable headers, row selection and aligned numeric columns. Try the React example and copy the source.",
  },
  "alert": {
    title: "React inline alerts with actions and dismissal",
    description: "Show success, info, warning or error messages beside the affected content. Compare three React alert styles with actions and screen reader support.",
  },
  "alert-dialog": {
    title: "React alert dialog for confirmation",
    description: "Ask for confirmation before a consequential action. Use a React alert dialog that traps focus and stays open when someone clicks outside.",
  },
  "badge": {
    title: "React notification badges and counts",
    description: "Attach a dot or numeric count to an icon, tab or navigation item. Cap large counts and provide accessible labels in React.",
  },
  "loading": {
    title: "Material 3 Expressive loading indicators",
    description: "Try a morphing Material 3 loader in React alongside circular, wavy, spinning shape and bouncing dot variants. Review reduced motion behavior.",
  },
  "progress": {
    title: "React linear and circular progress indicators",
    description: "Show measurable progress or an indeterminate wait with straight, wavy and circular Material 3 indicators. See the React props and motion options.",
  },
  "gauge": {
    title: "React gauge and speedometer component",
    description: "Show speed, battery, temperature or load on a React dial with a springy needle, tick marks, colored zones, half or full sweeps and live updates.",
  },
  "skeleton": {
    title: "React skeleton loaders and shimmer text",
    description: "Reserve space while content loads. Build React skeleton placeholders with a subtle shimmer and see how the animation respects reduced motion.",
  },
  "snackbar": {
    title: "React snackbar with an undo action",
    description: "Show one short confirmation at a time with the useSnackbar hook. Add an optional action and announce status changes to screen readers.",
  },
  "toast": {
    title: "React toast notifications for async actions",
    description: "Stack dismissible React toasts with titles, actions and status icons. Follow a promise from loading to success or failure in one notification.",
  },
  "tooltip": {
    title: "React tooltips for hover and keyboard focus",
    description: "Add a short label or a rich explanation to an action. Try Material 3 tooltips with pointer and keyboard triggers, built on Base UI for React.",
  },
  "agent-swarm": {
    title: "React dashboard for parallel AI agents",
    description: "Follow several agent tasks in one React view. Show progress, inspect worker output and retry or cancel an individual task.",
  },
  "ai-memory": {
    title: "React AI memory editor with privacy controls",
    description: "Let people inspect and edit saved assistant memories. Build a React interface to exclude an item temporarily or forget it permanently.",
  },
  "artifact": {
    title: "React artifact panel for AI chat",
    description: "Preview generated content beside an AI conversation. Switch between code and preview in a React panel that becomes a bottom sheet on mobile.",
  },
  "chain-of-thought": {
    title: "React timeline for AI reasoning steps",
    description: "Display a sequence of agent steps with live progress, expandable tool results, source previews and retry controls in a React timeline.",
  },
  "checkpoint": {
    title: "React version history and draft checkpoints",
    description: "Compare a saved draft with the current version and restore an earlier checkpoint. Try the React preview and copy the version controls.",
  },
  "context-meter": {
    title: "React context window and token meter",
    description: "Show how much of a model’s context window is in use. Reserve space for a reply and remove sources to bring a React prompt under budget.",
  },
  "conversation": {
    title: "React chat log for streaming AI replies",
    description: "Follow a streaming reply until the reader scrolls up. Build a React chat log that respects scroll position and announces new messages.",
  },
  "conversation-branch": {
    title: "React conversation branches for AI chat",
    description: "Let readers switch between alternative replies without losing their place. See the React controls for navigating branches in an AI conversation.",
  },
  "generative-diff": {
    title: "React AI text diff with accept and reject",
    description: "Review AI edits to code or prose in React. Pass the text before and after, let people accept or reject each change, and get the merged text back.",
  },
  "inline-assistant": {
    title: "React inline AI writing assistant",
    description: "Bring AI editing actions to selected text. Preview a proposed rewrite and let the writer apply or dismiss it without leaving the React editor.",
  },
  "live-transcript": {
    title: "React live transcript with audio scrubbing",
    description: "Follow speech word by word with a time-aligned transcript and waveform. Scrub through audio and highlight the current word in React.",
  },
  "message": {
    title: "React chat message bubbles and actions",
    description: "Render user and assistant messages in React with avatars, action controls and space for a Markdown renderer. Add a caret while text streams.",
  },
  "image-generation": {
    title: "React AI image generation component",
    description: "Show an AI image from noise to finished in React, with streamed partial images, step progress or elapsed time, cancel, retry and download.",
  },
  "model-arena": {
    title: "React AI model comparison view",
    description: "Compare answers from different AI models side by side in React. Explore the response layout, comparison controls and component API.",
  },
  "model-selector": {
    title: "React AI model picker with search",
    description: "Search a list of AI models and choose which one handles the next prompt. Explore the React model selector, its props and keyboard controls.",
  },
  "plan": {
    title: "React AI task plan and progress tracker",
    description: "Show an agent’s plan as a list of steps with progress and status updates. Copy the React example and adapt it to your task data.",
  },
  "file-upload": {
    title: "React file upload with drag and drop and progress",
    description: "Drop, pick or paste files in React and watch each one go up. Progress, cancel, retry, photo tiles and size limits, for forms or your own storage.",
  },
  "color-picker": {
    title: "React color picker with a color wheel and swatches",
    description: "Pick a color from a soft wheel in React. A form field with a dialog, or the wheel on its own, with opacity, swatches, an eyedropper and typed CSS colors.",
  },
  "rolling-number": {
    title: "React rolling number counter animation",
    description: "Roll prices, totals and stats to their next value digit by digit in React. Springs, currencies, percents and any language, with plain text at rest.",
  },
  "text-marker": {
    title: "React text highlighter with hand-drawn marks",
    description: "Highlight, underline, circle or strike out words in React with ink that draws itself. 11 hand-drawn marks that follow wrapped text and your theme.",
  },
  "empty-state": {
    title: "React empty state with an animated character",
    description: "Fill empty lists, searches without results, errors and offline pages in React. A small Material 3 character morphs between five scenes.",
  },
  "stepper": {
    title: "React stepper for checkouts and multi-step forms",
    description: "Show progress through a checkout or setup in React. Horizontal and vertical steps with content, errors and optional steps, in Material 3 motion.",
  },
  "swipe-actions": {
    title: "React swipe actions for list rows",
    description: "Swipe a row to archive, delete or mark it in React. Springy Material 3 actions for touch, mouse and keyboard, with neighbors that come along.",
  },
  "task-queue": {
    title: "React message queue for AI agents",
    description: "Line up prompts while an AI agent is still working. Edit, reorder, pause or send queued messages right away, above any React prompt input.",
  },
  "mentions": {
    title: "React @ mentions and slash commands for AI prompts",
    description: "Type @ to add files or people to a prompt, or / to run a command. Works with any React textarea, keeps plain text and loads results from a server.",
  },
  "questionnaire": {
    title: "React questionnaire for AI agents that ask first",
    description: "Let an AI agent ask before it starts. One question at a time, with choices, picture cards or free text, number keys and a summary of the answers.",
  },
  "prompt-input": {
    title: "React AI prompt input with file attachments",
    description: "Compose a prompt in a growing React text field with file attachments, @ mentions, slash commands and a send button that turns into stop.",
  },
  "reasoning": {
    title: "React AI reasoning disclosure",
    description: "Show a collapsible reasoning trace alongside an AI reply. Follow streaming updates and animate the panel with Material 3 spring motion.",
  },
  "sources": {
    title: "React source citations for AI answers",
    description: "Connect AI answers to their references with a React sources component. Explore citation previews and links to the original material.",
  },
  "tool-call": {
    title: "React AI tool calls and approval controls",
    description: "Show a tool’s inputs, execution state and result in React. Add approval controls so people can review a proposed action before it runs.",
  },
  "voice-input": {
    title: "React microphone button for voice input",
    description: "Connect a React mic button to your speech recognition service. Use the Web Audio hook to animate volume, listening and transcription states.",
  },
  "voice-orb": {
    title: "Audio-reactive React voice orb",
    description: "Connect audio levels to a React voice assistant orb. Compare ribbon and fog effects and preview five voice states with Material 3 colors.",
  },
  "paper-crane": {
    title: "Origami animation for React: fold a card into a paper crane",
    description: "Turn any React card into a paper crane that folds itself, flies around the page and unfolds again. Follows real creases, drawn in SVG.",
  },
  umbra: {
    title: "Umbra liquid gradient background animation in SVG for React",
    description: "Put flowing ribbons of black or white ink over soft light behind a React hero. Pick your colors, stir it with the pointer and hold to close it. Pure SVG.",
  },
  ethereal: {
    title: "Animated warm gradient background in SVG for React",
    description: "Add soft glints of gold and pink to a coral background with Ethereal. Try three SVG palettes, adjust the grain and guide the light with a pointer or touch.",
  },
  cloudscape: {
    title: "Animated SVG cloud background for React",
    description: "Put towering twilight clouds behind a React hero. Layers of SVG cloud drift and part as you move, under small stars. Try dawn and moonlight too.",
  },
  "milky-way": {
    title: "Milky Way galaxy background animation in SVG for React",
    description: "Add an animated Milky Way to React: glowing gas, dark dust and stars with real depth. Fly out of the galaxy to see the whole spiral, in pure SVG.",
  },
  guilloche: {
    title: "Guilloché engraved SVG lettering for React",
    description: "Fill a word with interwoven curves and spinning rosettes in SVG. Turn the pattern with your pointer and try antique gold, silver or ink on paper.",
  },
  nebula: {
    title: "Nebula gradient background animation in SVG for React",
    description: "Add a glowing space background to React: a ring, a planet's edge, misty dunes or a river of light. Shapes flow into each other, in pure SVG.",
  },
  dither: {
    title: "Dither background animation in SVG for React",
    description: "Add a dithered pixel background to React. Pick dunes, clouds or a ringed planet, choose your colors, and light it with the pointer in pure SVG.",
  },
  "ascii-brain": {
    title: "ASCII brain animation in SVG for React",
    description: "Turn any text into a rotating 3D brain in React. Change the words, colors and angle, then move the pointer to light the folds in pure SVG.",
  },
  "ascii-phoenix": {
    title: "ASCII phoenix animation in SVG for React",
    description: "Fly a phoenix made of your own text in React. It lands and takes off on cue, burns to ash when pressed and rises again, in pure SVG.",
  },
  "ascii-yin-yang": {
    title: "ASCII yin yang animation in SVG for React",
    description: "Spin a 3D yin yang of fire and water made of your own words in React, with a cinematic intro and halves that trade places on press, in pure SVG.",
  },
  "ascii-loong": {
    title: "ASCII Chinese dragon animation in SVG for React",
    description: "Fly a Chinese dragon made of your own text in React. It weaves through clouds, chases the pointer and breathes fire when pressed, in pure SVG.",
  },
  "ascii-koi": {
    title: "ASCII koi fish animation in SVG for React",
    description: "Fill a swimming 3D koi with your own text in React. Color the body, markings and fins, and let it turn to follow the pointer in pure SVG.",
  },
  "ascii-rose": {
    title: "ASCII rose animation in SVG for React",
    description: "Grow a 3D rose from your own text in React. Open it from bud to full bloom, color the petals and leaves, and turn it with the pointer in pure SVG.",
  },
  "ascii-donut": {
    title: "ASCII donut animation in SVG for React",
    description: "Tumble a frosted 3D donut made of your own text in React. Pick the icing and sprinkles, take a bite, and turn it with the pointer in pure SVG.",
  },
  "ascii-reach": {
    title: "Reaching hands in ASCII art for React",
    description: "Draw two reaching hands in pure SVG with ASCII characters or your own words. Set their vertical position and hold to bring the fingertips together.",
  },
  "ascii-hand": {
    title: "ASCII hand animation in SVG for React",
    description: "Float a 3D hand made of your own text over a soft shadow in React. Curl the fingers, change the colors and turn it with the pointer in pure SVG.",
  },
  "ascii-peaks": {
    title: "ASCII mountain landscape for React",
    description: "Render a mountain landscape from ASCII characters in React. Adjust pointer parallax and watch stars drift behind a striped arch in SVG.",
  },
  "echo": {
    title: "Echo animated SVG arches for React",
    description: "Layer glowing arches into a heat wave with the Echo SVG effect for React. Change curvature, grain and color and test pointer parallax.",
  },
  "neon-script": {
    title: "Animated neon SVG lettering for React",
    description: "Turn a word into a neon sign with hand-drawn SVG letters in React. Replay the writing animation and watch reflections move across the glass.",
  },
  "silk": {
    title: "Silk animated SVG background for React",
    description: "Add iridescent fabric folds behind a React headline. Move the pointer to shift the silk and adjust the clear space around your text.",
  },
  "hedgerow": {
    title: "Screen-printed SVG landscape for React",
    description: "Move clouds and sway a lone tree over rolling fields with the Hedgerow SVG background for React. Try three ink palettes and adjust the paper grain.",
  },
  "sunset": {
    title: "Interactive SVG sunset scene for React",
    description: "Move the sun across a mountain lake in React and see its reflection ripple. Try the interactive SVG scene and copy the component source.",
  },
  "aurora": {
    title: "Northern lights SVG background for React",
    description: "Bend the northern lights over a pine forest with your pointer. Explore the Aurora SVG animation in React and customize the night sky.",
  },
  "meadow": {
    title: "Animated wildflower meadow in React SVG",
    description: "Brush through wildflowers and watch a windmill turn in a layered SVG meadow. Try the pointer interaction and copy the React example.",
  },
  "mesh-gradient": {
    title: "Animated SVG mesh gradient for React",
    description: "Create a flowing mesh gradient from Material 3 colors in React. Adjust the grain, warp and pointer interaction in pure SVG without WebGL.",
  },
  "topo-waves": {
    title: "SVG topographic map animation for React",
    description: "Animate topographic contour lines or layered terrain in React. Try the pointer-controlled hill and customize the SVG map background.",
  },
  "dot-field": {
    title: "Interactive SVG dot matrix for React",
    description: "Animate waves of dots, diamonds or crosses in a React background. Move the pointer across the SVG field to try the magnetic spotlight.",
  },
  "warp-grid": {
    title: "Retro perspective grid animation for React",
    description: "Steer a wireframe landscape toward a setting sun. Try the Warp grid SVG background in React and see how pointer movement changes the perspective.",
  },
  "grain": {
    title: "SVG film grain overlay for React",
    description: "Add static or flickering film grain to a photo or gradient. Preview the React overlay and reuse its tileable SVG noise texture.",
  },
  "liquid": {
    title: "Liquid distortion SVG filter for React",
    description: "Apply a water ripple to text, images or cards with SVG filters. Compare continuous, hover and pointer lens effects in React.",
  },
  "goo": {
    title: "Gooey SVG metaball effect for React",
    description: "Make Material shapes merge and separate with an SVG filter. Try animated metaballs or wrap your own React elements in the goo effect.",
  },
  "halftone": {
    title: "SVG halftone filter for React",
    description: "Turn photos, gradients or text into dots or lines with a React halftone filter. Compare a single theme ink with the original image colors.",
  },
  "chromatic": {
    title: "Chromatic aberration SVG filter for React",
    description: "Split image and text edges into color fringes with an SVG filter. Try pointer, hover and scroll effects that spring back into place in React.",
  },
  "shape": {
    title: "Material 3 Expressive shapes: 35 SVG shapes",
    description: "All 35 Material 3 Expressive shapes for React, from flower and cookies to clovers and bursts, as SVG components and masks that morph into each other.",
  },
  "morphing": {
    title: "Text morphing in React: word to word, icon to word",
    description: "Melt one word into another, or an SVG icon into a word. Letters they share stay in place, buttons resize along and you can scrub through every drop.",
  },
};

/** One short line for each component's social card. */
const componentTaglines: Record<string, string> = {
  "voice-orb": "An audio-reactive ribbon or fog orb with custom colors and five voice states.",
  "context-meter": "Budget tokens for a prompt, reserve room for the reply and remove sources that push a request over its limit.",
  "agent-swarm": "Track parallel jobs, inspect worker output, cancel a task or retry a failed agent independently.",
  "generative-diff": "Review an AI edit to code or prose: changes in place, accept or reject each one, and get the merged text back.",
  "conversation-branch": "Explore alternate replies in a conversation tree and fork a new path from any message.",
  "checkpoint": "Preview saved versions, compare an earlier draft with the current one and restore a checkpoint.",
  "image-generation": "Show an AI image from noise to finished, with partial previews, progress or elapsed time, cancel, retry and download.",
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
  gauge: "A springy needle for speed, charge, temperature, load or any reading on a scale.",
  progress: "Linear, wavy and circular; determinate or indeterminate.",
  snackbar: "One-at-a-time messages with an optional action.",
  tooltip: "Plain and rich tooltips with hover and keyboard triggers.",
  shape: "All 35 Material 3 Expressive shapes, morphing on springs.",
  morphing: "An icon melts into a word, or one word into another.",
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
  "date-picker": "Type a date, drag a range, or wind through the year.",
  "time-picker": "Drag soft clock hands from day into night, or just type.",
  carousel: "Snapping items with masked edges and parallax.",
  chart: "Area, line, bar, donut and sparkline charts from your seed color.",
  "code-block": "Copyable snippets and synced tabs, with icons.",
  combobox: "Type to filter a long list, then pick.",
  search: "A bar that opens into results, full-screen on phones.",
  "command-palette": "Every action and page behind one shortcut.",
  "number-field": "Type a number, or step it with − and +.",
  "otp-field": "One slot per character for codes and PINs.",
  rating: "Dots that turn into stars, hearts or any shape.",
  "reaction-button": "A like that melts into a laugh, a heart or a tear.",
  "message-bubble": "Chat bubbles that knit together, react and grow out of typing dots.",
  "message-input": "One field for text, mentions, photos, files and your voice.",
  select: "Pick one option or choose several with chips.",
  pagination: "Move through pages, with collapsing ranges.",
  sidebar: "Collapses to an icon rail, becomes a drawer on phones.",
  "scroll-area": "Native scrolling with slim overlay scrollbars.",
  popover: "Anchored surfaces for more than a tooltip.",
  conversation: "A chat log that follows the reply as it streams.",
  message: "Tonal bubbles, flat prose and a streaming caret.",
  "prompt-input": "A growing prompt with a send button that morphs to stop.",
  "file-upload": "Drop files on a soft edge and watch them go up.",
  "color-picker": "A soft wheel that turns with your finger.",
  "rolling-number": "Prices and counts that roll digit by digit.",
  "text-marker": "Highlight, circle and strike out words like a pen would.",
  "empty-state": "A small character for places with nothing in them.",
  stepper: "One blob that runs from step to step.",
  "swipe-actions": "Actions behind a row, with neighbors that come along.",
  "task-queue": "Line up messages while the agent is busy.",
  mentions: "Type @ for files and people, / for commands.",
  questionnaire: "An assistant that asks first, one question at a time.",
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
  dither: "Moving light in chunky pixels and a few colors.",
  "paper-crane": "Your card folds itself into a crane and flies off.",
  umbra: "Liquid ink over a white-hot light. Hold it shut.",
  ethereal: "Pearlescent light on a coral gradient.",
  cloudscape: "Twilight clouds with room above them.",
  "milky-way": "A night sky you can fly out of.",
  guilloche: "Turn the rosettes engraved in each letter.",
  nebula: "Soft light in deep space that splits into a rainbow.",
  "ascii-brain": "A turning brain, written in your own words.",
  "ascii-phoenix": "Your words, risen from the ashes.",
  "ascii-yin-yang": "Fire and water, trading places in your words.",
  "ascii-loong": "A dragon of your own words, chasing its pearl.",
  "ascii-koi": "Your words, swimming after your pointer.",
  "ascii-rose": "Your words, opening petal by petal.",
  "ascii-donut": "The spinning terminal donut, now with icing.",
  "ascii-reach": "Two fingertips a few letters apart.",
  "ascii-hand": "A floating hand with your words for skin.",
  "ascii-peaks": "Drift past mountains drawn in ASCII under an arch of light.",
  echo: "Grainy arches of light rise like heat waves.",
  "neon-script": "Your words in neon, stroke by stroke.",
  silk: "Iridescent folds with room for a headline.",
  hedgerow: "A country breeze in four inks.",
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

function copyFor(slug: string) {
  const copy = searchCopy[slug];
  if (!copy) throw new Error(`Missing search title and description for ${slug}`);
  return copy;
}

const componentPages: Array<Omit<PageSeo, "section">> = groups.flatMap((group) =>
  group.items.map((slug) => {
    const name = titles[slug] ?? slug;
    return {
      path: `/docs/components/${slug}`,
      name,
      ...copyFor(slug),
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

const shaderPages: Array<Omit<PageSeo, "section">> = [
  {
    path: "/shaders",
    name: "Shaders",
    title: "Interactive SVG backgrounds and React shaders",
    description:
      "Preview animated SVG backgrounds and filters in React. Customize landscapes, mesh gradients, noise, liquid distortion and halftones, then copy the source.",
    og: { seed: "amber", art: { component: "mesh-gradient" }, eyebrow: "Shaders · Preview", headline: "Shaders", subtitle: "Interactive scenery and effects in pure SVG." },
  },
  ...shaders.map((slug) => {
    const name = titles[slug] ?? slug;
    return {
      path: `/shaders/${slug}`,
      name,
      ...copyFor(slug),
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
  title: guide.slug === "manual" ? "Manual React and Tailwind CSS v4 setup" : `Install Material 3 in ${guide.name}`,
  description: guide.description,
  section: "Getting started",
  og: {
    seed: "amber",
    art: { framework: guide.name, cssEntry: guide.cssEntry },
    eyebrow: "Installation",
    headline: guide.name,
    subtitle: guide.tagline,
    command: guide.slug === "manual" ? "npm install @base-ui/react" : "npx @grenishrai/expressive init",
  },
}));

const blockCopy: Record<BlockSlug, { title: string; description: string; subtitle: string; component: string; seed: Seed }> = {
  "sign-in": {
    title: "React sign-in page with passkey UI",
    description: "Preview a split login screen with password, magic link, passkey and social sign-in options. Copy the React layout and connect your auth provider.",
    subtitle: "Passwords, magic links and passkeys.", component: "sign-in", seed: "blue",
  },
  "sign-up": {
    title: "React sign-up form with password checks",
    description: "Copy a React registration form for individuals and teams. Try live password checks, inline validation and the email confirmation screen.",
    subtitle: "Account creation with live password checks.", component: "sign-up", seed: "green",
  },
  "ai-chatbox": {
    title: "React AI chat UI with model switching",
    description: "Build a React chat workspace with model selection, file attachments, voice dictation, reasoning traces and inline citations. Preview and copy the source.",
    subtitle: "Prompts, models and citations in one chat.", component: "conversation", seed: "rose",
  },
  "ai-copilot": {
    title: "React AI copilot sidebar with tool approval",
    description: "Add an AI assistant to a React sidebar or drawer. Preview file context chips, plan progress and tool calls that wait for approval.",
    subtitle: "File context, agent plans and tool approvals.", component: "tool-call", seed: "blue",
  },
  "voice-assistant": {
    title: "React voice assistant UI with live captions",
    description: "Try a React voice interface with captions, interruptible playback and a transcript. The demo uses recorded replies and accepts your own response handler.",
    subtitle: "Voice playback, captions and conversation history.", component: "voice-orb", seed: "rose",
  },
  "analytics-dashboard": {
    title: "React analytics dashboard with charts",
    description: "Explore a responsive React dashboard with revenue charts, KPI trends and a sortable orders table. Filter records and export the results as CSV.",
    subtitle: "Revenue trends and a sortable orders table.", component: "chart", seed: "signature",
  },
  "music-player": {
    title: "React music player with waveform and lyrics",
    description: "Scrub a waveform, browse a queue and follow synced lyrics. Copy a React audio player with a Web Audio equalizer, artwork and sleep timer.",
    subtitle: "A waveform, live equalizer and synced lyrics.", component: "music-player", seed: "coral",
  },
  "settings": {
    title: "React account and theme settings page",
    description: "Preview theme colors, text size and contrast alongside profile, notification and privacy controls. Connect the React form to your own save handler.",
    subtitle: "Appearance, privacy and account preferences.", component: "switch", seed: "blue",
  },
  "file-manager": {
    title: "React file manager with folders and uploads",
    description: "Browse folders, switch between grid and list views and retry uploads. Copy the React file manager and connect it to your storage service.",
    subtitle: "Folder navigation, uploads and bulk actions.", component: "file-manager", seed: "amber",
  },
  "calendar-scheduler": {
    title: "React calendar and event scheduler",
    description: "Switch between month, week, day and agenda views in a React scheduler. Create or edit events and connect the save and delete callbacks.",
    subtitle: "Plan events across four calendar views.", component: "calendar", seed: "rose",
  },
  "onboarding": {
    title: "React onboarding flow with multiple steps",
    description: "Build a React onboarding flow with role selection, topic chips and a live profile preview. Keep answers between steps and review them before saving.",
    subtitle: "Roles, interests and a live profile preview.", component: "chip", seed: "green",
  },
  "photo-gallery": {
    title: "React photo gallery and slideshow viewer",
    description: "Browse photos in a carousel or grid. Try multi-select, fullscreen zoom, rotation and metadata editing in a React gallery with source code.",
    subtitle: "Photo grids, albums and a fullscreen viewer.", component: "carousel", seed: "coral",
  },
  "messenger": {
    title: "React messenger with chats, groups and calls",
    description: "A React chat app with groups, contacts, calls, voice messages, polls and photos. Copy the source and connect it to your own server with two functions.",
    subtitle: "Chats, groups, calls and contacts in one app.", component: "message-bubble", seed: "green",
  },
  "team-chat": {
    title: "React team chat with threads and voice rooms",
    description: "A React chat UI for teams and communities, like Slack or Discord. Spaces, channels, threads, mentions, polls and voice rooms, with the source to copy.",
    subtitle: "Channels, threads and voice rooms.", component: "team-chat", seed: "blue",
  },
};

const blockPages: PageSeo[] = BLOCKS.map(({ slug, title: name, categoryLabel }) => {
  const { title, description, subtitle, component, seed } = blockCopy[slug];
  return {
    path: `/blocks/${slug}`, name, title, description, section: "Blocks",
    og: {
      seed, art: { component }, eyebrow: `Block · ${categoryLabel}`, headline: name, subtitle,
      command: `npx @grenishrai/expressive add ${slug}`,
    },
  };
});

const sectionOf = (path: string) => docsNav.find((section) => section.links.some((link) => link.href === path))?.title;

export const PAGES: Record<string, PageSeo> = Object.fromEntries(
  [
    {
      path: "/",
      name: "Expressive",
      title: "Material 3 Expressive UI for React and Tailwind CSS",
      description: SITE.description,
      og: { seed: "signature", art: "home", eyebrow: "React design system", headline: "Material 3 Expressive", subtitle: "Open-source React components for Tailwind CSS v4." },
    } satisfies PageSeo,
    {
      path: "/blocks",
      name: "Blocks",
      title: "React UI blocks and Material 3 app templates",
      description:
        "Preview and copy React templates for sign-in, AI chat, dashboards, calendars and media players. Customize Material 3 colors and install blocks with the CLI.",
      og: {
        seed: "signature",
        art: "blocks",
        eyebrow: "Blocks",
        headline: "React UI blocks",
        subtitle: "App screens you can theme, preview and copy.",
      },
    } satisfies PageSeo,
    ...docs,
    ...installGuidePages,
    ...componentPages,
    ...blockPages,
    ...shaderPages,
  ].map((page): [string, PageSeo] => [
    page.path,
    {
      ...page,
      updated: pageDates[page.path],
      section: page.path === "/" ? undefined : ("section" in page && typeof page.section === "string" ? page.section : sectionOf(page.path)),
    },
  ]),
);

/** Every indexable path, in navigation order. */
export const PATHS = [
  "/",
  "/blocks",
  ...blockPages.map((page) => page.path),
  ...shaderPages.map((page) => page.path),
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
  const images = [
    {
      url: ogImagePath(path),
      width: 1200,
      height: 630,
      type: "image/png",
      alt: `${page.og.headline} · ${page.og.eyebrow} · Expressive`,
    },
  ];
  const markdown = path === "/" || path === "/blocks" || path.startsWith("/blocks/") || path.startsWith("/docs");
  return {
    title: path === "/" ? { absolute: page.title } : page.title,
    description: page.description,
    alternates: { canonical: path, types: markdown ? { "text/markdown": markdownPath(path) } : undefined },
    openGraph: {
      images,
      ...(path.startsWith("/docs") ? { type: "article", modifiedTime: page.updated } : { type: "website" }),
      url: path,
      title,
      description: page.description,
      siteName: SITE.name,
      locale: SITE.locale,
    },
    twitter: { card: "summary_large_image", title, description: page.description, images },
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
  for (const root of ["/blocks", "/shaders"]) {
    if (path === root || path.startsWith(root + "/")) {
      return (path === root ? [root] : [root, path]).map((url) => ({ name: getPage(url).name, path: url }));
    }
  }
  const trail = [{ name: "Docs", path: "/docs" }];
  if (path.startsWith("/docs/installation/")) trail.push({ name: "Installation", path: "/docs/installation" });
  if (path !== "/docs") trail.push({ name: getPage(path).name, path });
  return trail;
}

export function siteJsonLd() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": WEBSITE_ID,
      image: absoluteUrl(ogImagePath("/")),
      dateModified: getPage("/").updated,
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
  const children = path === "/blocks" ? blockPages : path === "/shaders" ? shaderPages.slice(1) : undefined;
  const collection = children && {
    "@type": "ItemList",
    numberOfItems: children.length,
    itemListElement: children.map((child, i) => ({
      "@type": "ListItem", position: i + 1, name: child.name, url: absoluteUrl(child.path),
    })),
  };
  return [
    {
      "@context": "https://schema.org",
      "@type": path.startsWith("/docs") ? "TechArticle" : collection ? "CollectionPage" : "WebPage",
      name: page.title,
      headline: page.title,
      dateModified: page.updated,
      description: page.description,
      url: absoluteUrl(path),
      ...(collection ? { mainEntity: collection } : { mainEntityOfPage: absoluteUrl(path) }),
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
