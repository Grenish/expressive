---
name: expressive
description: "Build React 19 and Tailwind CSS v4 interfaces with Expressive, the source-first Material 3 Expressive design system. Use when a project has expressive.json, configures @expressive in components.json, imports components/expressive or lib/expressive, or uses --ex-* tokens. Also use for Material You and M3 Expressive web UI, seed-based themes, spring motion, AI chat and copilot interfaces, app screens and SVG shaders. Covers the @grenishrai/expressive CLI, shadcn registry, Next.js, Vite, TanStack Start, Laravel, React Router, Astro, 96 components (25 AI), 14 installable blocks, 34 preview SVG shaders, accessibility and troubleshooting."
---

# Expressive

Expressive is a design system that copies **Material 3 Expressive** components, ready-to-use blocks, tokens and a
spring-based motion layer into a React project as source code. The project owns that code from then on: there's no
runtime UI package to upgrade, and every component is a readable `.tsx` file you can change.

- **Stack:** React 19, TypeScript, Tailwind CSS v4. Works with Next.js (App Router and Pages), Vite, TanStack Start,
  Laravel (React + Inertia), React Router / Remix, Astro (React islands), or manual setup.
- **Primitives & styling:** Behavior (keyboard, focus, ARIA) comes from [Base UI](https://base-ui.com) primitives.
  Styling comes from Expressive's tokens, exposed as Tailwind v4 utilities.
- **Install methods:**
  - Expressive CLI: `npx @grenishrai/expressive <command>` (components, blocks, preview shaders, theme generation).
  - shadcn CLI: `npx shadcn@latest add @expressive/<name>` (components and blocks in an existing shadcn/ui project,
    no setup needed; preview shaders are Expressive CLI only).
- **Docs:** https://expressive.grenishrai.pro · Machine-readable docs: https://expressive.grenishrai.pro/llms.txt and
  https://expressive.grenishrai.pro/llms-full.txt.

## How to use this skill

Read this file first. Load a reference only when the task needs it:

| Task | Read |
| --- | --- |
| Finding a component or shader's exact slug, status and category file | `references/components.md` (compact index) |
| Full API, props, usage and accessibility for a component or shader | `references/components/{actions,selection-and-input,navigation,containment,communication,ai,shaders}.md` |
| Installing a complete screen (auth, AI chat/copilot/voice, dashboard, settings, files, calendar, onboarding, media) | `references/blocks.md` |
| Installing, Expressive CLI, shadcn CLI (`@expressive`), frameworks (incl. Laravel), `expressive.json`, updating | `references/setup-and-cli.md` |
| Colors (incl. `tertiary` for active AI states), type, shape, elevation, spacing, state layers, `createTheme`, dark mode | `references/theming-and-tokens.md` |
| Animation, springs, motion schemes, fluid and gooey motion, engines, `MotionAdapterContext`, reduced motion | `references/motion.md` |
| Building screens: starting from blocks, app shells, forms, lists, tables, charts, overlays, notifications, AI & voice UI | `references/patterns.md` |
| "Why Expressive and not X?", picking a library, coexisting with or migrating from MUI or shadcn/ui | `references/alternatives.md` |
| Something looks or behaves wrong (setup, shadcn CLI, theme, motion, components, AI/voice, shaders) | `references/troubleshooting.md` |

## First, look at the project

Before writing UI code in a project:

1. **Check how Expressive is installed:**
   - **`expressive.json`** at the project root → Expressive CLI setup. Read `dirs`, `aliases`, and `motion`.
   - **`components.json` with `"@expressive"`** (or an existing `components/expressive/` folder without `expressive.json`) → shadcn CLI setup. For a shared palette with the Expressive CLI, use `init --shadcn bridge` with user approval. Otherwise, add items with `npx shadcn@latest add @expressive/<name>` and switch motion engines via `MotionAdapterContext`.
   - **Neither exists** → Expressive isn't set up yet. See `references/setup-and-cli.md` and run `init` (or, if the project already uses shadcn/ui, just `npx shadcn@latest add @expressive/<name>`). Ask the user before choosing a brand seed color or font.
2. **Respect the project's folders and aliases.** Components live in `dirs.components` (default `components/expressive/`, `src/components/expressive/`, or `resources/js/components/expressive/` in Laravel) and are imported via `aliases.components` (default `@/components/expressive`, or `~/components/expressive` in React Router). If `aliases` is empty, imports are relative. Never invent a path.
3. **List what's installed** (inspect the components folder or run `npx @grenishrai/expressive list`). Add missing components or blocks with the CLI rather than recreating them.
4. **Check the motion engine:** `"motion"` in `expressive.json` (or `MotionAdapterContext` in shadcn projects) is `css`, `motion`, or `gsap`. Fluid motion needs `motion` or `gsap`.

## Non-negotiables

These keep code consistent with the system and accessible. Follow them in every file you write.

1. **Use installed components and blocks before writing your own.** A button is `<Button>`, not a styled `<button>`. For whole screens (sign-in, AI chatbox, copilot, analytics dashboard, settings, file manager, calendar scheduler, onboarding, photo gallery, music player, voice assistant), check `references/blocks.md` before building from scratch. If a component exists but isn't installed, `add` it.
2. **Tokens, never raw values.** Colors are roles (`bg-primary`, `text-on-surface-variant`), never hex or Tailwind palette colors (`bg-blue-500`). Type is a role (`text-title-medium`), never `text-sm font-semibold`. Corners are `rounded-shape-*` or `rounded-pill`, never `rounded-lg` or `rounded-[12px]`. Shadows are `shadow-elevation-0…5`. Transition timing is `spring-spatial-*` / `spring-effects-*`, never `duration-300 ease-in-out`.
3. **Pair every container color with its `on-` color.** `bg-primary-container` goes with `text-on-primary-container`; `bg-surface-container` with `text-on-surface` or `text-on-surface-variant`. Active AI states (thinking, running tools, shimmers) use the `tertiary` role.
4. **Animated pills use `rounded-pill`, not `rounded-shape-full`.** `rounded-shape-full` is 9999px and springs badly (it snaps and can flash square). `rounded-pill` is half of `--ex-control-height`, so set `[--ex-control-height:…]` alongside the height (`h-(--ex-control-height)`). Static circles can use `rounded-shape-full`.
5. **Interactive custom elements get `state-layer focus-ring`.** These two utilities give hover, focus, press and drag feedback, plus a keyboard-only focus outline, from the interaction tokens. Don't hand-roll `hover:bg-…` overlays or `focus:ring-…`.
6. **Accessible names are required.** Icon buttons (`Button size="icon…"`), icon-only `Fab`, `FabMenu` and icon-only `ConnectedButton` need `aria-label` (enforced by the types for icon buttons and FABs). Every `Dialog`, `AlertDialog`, `BottomSheet` and `SideSheet` needs a title component. `Carousel` needs an `aria-label`; `Avatar` requires `alt`. Wrap checkboxes, radios and switches in a `<label>`, and name groups (`aria-label` on `RadioGroup`, `ButtonGroup`, `ConnectedButtonGroup`, `Toolbar`, `TabsList`, `Table`).
7. **Don't break the Base UI wiring.** When editing a component file, keep its Base UI parts, `data-*` attributes and ARIA props intact. To render a component as another element (a link, a router `Link`), use the `render` prop: `<Button render={<a href="/docs" />} nativeButton={false}>Docs</Button>`. Don't wrap it in an `<a>`.
8. **Respect reduced motion for free.** Use the spring utilities, `useMotion`, and the built-in animation utilities, which already respect `prefers-reduced-motion`. Don't add raw CSS keyframes for UI state changes.
9. **Next.js App Router:** component files start with `"use client"` (when `rsc` is true). They can be rendered from Server Components; hooks like `useSnackbar()` and `useToast()` must be called from Client Components.
10. **Owned code, so edit with care.** Users customize these files. Prefer `update --dry-run --json` before merging. Commit `.expressive-lock.json` alongside installed files. Before replacing a component with `add --overwrite`, run `npx @grenishrai/expressive diff <name>` and tell the user what local changes would be lost.

## Blocks picker (14 installable screens)

Complete screens built from Expressive components and tokens. Full props and callbacks are in `references/blocks.md`. Install with `npx @grenishrai/expressive add <slug>` or `npx shadcn@latest add @expressive/<slug>`.

| Screen / feature | Block slug | Export |
| --- | --- | --- |
| Password + magic-link sign-in with OAuth & passkey | `sign-in` | `SignInBlock` |
| Personal/team sign-up with password strength & verification | `sign-up` | `SignUpBlock` |
| Full conversational AI chat with models, reasoning, citations & voice | `ai-chatbox` | `AiChatboxBlock` |
| Compact agentic copilot panel with context chips, Plan & ToolCall approvals | `ai-copilot` | `AiCopilotBlock` |
| Voice assistant with speech recognition, live captions & VoiceOrb | `voice-assistant` | `VoiceAssistantBlock` |
| Adaptive analytics app shell with KPI sparklines, charts & orders table | `analytics-dashboard` | `AnalyticsDashboardBlock` |
| Audio player with waveform, 5-band Web Audio EQ, queue & synced lyrics | `music-player` | `MusicPlayerBlock` |
| Account settings with live theme preview, profile & notifications | `settings` | `SettingsBlock` |
| Cloud file manager with breadcrumbs, grid/list, uploads & details sheet | `file-manager` | `FileManagerBlock` |
| Month/week/day/agenda calendar & event scheduler | `calendar-scheduler` | `CalendarSchedulerBlock` |
| Three-step onboarding with role cards, searchable chips & accent preview | `onboarding` | `OnboardingBlock` |
| Photo gallery with Memories carousel, bento grid, lightbox & EXIF editor | `photo-gallery` | `PhotoGalleryBlock` |
| Messenger with chats, groups, calls, contacts, polls & voice messages, each chat in its own color | `messenger` | `MessengerBlock` |
| Team or community chat with spaces, channels, threads, voice rooms & quick switcher | `team-chat` | `TeamChatBlock` |

## Component picker (96 components)

Full APIs are split by category in `references/components/*.md` (indexed in `references/components.md`).

| Need | Use | Not |
| --- | --- | --- |
| Main action on a screen | `Button` (filled) | a FAB, unless it's the screen's single primary action |
| Secondary / low-emphasis action | `Button` tonal, outlined or text | |
| A button that follows its action (loading, done, failed) | `Button status` with `statusText`, or just `loading` | a disabled button with a spinner inside |
| On/off action with a label | `ToggleButton` | `Switch` (that's for settings) |
| Icon-only action | `Button size="icon"` (usually `variant="standard"`) / `ToggleButton size="icon"` | a labeled-size `Button` with only an icon, or the deprecated `IconButton` |
| A few related actions side by side | `ButtonGroup` | loose buttons with margins |
| Pick one or several of 2–5 options inline (segmented control) | `ConnectedButtonGroup` | radio buttons for compact views |
| Main action plus a few variants of it ("Send" / "Schedule send") | `SplitButton` | a button next to a menu button |
| The screen's most important action, floating | `Fab` (extended with `label`) | |
| One floating entry point to 2–6 creation actions | `FabMenu` | a FAB that opens a dialog |
| Actions for the current page, floating or at the bottom | `Toolbar` | a row of icon buttons in a div |
| Filters, suggestions, tags, entered values | `FilterChip`, `SuggestionChip`, `AssistChip`, `InputChip` | toggle buttons |
| A list of choices from a button | `Menu` (+ `MenuCheckboxItem`, `MenuRadioItem`, submenus) | a popover with buttons |
| Boolean setting | `Switch` (instant) or `Checkbox` (in forms, multi-select) | |
| One of several, all visible | `RadioGroup` | `Menu` (hides the options) |
| One or more choices from a long, searchable or server-loaded list | `Combobox` (same styles as `Select`) | a `Select` people have to scroll |
| An exact number: quantity, price, measurement | `NumberField` (`format` for units and currency; `controls="split"` for a stepper) | a `TextField` with `type="number"` |
| A short code: one-time code, PIN, invite code | `OTPField` (`status` for loading, success and error; `onValueComplete` to check it) | six separate inputs |
| Stars, hearts or another rating; showing an average | `Rating` (`step={0.5}`, `shape`, `readOnly` for averages) | star icons with click handlers |
| A like with more to choose from, on a post, message or photo | `ReactionButton` (your own `reactions`; `showLabel={false}` in a chat); `ReactionIcon` for one by itself | emoji in a popover |
| A chat between people: messages, groups, avatars, reactions, typing, sent and seen | `BubbleThread` with `BubbleGroup` and `Bubble` (inside a `Conversation` when it scrolls; `BubbleGallery` for photos in a grid that open in full screen, `BubbleReactions`, `BubbleActions`, `BubbleStatus`) | `Message` (that's for an assistant's answers) |
| Writing in that chat, or a comment: text that grows, mentions, photos, videos, files, voice messages, replies | `MessageInput` (one `onSend`; `mentions`, `accept`, `voice`, `reply`; `tools` and `menu` for your own buttons) | `PromptInput` (that's for writing to an assistant) |
| Words in a sentence to point out or cross off: highlight, underline, circle, strike | `TextMarker` (`variant`, `drawn` to decide when; one or two per screen) | a `<span>` with a background color |
| Files to upload or send with a form: drop, pick or paste | `FileUpload` (`upload={uploadTo(url)}` or your own function; `layout="grid"` for photos; without `upload` it only collects) | an `<input type="file">` in a dashed box |
| A color in a form, or an always-open color wheel | `ColorPicker` / `ColorDial` (hex strings; `alpha`, `swatches`) | a raw `<input type="color">` |
| One or more choices in a dropdown field | `Select` (5 field styles; `multiple` for wrapping chips) | a `Menu` from a button |
| A date or a date range in a form | `DatePicker` / `DateRangePicker` (`calendarProps` for `disabled` days and limits, `labels` to translate; `onValueChange` fires on OK) | a raw `<input type="date">` |
| A time of day in a form, or an always-open clock | `TimePicker` / `TimeDial` (`"HH:MM"` strings; `min`, `max`, `minuteStep`, 12 or 24 hours) | a raw `<input type="time">` or two `Select`s |
| An always-visible month grid | `Calendar` (react-day-picker underneath, with range preview) | a hand-built grid |
| A value in a range | `Slider` (5 sizes, centered, range, stops, vertical) | |
| Text input | `TextField` (`filled`, `outlined`, `soft`, `pill`, `underlined`; inside/outside labels, clearable, password toggle, counter) | raw `<input>` |
| Multi-line text in a form | `TextField multiline` (grows up to `maxRows`) | a raw `<textarea>` |
| Bottom navigation, 3–5 destinations, compact screens | `NavigationBar` | tabs |
| Side navigation, medium+ screens | `NavigationRail` (expandable) | |
| Many destinations, or labelled sections | `NavigationDrawer` / `ModalNavigationDrawer` | |
| Desktop app shell: collapsible icon rail, drawer on phones, ⌘B | `Sidebar` + `SidebarProvider` + `SidebarInset` | rail and drawer wired up by hand |
| Views at the same level inside one page | `Tabs` (9 designs: underline, pill, segmented, floating, morph, folder, wavy, shape) | navigation bar |
| Search content: mail, places, docs, recipes | `Search` (docked results, full-screen on phones; `filter={false}` for server search) | `Combobox` (that's for a form value) |
| Every action and page behind ⌘K | `CommandPalette` (nested `items`, `href`, `keepOpen`) | a dialog with a list of buttons |
| Browse a folder hierarchy with keyboard navigation | `FileTree` | nested clickable divs |
| Where a page sits in a hierarchy | `Breadcrumb` | a row of links with slashes |
| Pages of results | `Pagination` (buttons, or links with `getHref`) | hand-rolled number buttons |
| Progress through a checkout, setup or long form | `Stepper` (`value` from 0, the number of steps means done; `content`, `error`, `optional`, `orientation="vertical"`) | `Tabs` (those have no order) |
| Page title, back/menu button and actions | `TopAppBar` | |
| Grouped content block | `Card` (elevated, filled, outlined, tonal, primary, tertiary; inset `CardMedia`) | a div with a border |
| Sections that expand and collapse (FAQ, settings groups) | `Accordion` | disclosure buttons by hand |
| One "show more" disclosure (details, advanced options) | `Collapsible` (filled, outlined, tonal, pill, ghost, plain) | `Accordion` (stacked tiles) |
| A person's or entity's picture, with initials fallback | `Avatar` (requires `alt`), `AvatarGroup` | an `<img>` in a rounded div |
| A sideways row of visual items | `Carousel` (`multi-browse`, `hero`, `uncontained`) | an overflow div with arrows |
| Data visualizations (trends, comparisons, breakdowns, KPIs) | `Chart` (`AreaChart`, `LineChart`, `BarChart`, `DonutChart`, `Sparkline`, `ChartLegend`) | hand-drawn SVGs or unthemed chart libraries |
| A copyable code snippet | `CodeBlock` (plain, or Shiki HTML) | a bare `<pre>` |
| Rows of items with icons, text and controls | `List` (standard or segmented) | stacked cards |
| Swipe a row to archive, delete or mark it | `SwipeActions` around the row, in a `SwipeActionsGroup` (and the same actions in a `Menu`) | touch handlers by hand |
| Records in rows and columns | `Table` (pair with TanStack Table for logic) | a list |
| Thin separator | `Divider` | `border-t` on random elements |
| Anchored panel with any content (share, filters) | `Popover` | a menu holding form fields |
| Rich preview of a link on hover | `PreviewCard` | a tooltip with a card in it |
| Scrolling region with slim overlay scrollbars | `ScrollArea` (`fade` for soft edges) | custom scrollbar CSS |
| Small dot or count on an icon | `Badge` + `BadgeAnchor` | |
| Ask to confirm, or a short focused task | `Dialog` | |
| Confirm something consequential (delete, discard) | `AlertDialog` (no outside-click dismiss) | `Dialog` |
| A message that stays until resolved (sync failed, plan expiring) | `Alert` (`tonal`, `filled`, `outlined`; `dismissible`) | a toast (disappears) |
| Secondary content from the bottom (share, options) | `BottomSheet` | a dialog on mobile |
| Filters or details from the side | `SideSheet` | |
| One brief message, maybe with an action ("Undo") | `useSnackbar()` | toast |
| Several notifications, titles, types, promise progress | `useToast()` | snackbar |
| Short label on hover/focus | `Tooltip`; with title and actions, `RichTooltip` | the only place important info lives |
| Known progress or an indeterminate wait | `LinearProgress` (incl. wavy), `CircularProgress` | |
| One reading on a known scale: speed, charge, temperature, load, a goal | `Gauge` (`zones`, `sweep`, `active` for live values) | `CircularProgress` (that's for tasks that finish) |
| Branded "loading" moment | `Loading` (shape-morph, circular, wavy, spinning shape, dots, pulse) | spinners from elsewhere |
| Placeholder while content loads; "generating…" text | `Skeleton`; `ShimmerText` | spinners in place of layout |
| Nothing to show: an empty list, no results, an error page, offline | `EmptyState` (`scene`, `size="sm"` in menus, `announce` for live search) | a line of gray text |
| A price, total or count that changes on screen | `RollingNumber` (`format` for currency and units, `startFrom` to count up) | a number swapped without motion |
| Turn an SVG icon or Material shape into a word and back, or one word into another (`Save` to `Saved`, a changing word in a headline) | `Morphing` | |
| Decorative or masked Material shapes | `Shape`, `shape-*` mask utilities | custom SVG blobs |
| AI chat: scrolling log that follows a streaming reply | `Conversation` + `ConversationContent` + `ConversationScrollButton` | a div with scrollIntoView on every token |
| AI chat: one turn (user bubble, assistant prose, actions) | `Message`, `MessageContent` (bring your own markdown renderer), `MessageActions` | cards per message |
| AI chat: the composer (send/stop, attachments, suggestions) | `PromptInput` + parts | a `TextField` and a button |
| AI chat: @ files and people, / commands, in any textarea | `Mentions` around the textarea, `MentionButton` in the toolbar | a rich text editor |
| AI chat: the assistant needs answers before it goes on (clarifying questions) | `Questionnaire` (`questions` from a tool call, `onSubmit` sends the answers back) | a form or dialog in the chat |
| AI chat: messages sent while the agent is still busy | `TaskQueue` above a `PromptInput queue` | a blocked prompt, or `Plan` (those are the steps of one task) |
| Pick a model and per-model reasoning effort | `ModelSelector` | a `Select` field |
| Dictation button with a live voice shape | `VoiceInput` + `useMicrophoneLevel` | |
| Show voice activity (`ribbon` or `fog`) or follow timed words | `VoiceOrb`, `LiveTranscript` | |
| Inspect context token budget and stored preferences | `ContextMeter`, `AiMemory` | |
| Follow parallel agents or compare answers side by side | `AgentSwarm`, `ModelArena` | |
| Fork a thread or restore a saved snapshot | `ConversationBranch`, `Checkpoint` | |
| An AI image being generated: partial previews, progress or elapsed time, cancel, retry, download | `ImageGeneration` | an `<img>` with a spinner |
| Request an inline rewrite, or review an AI edit from the text before and after | `InlineAssistant`, `GenerativeDiff` | a list of edit cards |
| A reply's searches, tool results and sources (`compact`, `cards`, `focus`) | `ChainOfThought` | |
| A model's "thinking" trace (`pill`, `ghost`, `card`, `peek`) | `Reasoning` | an accordion |
| An agent's tool call, with approve / deny | `ToolCall` (+ `ToolCallApproval`) | a dialog per call |
| Citations in an answer and the collapsible sources list | `InlineCitation`, `Sources` | footnote links |
| An agent's multi-step plan | `Plan` + `PlanStep` | a checklist by hand |
| Generated code or a preview beside the chat (sheet on phones) | `Artifact` (+ `ArtifactCard` in the message) | a dialog |

### Preview SVG Shaders (34, Expressive CLI only)

Pure-SVG paper, ASCII art, scenes, backgrounds, type and effects that pause off-screen and respect reduced motion. Full APIs are in `references/components/shaders.md` (install with `npx @grenishrai/expressive add <slug>`; not published to the shadcn registry yet):

- **Paper:** `paper-crane`
- **ASCII:** `ascii-reach`, `ascii-phoenix`, `ascii-yin-yang`, `ascii-loong`, `ascii-koi`, `ascii-rose`, `ascii-donut`, `ascii-brain`, `ascii-hand`, `ascii-peaks`
- **Scenes:** `cloudscape`, `hedgerow`, `sunset`, `aurora`, `meadow`
- **Backgrounds:** `umbra`, `ethereal`, `milky-way`, `nebula`, `dither`, `echo`, `silk`, `mesh-gradient`, `topo-waves`, `dot-field`, `warp-grid`
- **Type:** `guilloche`, `neon-script`, `liquid`, `chromatic`
- **Effects:** `grain`, `goo`, `halftone`

`liquid`, `chromatic`, `goo` and `halftone` are wrappers: they filter whatever you put inside them. `paper-crane` wraps one card and acts out its `state`: `card`, `crane`, `flying` or `away`. `grain` is an overlay: put it inside a positioned parent.

## The token vocabulary (cheat sheet)

Full lists and values: `references/theming-and-tokens.md`.

- **Color roles** (`bg-*`, `text-*`, `border-*`, `fill-*`…): `primary`, `on-primary`, `primary-container`, `on-primary-container`, the same for `secondary`, `tertiary` (also Expressive's accent for active AI states) and `error`; surfaces `surface`, `surface-dim`, `surface-bright`, `surface-container-lowest|low||high|highest`, `on-surface`, `on-surface-variant`; `outline`, `outline-variant`, `inverse-surface`, `inverse-on-surface`, `inverse-primary`, `scrim`, `shadow`. Opacity modifiers work: `bg-scrim/32`.
- **Type roles**: `text-{display|headline|title|body|label}-{large|medium|small}`, each with `-emphasized`. One utility sets size, line height, tracking and weight.
- **Corners**: `rounded-shape-{none|extra-small|small|medium|large|large-increased|extra-large|extra-large-increased|extra-extra-large|full}` (0, 4, 8, 12, 16, 20, 28, 32, 48px, full), plus `rounded-pill`, and `corner-round` / `corner-squircle` / `corner-cut`.
- **Elevation**: `shadow-elevation-0` to `shadow-elevation-5`. Prefer a stronger surface over a shadow for static content.
- **Spacing**: `p-ex-md`, `gap-ex-sm`… (`3xs` 2, `2xs` 4, `xs` 8, `sm` 12, `md` 16, `lg` 24, `xl` 32, `2xl` 48, `3xl` 64px). Tailwind's own spacing scale works too; be consistent within a file.
- **Motion**: `transition-[…] spring-spatial-{fast|default|slow}` for movement, size and shape (may overshoot); `spring-effects-{fast|default|slow}` for color and opacity (never overshoots). Built-in keyframe utilities: `animate-pop`, `animate-slide-from-start|end`, `animate-slide-to-start|end`, `animate-fade-in|out`; fluid variant: `fluid:*`.
- **Interaction**: `state-layer`, `focus-ring`; disabled content at `opacity-(--ex-disabled-content)`.
- **Variables**: everything is also a CSS variable: `--ex-color-primary`, `--ex-type-title-large-size`, `--ex-shape-corner-large`, `--ex-spring-spatial-fast-duration`, `--ex-state-hover`…

## A correct custom component

When nothing in the library fits, build with the same vocabulary:

```tsx
import { cn } from "@/lib/expressive/utils";

export function TripCard({ title, dates, selected, onSelect }: TripCardProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "state-layer focus-ring flex w-full flex-col gap-1 rounded-shape-large p-4 text-start",
        "bg-surface-container text-on-surface transition-[border-radius,background-color] spring-spatial-fast",
        "active:rounded-shape-medium aria-pressed:bg-secondary-container aria-pressed:text-on-secondary-container",
      )}
    >
      <span className="text-title-medium">{title}</span>
      <span className="text-body-medium text-on-surface-variant">{dates}</span>
    </button>
  );
}
```

What makes it right: a real `<button>`, state through `aria-pressed`, role-paired colors, a type role, token
corners that morph on press, spring timing, `state-layer focus-ring`, and `cn()` (tailwind-merge that knows the
type roles) for merging classes.

## Before you finish

- [ ] Only installed (or newly added) Expressive components, blocks and token utilities; no hex, palette colors, raw radii or durations.
- [ ] Every icon-only control, dialog, sheet, group, avatar and form control has an accessible name.
- [ ] Light and dark both work (dark applies under `.dark` on an ancestor).
- [ ] Keyboard: Tab reaches every control, the focus ring shows, Escape closes overlays.
- [ ] No horizontal scrolling at 390px wide; wide tables scroll inside their container.
- [ ] If you changed a component or block file, its Base UI parts and ARIA attributes are intact, and you told the user.
