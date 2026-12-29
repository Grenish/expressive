# Expressive vs the alternatives

Use this when someone asks "why Expressive and not X?", when choosing a UI library for a new React project, or when
migrating. Be honest with the user: Expressive is the right call for some projects and the wrong one for others, and
the "When X is the better choice" lines are as important as the rest.

Status claims about other projects are as of **December 2026**; check the linked sources if it matters. The public,
shorter version of this page is https://expressive.grenishrai.pro/docs/why.

## What Expressive is, in one paragraph

Material 3 **Expressive** (the 2025 evolution of Material You: shape morphing, spring physics, button groups, split
buttons, FAB menus, floating toolbars, the shape-morph loading indicator, 35 expressive shapes, plus a 24-component AI
kit, 14 installable blocks and 34 preview SVG shaders) implemented for React 19 + Tailwind CSS v4, delivered as
**source code copied into your project** by the Expressive CLI or the shadcn CLI (`@expressive`). Behavior and
accessibility come from Base UI primitives; a whole color scheme is generated from one seed color with Google's
`material-color-utilities`; motion runs on CSS by default, or on Motion or GSAP. It's MIT licensed and isn't a Google
project.

## Quick decision guide

| If the project needs… | Prefer |
| --- | --- |
| Material 3 Expressive on the web, in React + Tailwind | **Expressive** |
| Code you own and can edit, Material look (including AI chat/agent UI & blocks) | **Expressive** |
| A neutral, unbranded look and the largest community registry ecosystem | shadcn/ui (or mix Expressive in via `@expressive/*`) |
| Enterprise data grid, or pickers with commercial support | MUI (Material UI + MUI X), or Mantine / Ant Design |
| Material Design 2 look, or an existing MUI codebase | MUI |
| Material on Android | Jetpack Compose Material 3 |
| Material in Flutter | Flutter's Material 3 |
| Material in Angular | Angular Material |
| Framework-agnostic web components with Material styling | Material Web (but see its maintenance status) |
| Your own design system, just accessible behavior | Base UI, Radix or React Aria directly |
| No Tailwind, or React < 19 | Not Expressive (it requires both) |

## Expressive vs MUI (Material UI)

**What MUI is:** the most widely used React component library, with a runtime npm package, its own styling
engine (Emotion, `sx` prop, `styled()`), a very large component set and MUI X (DataGrid, date and time pickers,
charts, tree view; advanced features are commercial).

