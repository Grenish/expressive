import type { MaterialShapeName } from "@/registry/tokens/material-shapes";

export type ChangeCategory = "components" | "registry" | "docs" | "fixes";
export type ChangeKind = "added" | "improved" | "fixed";

export interface ChangeItem {
  kind: ChangeKind;
  category: ChangeCategory;
  title: string;
  /** Inline summary supporting `code` and [links](/path) syntax via `rich()`. */
  description: string;
}

export interface ChangelogRelease {
  id: string;
  /** ISO date for `<time dateTime>`. */
  date: string;
  /** Human-readable date shown on the timeline rail. */
  displayDate: string;
  title: string;
  /** Optional version or milestone pill (e.g. `"Latest"`, `"v0.0.1"`). */
  tag?: string;
  /** Material shape mark on the timeline rail. */
  shape: MaterialShapeName;
  summary: string;
  changes: ChangeItem[];
  /** Quick-jump links to highlighted pages or components in this update. */
  highlights?: Array<{ label: string; href: string }>;
}

export const CHANGELOG_CATEGORIES: Array<{ value: "all" | ChangeCategory; label: string }> = [
  { value: "all", label: "All updates" },
  { value: "components", label: "Components" },
  { value: "registry", label: "Registry & CLI" },
  { value: "docs", label: "Docs & site" },
  { value: "fixes", label: "Fixes" },
];

export const changelog: ChangelogRelease[] = [
  {
    id: "component-craft-overhaul",
    date: "2026-12-10",
    displayDate: "December 10, 2026",
    title: "Component craft & creative variants",
    tag: "Latest",
    shape: "flower",
    summary:
      "Introduced Expressive's zero-dependency Chart component alongside a broad polish pass across core interactive components — modern text fields, nine creative tab designs, styled collapsibles, tonal cards, unified icon buttons, split-track sliders, and keyline carousels.",
    highlights: [
      { label: "Chart", href: "/docs/components/chart" },
      { label: "Text field", href: "/docs/components/text-field" },
      { label: "Collapsible", href: "/docs/components/collapsible" },
      { label: "Card", href: "/docs/components/card" },
      { label: "Tabs", href: "/docs/components/tabs" },
      { label: "Button", href: "/docs/components/button" },
      { label: "Slider", href: "/docs/components/slider" },
      { label: "Carousel", href: "/docs/components/carousel" },
    ],
    changes: [
      {
        kind: "added",
        category: "components",
        title: "Expressive Chart component",
        description:
          "Added [Chart](/docs/components/chart) — a zero-dependency responsive SVG suite (`AreaChart`, `LineChart`, `BarChart`, `DonutChart`, `Sparkline` and interactive `ChartLegend`) themed from HCT color roles with Material 3 shape markers, pill-capped bars, gapped donut segments, keyboard scrubbing, live screen-reader announcements and `sr-only` data tables.",
      },
      {
        kind: "improved",
        category: "components",
        title: "AI component kit polish",
        description:
          "Refined all ten [AI components](/docs/ai): elevated focus-framed [PromptInput](/docs/components/prompt-input) with pill suggestions, fixed prose link bleed on [InlineCitation](/docs/components/sources) inside [Message](/docs/components/message), opaque tonal surfaces for [ToolCall](/docs/components/tool-call), [Plan](/docs/components/plan), [Reasoning](/docs/components/reasoning) and [ArtifactCard](/docs/components/artifact), segmented `Preview / Code` tabs on [Artifact](/docs/components/artifact), capability badges and pill triggers on [ModelSelector](/docs/components/model-selector), and a reactive aura halo on [VoiceInput](/docs/components/voice-input).",
      },
      {
        kind: "improved",
        category: "components",
        title: "Modern TextField",
        description:
          "Expanded [TextField](/docs/components/text-field) to five styles (`filled`, `outlined`, `soft`, `pill`, `underlined`) with `labelPlacement` (`inside` / `outside`), three sizes (`sm`, `md`, `lg`), a true transparent `<fieldset>` border notch on `outlined`, inline `prefix` and `suffix`, `clearable` action, automatic `passwordToggle`, live `tabular-nums` character counter (`showCount`), and scroll-safe multiline padding.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Styled Collapsible variants",
        description:
          "Upgraded [Collapsible](/docs/components/collapsible) with five ready-to-use Material 3 Expressive styles (`filled`, `outlined`, `tonal`, `pill`, `ghost`) alongside the unstyled `plain` default, plus `icon`, `supportingText`, `meta`, animated `chevron` / `plus` indicators, and fluid press feedback.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Expressive Card system",
        description:
          "Added `tonal`, `primary` and `tertiary` surface variants to [Card](/docs/components/card), concentric inset `CardMedia` with aspect ratios and overlays, `orientation=\"horizontal\"` with `CardBody`, `CardHeader` `leading`/`action` slots, `CardEyebrow`, `selected`/`disabled` states, fixed spring press corner morphing, and pointer ripples.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Nine creative Tabs designs",
        description:
          "Added seven new visual variants to [Tabs](/docs/components/tabs) — `pill`, `segmented`, `floating`, `morph`, sculpted concave `folder` tabs, `wavy` sine-wave indicators, and rolling 35-shape `shape` markers — plus full `orientation=\"vertical\"` support.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Unified Button & icon sizes",
        description:
          "Folded icon buttons into [Button](/docs/components/button) via `size=\"icon\"` (`icon-xs` to `icon-xl`, `standard` variant, narrow/default/wide widths). `IconButton` and `ToggleIconButton` stay exported as backward-compatible aliases.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Split-track Slider, keyline Carousel & continuous NavigationRail",
        description:
          "Upgraded [Slider](/docs/components/slider) with five sizes (`xs`–`xl`), real 6px handle gaps, `centered` mode, discrete `stops`, `valueIndicator`, and inset icons; rebuilt [Carousel](/docs/components/carousel) on M3 keyline masking with drag-and-fling springs; and smoothed [NavigationRail](/docs/components/navigation-rail) expand/collapse transitions.",
      },
      {
        kind: "improved",
        category: "docs",
        title: "Specimen previews & dual CLI tabs",
        description:
          "Updated component pages with an interactive dot-grid specimen canvas (with inline light/dark toggle) and side-by-side Expressive CLI / shadcn CLI install methods.",
      },
    ],
  },
  {
    id: "ai-components-kit",
    date: "2026-12-08",
    displayDate: "December 8, 2026",
    title: "AI components kit & docs redesign",
    tag: "60 components",
    shape: "sunny",
    summary:
      "Introduced a complete Material 3 Expressive kit for chat and agentic interfaces alongside a redesigned landing page, refreshed documentation frame, and Next.js 16.5.1 upgrade.",
    highlights: [
      { label: "AI kit overview", href: "/docs/ai" },
      { label: "Conversation", href: "/docs/components/conversation" },
      { label: "Prompt input", href: "/docs/components/prompt-input" },
      { label: "Reasoning", href: "/docs/components/reasoning" },
      { label: "Tool call", href: "/docs/components/tool-call" },
      { label: "Artifact", href: "/docs/components/artifact" },
    ],
    changes: [
      {
        kind: "added",
        category: "components",
        title: "Ten AI components & five primitives",
        description:
          "Added [Conversation](/docs/components/conversation), [Message](/docs/components/message), [PromptInput](/docs/components/prompt-input), [ModelSelector](/docs/components/model-selector), [VoiceInput](/docs/components/voice-input), [Reasoning](/docs/components/reasoning), [ToolCall](/docs/components/tool-call), [Sources](/docs/components/sources), [Plan](/docs/components/plan), and [Artifact](/docs/components/artifact), plus [Collapsible](/docs/components/collapsible), [Popover](/docs/components/popover), [PreviewCard](/docs/components/preview-card), [ScrollArea](/docs/components/scroll-area), and [Skeleton](/docs/components/skeleton).",
      },
      {
        kind: "added",
        category: "docs",
        title: "Live AI assistant showcase",
        description:
          "Launched the [AI components](/docs/ai) overview page featuring an interactive end-to-end agent workspace with streaming traces, tool approvals, citations, and a responsive artifact sheet.",
      },
      {
        kind: "improved",
        category: "docs",
        title: "Redesigned landing page & docs frame",
        description:
          "Rebuilt the homepage with an interactive hero collage and seed color switcher, refined docs typography and hairline structure, and added morphing Material shape markers to sidebar sections.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Next.js 16.5.1 security update",
        description: "Upgraded the documentation app to Next.js `16.5.1` and aligned Sharp dependency pinning.",
      },
    ],
  },
  {
    id: "shadcn-registry",
    date: "2026-12-07",
    displayDate: "December 7, 2026",
    title: "shadcn CLI registry & date picker fixes",
    tag: "Registry",
    shape: "cookie-9",
    summary:
      "Published every Expressive component and token bundle as a native shadcn registry, allowing existing shadcn projects to adopt Expressive components with one command.",
    highlights: [
      { label: "Installation", href: "/docs/installation" },
      { label: "Date picker", href: "/docs/components/date-picker" },
      { label: "Motion", href: "/docs/motion" },
    ],
    changes: [
      {
        kind: "added",
        category: "registry",
        title: "shadcn registry distribution",
        description:
          "Published all components in shadcn registry format at `/r/shadcn/<name>.json` (`npx shadcn add @expressive/button`). Files install cleanly into `components/expressive` and `lib/expressive` while mapping shadcn CSS variables to Material color roles.",
      },
      {
        kind: "improved",
        category: "registry",
        title: "Context-based motion adapter switching",
        description:
          "Switched shadcn motion adapters to configure engines through `MotionAdapterContext` so subsequent `shadcn add` commands never overwrite custom motion settings.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "DatePicker defaultMonth handling",
        description:
          "Fixed [DatePicker](/docs/components/date-picker) and `DateRangePicker` so `calendarProps.defaultMonth` is respected when no date is selected instead of resetting to the current month.",
      },
    ],
  },
  {
    id: "expressive-expansion",
    date: "2026-10-20",
    displayDate: "October 20, 2026",
    title: "26 new components & agent skills",
    tag: "45 components",
    shape: "clover-4",
    summary:
      "More than doubled the component library from 19 to 45 components and shipped official agent skills and migration guides for MUI and shadcn/ui.",
    highlights: [
      { label: "Agent skills", href: "/docs/agent-skills" },
      { label: "Why Expressive", href: "/docs/why" },
      { label: "Button group", href: "/docs/components/button-group" },
      { label: "Sidebar", href: "/docs/components/sidebar" },
      { label: "Table", href: "/docs/components/table" },
    ],
    changes: [
      {
        kind: "added",
        category: "components",
        title: "26 new M3 Expressive components",
        description:
          "Shipped [ButtonGroup](/docs/components/button-group), [SplitButton](/docs/components/split-button), [FabMenu](/docs/components/fab-menu), [Menu](/docs/components/menu), [Select](/docs/components/select), [Calendar](/docs/components/calendar), [DatePicker](/docs/components/date-picker), [Tabs](/docs/components/tabs), [Toolbar](/docs/components/toolbar), [NavigationDrawer](/docs/components/navigation-drawer), [Breadcrumb](/docs/components/breadcrumb), [Pagination](/docs/components/pagination), [Sidebar](/docs/components/sidebar), [List](/docs/components/list), [Divider](/docs/components/divider), [BottomSheet](/docs/components/bottom-sheet), [SideSheet](/docs/components/side-sheet), [Table](/docs/components/table), [Accordion](/docs/components/accordion), [Avatar](/docs/components/avatar), [Carousel](/docs/components/carousel), [CodeBlock](/docs/components/code-block), [Badge](/docs/components/badge), [Toast](/docs/components/toast), [Alert](/docs/components/alert), and [AlertDialog](/docs/components/alert-dialog).",
      },
      {
        kind: "added",
        category: "registry",
        title: "Agent skills package",
        description:
          "Published installable `expressive` and `expressive-contributor` skills via `npx skills add Grenish/expressive` with auto-generated component reference tables.",
      },
      {
        kind: "added",
        category: "docs",
        title: "Why Expressive & Agent skills guides",
        description:
          "Added [Why Expressive](/docs/why) with side-by-side comparisons and migration tables from MUI and shadcn/ui, plus the [Agent skills](/docs/agent-skills) setup guide.",
      },
    ],
  },
  {
    id: "docs-search-llms",
    date: "2026-10-18",
    displayDate: "October 18, 2026",
    title: "Docs search, llms.txt & social cards",
    shape: "soft-burst",
    summary:
      "Made every documentation page searchable offline, machine-readable for AI assistants, and shareable with per-route Open Graph artwork.",
    highlights: [
      { label: "Introduction", href: "/docs" },
      { label: "CLI reference", href: "/docs/cli" },
    ],
    changes: [
      {
        kind: "added",
        category: "docs",
        title: "Pagefind search, Markdown copies & llms.txt",
        description:
          "Added client-side search (`⌘K`), per-page `.md` exports with one-click copy, `llms.txt` and `llms-full.txt` bundles, dynamic per-page Open Graph cards, and a spring-animated `On this page` table of contents.",
      },
      {
        kind: "improved",
        category: "docs",
        title: "Phosphor icons & package-manager tabs",
        description:
          "Adopted Phosphor icons across the docs site, added `npm` / `pnpm` / `yarn` / `bun` tabs to every CLI command, and added contributing guidelines and GitHub templates.",
      },
    ],
  },
  {
    id: "initial-release",
    date: "2026-10-16",
    displayDate: "October 16, 2026",
    title: "Initial release",
    tag: "v0.0.1",
    shape: "arch",
    summary:
      "First public release of Expressive and the `@grenishrai/expressive` CLI: seed-based Material 3 color generation, spring physics, 35 morphing shapes, and 19 foundational React 19 + Tailwind CSS v4 components.",
    highlights: [
      { label: "Color", href: "/docs/color" },
      { label: "Shape", href: "/docs/shape" },
      { label: "Motion", href: "/docs/motion" },
      { label: "Theming", href: "/docs/theming" },
    ],
    changes: [
      {
        kind: "added",
        category: "registry",
        title: "@grenishrai/expressive CLI v0.0.1",
        description:
          "Released the source-first CLI with `init`, `add`, `theme`, `diff`, and `list` commands to copy Material 3 Expressive components directly into React 19 + Tailwind CSS v4 projects.",
      },
      {
        kind: "added",
        category: "components",
        title: "Core tokens, 35 shapes & 19 components",
        description:
          "Shipped HCT dynamic [Color](/docs/color) (9 schemes, light/dark, contrast), 15 [Typography](/docs/typography) roles with emphasized weights, 35 morphing [Shapes](/docs/shape), [Motion](/docs/motion) spring schemes (CSS, Motion and GSAP adapters), [Loading](/docs/components/loading) indicators, and 19 accessible Base UI components.",
      },
      {
        kind: "added",
        category: "docs",
        title: "Documentation & live theme customizer",
        description:
          "Launched the interactive docs site where changing seed color, scheme variant, contrast, or motion updates every page and demo live.",
      },
    ],
  },
];