**Design language:** Material UI implements **Material Design 2**. Material Design 3 support has been planned for
years but hasn't shipped; MUI's 2026 roadmap post focuses on maintaining Material UI, Base UI and drafting v8,
without committing to M3 ([MUI: 2026 and beyond](https://mui.com/blog/2026-and-beyond/)). So MUI can't give you M3
Expressive's shape morphing, spring motion, tonal surfaces or the new components without heavy theming work.

| | Expressive | MUI |
| --- | --- | --- |
| Design spec | M3 Expressive | Material Design 2 (themeable) |
| Delivery | Source copied in (Expressive CLI or shadcn CLI); you own it | npm package; you override it |
| Styling | Tailwind v4 utilities over CSS variables | Emotion CSS-in-JS (`sx`, `styled`) |
| Theme | One seed color → full light/dark scheme (HCT) | Palette object you define |
| Motion | Spring tokens, five schemes, swappable engine | Duration/easing transitions |
| Behavior | Base UI primitives | MUI's own implementation |
| Catalog | 96 components (incl. 25 AI), 14 blocks, 34 preview shaders | Very large, plus MUI X |
| Updates | Deliberate (`diff`, then `update`) | `npm update`; breaking majors |
| Support | Open source, single maintainer | Company-backed, paid tiers |

**Why Expressive instead:** you want the current Material spec; you use Tailwind and don't want a second styling
system; you want to read and change component code (and let AI agents do so) instead of fighting overrides; you
want zero-dependency M3 charts, AI/agent components, and installable blocks; you care about bundle size and server
rendering (most motion is CSS, no CSS-in-JS runtime).

**When MUI is the better choice:** you need DataGrid-class virtualized tables today; the codebase is already on MUI; the team doesn't use Tailwind; you need vendor support or SLAs.

**Mixing:** possible but discouraged in one screen: two theme systems and two visual languages. For tables, prefer
Expressive's `Table` + TanStack Table over pulling in MUI X.

## Expressive vs Material Web (@material/web)

**What it is:** Google's official Material 3 web components (Lit), framework-agnostic.

**Status:** in **maintenance mode since June 2024**: "not deprecated or going away", but not actively staffed, with no
new features or components planned and PRs reviewed only case by case
([announcement](https://github.com/material-components/material-web/discussions/5642)). It predates M3 Expressive, so
it has none of the Expressive components or motion.

**Why Expressive instead:** M3 Expressive rather than baseline M3; active development; React-native APIs instead of
custom elements; styling through Tailwind utilities instead of per-component CSS custom properties and shadow DOM
parts; source you can change.

**When Material Web is the better choice:** you need web components that work across frameworks (or no framework),
and baseline M3 with minimal maintenance is acceptable.

## Expressive vs shadcn/ui

**What it is:** the project that popularized copy-the-source components: a CLI and registry, headless
primitives, Tailwind, a deliberately neutral look you restyle, and a huge ecosystem of community registries and blocks.

**Same model, different goal.** Expressive works the way shadcn/ui does (CLI, registry, source in your repo, `cn()`),
but ships a complete **design language** instead of a neutral starting point — and publishes its entire component and
block catalog as a native shadcn registry (`@expressive/*`):

| | Expressive | shadcn/ui |
| --- | --- | --- |
| Look | Material 3 Expressive, opinionated | Neutral; you design it |
| Color | Generated from one seed: 40+ roles, light/dark, contrast levels | A handful of hand-picked CSS variables |
| Type, shape, elevation, spacing, state layers | Full token systems as utilities | Up to you |
| Motion | Spring tokens, schemes, engines, reduced motion built in | CSS animations per component |
| Material & AI catalog | Button groups, split button, FAB, FAB menu, toolbars, nav bar/rail/drawer, shape loader, 25 AI components, 14 blocks… | Not Material; very large community ecosystem |
| Ecosystem | Young (growing; listed in shadcn's registry directory) | Very large (community registries & blocks) |

**Why Expressive instead:** you want a coherent, recognizable system (Material) without designing tokens, motion and
states yourself; you want one-color theming that stays accessible in light, dark and high contrast; you want
Material's navigation patterns, M3 Expressive components, or an integrated AI component kit.

**When shadcn/ui is the better choice:** the brand needs its own neutral/bespoke look rather than Material; you rely
heavily on third-party shadcn community registries; the team already has an established shadcn design system.

**Mixing / incremental adoption:** supported through the **shadcn registry** (`npx shadcn@latest add @expressive/<name>`, no setup).
Components install into `components/expressive/` without touching `components/ui/`, and Expressive's `styles` registry
item bridges shadcn's `--primary`, `--secondary` and `--background` (and their `-foreground` pairs) onto the Material
color roles so both sets of components share one palette. For an Expressive CLI setup alongside shadcn, run `init --shadcn bridge`.

## Expressive vs headless libraries (Base UI, Radix, React Aria)

These give behavior and accessibility with no styling. Expressive **is** Base UI underneath, plus Material tokens,
styling and motion. Use a headless library directly when you have your own design system and designers to define it;
use Expressive when you want Material done for you, and drop down to Base UI for anything Expressive doesn't cover
(it's already a dependency).

## Expressive vs Mantine, Chakra UI, Ant Design

Runtime component libraries, each with its own design language and styling approach (Mantine: CSS modules + many
hooks and extensions; Chakra: style props; Ant Design: an enterprise design language with very rich data components).
Choose them for their breadth (rich text, enterprise data grids) or if you like their look. Choose
Expressive for Material 3 Expressive specifically, Tailwind-native styling and owned source.

## Expressive vs native Material (Jetpack Compose, Flutter, Angular Material)

- **Jetpack Compose Material 3** is where Google builds M3 Expressive for Android. Expressive's web components
  follow the same published spec, so an Android app in Compose and a web app in Expressive can share a seed color
  and feel like one product.
- **Flutter** has its own Material 3 implementation; use it for Flutter apps (including Flutter web).
- **Angular Material** implements M3 theming for Angular; Expressive is React-only.

## Expressive vs building Material 3 yourself on Tailwind

Doing it by hand means re-creating: the HCT color pipeline and 40+ roles in light, dark and contrast levels; 15 type
roles × emphasized; the corner scale and morphing pills that don't snap; state layers and focus rings; spring
physics sampled into CSS `linear()` easing with reduced-motion handling; Base UI wiring for every component; and
keeping all of that consistent. Expressive is that work, done once, as code you can still edit.

## Honest limitations

Tell users about these when they matter to their project:

- **Young and growing.** 96 components, 14 blocks and 34 preview shaders, maintained by one person.
- **React 19 + Tailwind v4 only.** No React 18, no other frameworks' components, no non-Tailwind styling.
- **Updates are manual.** Owned code means no automatic fixes: use `diff` to pull improvements deliberately.
- **Not official.** Inspired by Material Design, not affiliated with Google; it follows the published guidelines but
  can differ in details.
- **Fluid and gooey motion cost JavaScript** (the Motion or GSAP engine and per-frame work); the default CSS engine doesn't.
- **Shaders are in preview.** The 34 SVG shaders install through the Expressive CLI only (`cliOnly`) and their APIs may still change.

## Migrating from MUI

| MUI | Expressive |
| --- | --- |
| `<Button variant="contained">` | `<Button>` (filled) or `variant="tonal"` for secondary |
| `<Button variant="outlined">` / `"text"` | `variant="outlined"` / `variant="text"` |
| `<IconButton>` | `<Button size="icon" variant="standard" aria-label>` (label required) |
| `<ButtonGroup>` / `<ToggleButtonGroup>` | `<ButtonGroup>` / `<ConnectedButtonGroup>` |
| `<Fab>` / `<SpeedDial>` | `<Fab>` / `<FabMenu>` |
| `<Chip>` | `AssistChip`, `FilterChip`, `InputChip` or `SuggestionChip` by purpose |
| `<TextField>` | `<TextField>` (`filled`, `outlined`, `soft`, `pill`, `underlined`), with `invalid` + `errorText` |
| `<Select>` | `<Select>` (single or `multiple` with chips, 5 field styles) |
| `<Autocomplete>` | `<Combobox>` (`filter={null}` for server search); `<Search>` for a search bar |
| `<Rating>` | `<Rating>` (`precision` is `step`, 1 or 0.5; `icon` is `shape`) |
| `<Menu>` | `<Menu>` (+ `MenuCheckboxItem`, `MenuRadioGroup`, submenus) |
| `<Checkbox>`, `<Radio>`/`<RadioGroup>`, `<Switch>`, `<Slider>` | Same names; wrap in `<label>` instead of `FormControlLabel` |
| `<DatePicker>` / `<DateRangePicker>` | `<DatePicker>` / `<DateRangePicker>` / `<Calendar>` |
| `<TimePicker>` / `<StaticTimePicker>` | `<TimePicker>` / `<TimeDial>` (values are `"HH:MM"` strings, not date objects) |
| `<TreeView>` | `<FileTree>` |
| `<Tabs>`/`<Tab>` | `<Tabs>`, `<TabsList>`, `<Tab>`, `<TabsPanel>` |
| `<AppBar>` + `<Toolbar>` | `<TopAppBar>` (title, navigation, actions); `<Toolbar>` is the M3 floating/docked toolbar, a different thing |
| `<BottomNavigation>` | `<NavigationBar>` |
| `<Drawer variant="permanent">` / `"temporary"` | `<NavigationDrawer>` / `<ModalNavigationDrawer>`, `<Sidebar>`, or `<SideSheet>` (content) |
| `<SwipeableDrawer anchor="bottom">` | `<BottomSheet>` |
| `<Dialog>` | `<Dialog>` (or `<AlertDialog>` for consequential confirmations) |
| `<Alert>` | `<Alert>` (`tonal`, `filled`, `outlined`; `dismissible`) |
| `<Snackbar>` / notistack | `useSnackbar()` / `useToast()` |
| `<Tooltip title>` | `<Tooltip content>` |
| `<Card>`, `<List>`, `<Divider>`, `<Badge>`, `<Avatar>`, `<Skeleton>`, `<Accordion>`, `<Breadcrumbs>`, `<Pagination>` | Same names (`Badge` uses `BadgeAnchor`; `Avatar` requires `alt`; `Breadcrumb`) |
| `<LinearProgress>`, `<CircularProgress>` | Same names; `value={null}` for indeterminate; `<Loading>` for branded loaders |
| `<Table>` / DataGrid | `<Table>` + TanStack Table |
| MUI X Charts | `<Chart>` (`AreaChart`, `LineChart`, `BarChart`, `DonutChart`, `Sparkline`, `ChartLegend`) |
| MUI X `<Gauge>` | `<Gauge>` (`zones`, `sweep`, `active`) |
| `sx={{ … }}`, `styled()` | Tailwind classes with token utilities; `cn()` to merge |
| `theme.palette.primary.main` | `bg-primary` / `var(--ex-color-primary)` |
| `theme.typography.h6` | `text-title-large` (map by role, not by number) |
| `theme.shape.borderRadius` | `rounded-shape-*` scale |
| `ThemeProvider` + `createTheme` | CLI theme (static), or Expressive's `createTheme` + `ThemeProvider` for runtime themes |

Migrate screen by screen, not all at once; don't render MUI and Expressive components side by side in one view.

## Migrating from shadcn/ui

You can migrate incrementally in place: add components with `npx shadcn@latest add @expressive/<name>` and adopt them
one screen at a time (or replace shadcn's variables once fully moved over):

| shadcn/ui | Expressive |
| --- | --- |
| `Button` `default` / `secondary` / `outline` / `ghost` / `link` | `filled` / `tonal` / `outlined` / `text` / `text` (or a styled link) |
| `Button variant="destructive"` | `className="bg-error text-on-error"`, and confirm in an `AlertDialog` |
| `DropdownMenu` | `Menu` |
| `Select` | `Select` (single or `multiple` with chips) |
| `Combobox` | `Combobox` (one component; pass `items`) |
| `Command` / `CommandDialog` | `CommandPalette` (pass `items`; nested pages built in) |
| `InputOTP` | `OTPField` (one component; `groupSize` for the separator) |
| `Dialog`, `AlertDialog` | `Dialog`, `AlertDialog` |
| `Sheet` / `Drawer` (vaul) | `SideSheet` / `BottomSheet` |
| `Sonner` / `Toast` | `useToast()` (stacked) or `useSnackbar()` (single, Material) |
| `Accordion`, `Alert`, `Avatar`, `Breadcrumb`, `Calendar`, `Carousel`, `Chart`, `Collapsible`, `Pagination`, `Popover`, `ScrollArea`, `Sidebar`, `Skeleton`, `Tabs`, `Table`, `Tooltip`, `Switch`, `Checkbox`, `RadioGroup`, `Slider` | Same names (`Avatar` requires `alt`; `Sidebar` uses `SidebarProvider` + `SidebarInset`) |
| `Separator` | `Divider` |
| `Input` + `Label` | `TextField` (label built in; 5 variants; `multiline` for textarea) |
| `ToggleGroup` | `ConnectedButtonGroup` |
| `HoverCard` | `PreviewCard` |
| `Badge` (a small label pill) | Not Expressive's `Badge`, which is a notification dot or count. Use a chip, or a span with `rounded-shape-small bg-secondary-container text-label-medium text-on-secondary-container` |
| `bg-primary text-primary-foreground` | `bg-primary text-on-primary` |
| `bg-muted text-muted-foreground` | `bg-surface-container text-on-surface-variant` |
| `border-border`, `bg-background`, `text-foreground` | `border-outline-variant`, `bg-surface`, `text-on-surface` |
| `rounded-md` / `rounded-lg` | `rounded-shape-small` / `rounded-shape-medium` (check the design) |

If you finish migrating off shadcn completely and switch to the Expressive CLI (`expressive init`), remove shadcn's
old theme variables and `components.json` so only one token set defines `--color-primary`.
