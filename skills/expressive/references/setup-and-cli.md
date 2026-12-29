# Setup and the CLI

Expressive distributes source code in two ways:

1. **The Expressive CLI (`@grenishrai/expressive`)** — full setup (`init`, `add`, `theme`, `list`, `info`, `search`, `diff`, `doctor`, `audit`), static seed
   theme generation, all 94 components, all 12 blocks, and all 34 preview SVG shaders.
2. **The shadcn CLI (`@expressive` registry)** — drop Expressive components and blocks directly into an existing
   shadcn/ui project without running `expressive init`.

Run the Expressive CLI through the project's package manager:

| npm | pnpm | Yarn | Bun |
| --- | --- | --- | --- |
| `npx @grenishrai/expressive …` | `pnpm dlx @grenishrai/expressive …` | `yarn dlx @grenishrai/expressive …` | `bunx @grenishrai/expressive …` |

Installed globally (`npm i -g @grenishrai/expressive`), the command is `expressive`. The examples below use `npx`;
switch to whichever package manager the lockfile shows.

## Requirements

- Node.js 20.12 or newer, React 19 and TypeScript.
- Tailwind CSS v4, with a global CSS file containing `@import "tailwindcss"`. If Tailwind isn't set up, set it up
  first (or pass `--css path/to/file.css`).
- Any React 19 setup. The CLI auto-detects:
  - **Next.js** (App Router sets `rsc: true` to keep `"use client"` directives; Pages Router sets `rsc: false`)
  - **Vite** (`src/index.css`, `rsc: false`; also checks `tsconfig.app.json` for aliases)
  - **TanStack Start** (`@tanstack/react-start`, `src/styles/app.css`, `rsc: false`)
  - **Laravel (React + Inertia)** (`laravel-vite-plugin` or `artisan`; defaults to `resources/js/` when no alias is set, skips `vendor/` and `storage/` during CSS detection, `rsc: false`; start from `laravel new my-app --react`)
  - **React Router v7 / Remix** (`@react-router/dev` or `@remix-run/react`; picks up `~/*` aliases automatically, `rsc: false`)
  - **Astro** (`astro` with `@astrojs/react`; hydrate interactive components with `client:load` or `client:visible`, `rsc: false`)
  - **Manual setup** (no CLI: copy source from https://expressive.grenishrai.pro/docs/installation/manual or fetch `/r/<name>.json`)

## init (once per Expressive CLI project)

```bash
npx @grenishrai/expressive init
npx @grenishrai/expressive init --yes --seed "#0B57D0" --motion motion
```

Interactive by default. It asks six things (all changeable later with `theme`):

| Question | Flag | Default | Notes |
| --- | --- | --- | --- |
| Seed color | `--seed <hex>` | `#6750A4` | The one color the whole scheme is generated from. |
| Color scheme | `--variant <scheme>` | `expressive` | `expressive`, `tonal-spot`, `vibrant`, `neutral`, `monochrome`, `fidelity`, `content`, `rainbow`, `fruit-salad`. |
| Font | `--font <family>` | `Roboto Flex` | A family name or a CSS variable such as `var(--font-geist)`. Loading the font is up to the app. |
| Motion scheme | `--scheme <scheme>` | `expressive` | `expressive`, `standard`, `tactile`, `fluid` or `gooey`. |
| Motion engine | `--motion <engine>` | `css` (`motion` when the scheme is fluid or gooey) | `css`, `motion` or `gsap`. |
| Corner scale | `--shape <scale>` | `expressive` | `expressive`, `soft` (×1.25) or `sharp` (×0.5). |

Other flags: `-y/--yes` (no prompts, defaults for anything not passed), `--contrast <-1..1>`, `--css <file>`,
`--no-install`, `-c/--cwd <path>`, `-r/--registry <url|path>`.

Instead of a seed, start from a preset (`--preset material|ocean|forest|lagoon|orchid|graphite`), a theme link copied from
the docs site's Customize panel (`--from "https://expressive.grenishrai.pro/?seed=…"`), or a logo
(`--from-image public/logo.svg`, PNG, JPEG or SVG). Other flags win over them. `theme` takes the same three.

What it does:

1. Writes `expressive.json` (choices, folders, import aliases).
2. Copies tokens and helpers into the lib folder (`lib/expressive/`): `utils.ts` (`cn`), `tokens/*`, the motion layer
   (`spring.ts`, `use-motion.ts`, `use-fluid.ts`, `use-goo.ts`, adapters).
3. Adds `expressive.css` next to the global CSS and imports it after Tailwind.
4. Writes the theme's CSS variables into the global CSS between `/* expressive:theme:start */` and
   `/* expressive:theme:end */`.
5. Installs the npm packages those files use, with the package manager the lockfile points to.

**When an agent runs init:** prefer `--yes` with explicit flags so nothing blocks on a prompt. Ask the user for a seed
color and font if they care about branding; otherwise the defaults are fine and changeable with `theme`.

## add

```bash
# Components
npx @grenishrai/expressive add button dialog text-field
# AI components
npx @grenishrai/expressive add conversation message prompt-input reasoning tool-call
# Complete blocks (installs the block and every component it composes)
npx @grenishrai/expressive add sign-in ai-chatbox analytics-dashboard
# Preview SVG shaders (Expressive CLI only)
npx @grenishrai/expressive add mesh-gradient grain
# Extras
npx @grenishrai/expressive add theme-provider motion-adapter-motion motion-adapter-gsap
```

- Copies each item and its Expressive dependencies (e.g. `split-button` brings `menu`, `ripple`, `utils`; a block like
  `ai-copilot` brings all 13 of its composed components) and installs npm dependencies (`@base-ui/react`,
  `class-variance-authority`, `react-day-picker`…).
- Rewrites imports to the project's aliases, or to relative paths when there are none.
- Without names it opens a searchable picker. That needs a terminal, so agents should always pass names.
- Existing files with local changes: asks before replacing. `--yes` keeps them (and lists them); `--overwrite`
  replaces them. Other flags: `--no-install`, `-c/--cwd`, `-r/--registry`.
- Item names are kebab-case. Don't memorize slugs:
  - **94 components & 34 preview shaders:** see `references/components.md` (or run `npx @grenishrai/expressive list`).
  - **12 blocks:** see `references/blocks.md`.
  - **Extras:** `theme-provider`, `motion-adapter-motion`, `motion-adapter-gsap`.

## theme

Regenerates the CSS variables between the theme markers and saves the settings to `expressive.json`.

```bash
npx @grenishrai/expressive theme --seed "#B3261E" --variant vibrant
npx @grenishrai/expressive theme --contrast 0.5          # -1 (lower) … 0 (standard) … 1 (high)
npx @grenishrai/expressive theme --font "var(--font-geist)"
npx @grenishrai/expressive theme --shape soft
npx @grenishrai/expressive theme --scheme fluid --motion motion
npx @grenishrai/expressive theme --fluid "wobble=0.2,squash=0.1"          # viscosity, maxStretch, squash, wobble; "default" resets
npx @grenishrai/expressive theme --dark-selector '[data-theme="dark"]'    # when dark mode isn't the .dark class
npx @grenishrai/expressive theme export --mode light --out tokens/light.json
```

Flags: `--seed`, `--variant`, `--contrast`, `--font`, `--brand-font`, `--plain-font`, `--shape`, `--scheme`, `--motion`, `--preset`, `--from`, `--from-image`, `--fluid`, `--dark-selector`, `-y/--yes`, `--no-install`, `-r/--registry`, `-c/--cwd`.
Settings you don't pass stay as they are. In a terminal, `theme` without flags asks for each setting; pass `--yes` to only
regenerate the CSS from `expressive.json`. Each run prints the main colors and warns when text contrast is below WCAG AA.

`theme export` prints the tokens to stdout, or to a file with `--out`: `--format dtcg` (W3C design tokens, the default),
`json` or `css`. For Figma, export `--mode light` and `--mode dark` and import both files into one collection.

`--motion` switches engines: it installs the adapter and repoints `tokens/motion.ts`. Anything between the markers is
replaced, so custom CSS overrides go **below** `/* expressive:theme:end */`.

## doctor and audit

Run `doctor` first when components look unstyled or imports fail. It checks React and Tailwind versions, the import order
in the global CSS, the generated theme, aliases, the motion engine and npm packages. `doctor --fix` repairs the import
order, the theme block, the engine wiring and missing packages.

Run `audit` after building UI with Expressive. It flags palette and raw colors, `rounded-lg`-style corners, fixed durations,
text on the wrong container and fluid or gooey motion on the CSS engine, and names the token to use. Fix the findings; only for a
deliberate exception (a brand logo, artwork) add `expressive-audit-ignore` in a comment on or above the line, or
`expressive-audit-ignore-file` for the whole file. Both exit with code 1 when they find problems.

## Commands

| Command | What it does |
| --- | --- |
| `init` | Set up config, tokens, the motion layer, the stylesheet and your theme. |
| `add [items...]` | Show a plan and copy items and dependencies. Without items, pick them from a searchable list. Use `--group ai`, `--group shaders`, `--group blocks` or `--all` for every public item. |
| `theme` | Change the theme step by step, or set `--seed`, `--variant`, `--contrast` (−1 to 1), `--font`, `--shape`, `--scheme` or `--motion`. Override either font with `--brand-font` or `--plain-font`. |
| `theme export` | Print the theme as W3C design tokens, JSON or CSS (`--format dtcg`, `json` or `css`). Write it to a file with `--out`. For Figma, export one file per mode with `--mode light` and `--mode dark`. |
| `list` | Browse groups and status badges. Filter by `--group`, `--type` (component, block, shader or lib), `--installed` or `--modified`. |
| `search <query>` | Search names, descriptions and groups. |
| `info <item>` | Show files, dependencies, install status and an import example. |
| `diff [item]` | Compare one item or all installed items, including shared helpers. Use `--stat` for line counts and `--exit-code` to exit 1 on differences. |
| `update [items...]` | Merge upstream changes into your copies. Preview them with `--dry-run`. |
| `remove <items...>` | Delete items nothing imports anymore. |
| `skills` | Install or update the agent skill in your project. |
| `mcp` | Run an MCP server with read-only tools for coding agents. |
| `registry build [manifest]` | Build your own registry. |
| `doctor` | Check versions, CSS imports, the theme, import aliases, the motion engine, the lock and npm packages. `--fix` repairs what it safely can. |
| `audit [paths...]` | Find styling that goes around the theme: raw colors, corners and durations, and text colors on the wrong container. |

Use `add --dry-run` to see files and packages without writing or installing anything. For changed files,
`add` asks before replacing them, `--yes` keeps them and `--overwrite` replaces them. Run `diff` first to see what
you would lose.
Commands that read the registry accept `--registry <url|path>`, and every command accepts `--cwd <path>`. Relative registry paths start in the project directory.

`init` and `theme` also take a starting point. Flags next to it win:

- `--preset <name>`: `material`, `ocean`, `forest`, `lagoon`, `orchid` or `graphite`.
- `--from "<link>"`: a theme link. Choose a theme with **Customize** on the docs site, then **Copy CLI command**.
- `--from-image <path>`: take the seed color from a logo or picture (PNG, JPEG or SVG).

Two more settings are for special cases: `--dark-selector '[data-theme="dark"]'` when your app doesn't use a `.dark`
class, and `--fluid "wobble=0.2,squash=0.1"` to tune the fluid scheme (`--fluid default` resets it).

`doctor` and `audit` exit with code 1 when they find problems, so they work in CI. To keep a raw value on purpose, put
`expressive-audit-ignore` in a comment on that line or the line above, or `expressive-audit-ignore-file` anywhere in the file.

Run any command with `--help` for its options. Install globally (`npm i -g @grenishrai/expressive`) to use the
shorter `expressive` command.

```bash
npx @grenishrai/expressive init --yes --seed "#0B57D0" --scheme fluid --motion motion
npx @grenishrai/expressive theme --seed "#B3261E" --variant vibrant
npx @grenishrai/expressive theme --from-image public/logo.svg
npx @grenishrai/expressive theme export --mode light --out tokens/light.json
npx @grenishrai/expressive list --type shader
npx @grenishrai/expressive search dialog
npx @grenishrai/expressive info button
npx @grenishrai/expressive add --group ai --dry-run
npx @grenishrai/expressive diff --stat --exit-code
npx @grenishrai/expressive doctor --fix
npx @grenishrai/expressive audit src
```

### Updating owned code

Commit `.expressive-lock.json`. For each item it holds the registry source your copy is based on, with your
imports applied, so `update` can tell your edits from upstream changes. That includes source from private
registries: keep the lock as private as your project. The lock follows `dirs` and `aliases` in `expressive.json`,
so you can still move folders.

For a project from before the lock, run `update --adopt --no-install`. It tracks everything you have, uses today's
registry as the base and keeps your copies. Name items to adopt only those.

Run `update --dry-run` to preview all tracked items or `update button` for one dependency tree. Clean
changes apply directly. Independent edits merge automatically. For overlapping edits, choose a copy
in a terminal. In CI, JSON mode or a dry run, conflicts exit 1 before writing any files. Use
`--no-install` to skip npm packages. Review obsolete files manually when upstream drops a path.

`remove button --dry-run` checks tracked dependencies and literal imports in project source. Remove
those references first. Confirm modified files in a terminal. Add `--prune` to include unused internal
helpers. Check computed imports yourself. Removal leaves npm packages and your theme alone.

### Registries

Add a `registries` map to `expressive.json`. Use environment references for credentials.

```json
{
  "registries": {
    "@acme": {
      "url": "https://ui.example.org/r",
      "headers": { "Authorization": "Bearer ${ACME_TOKEN}" }
    },
    "@team": "./team/public/r"
  }
}
```

Run `add @acme/billing-card button` or `list -r @acme`. Plain names use `registry`. Inside an item,
plain dependencies stay in its registry. Use a qualified dependency to cross registries.
`@expressive` defaults to the public catalog. With headers or environment
variables, redirects aren't followed, so credentials only reach the server you configured: use its final HTTPS
URL. Review source and packages before trusting a registry.

To publish a registry, put this in `registry.json` next to `src/components/billing-card.tsx`:

```json
{
  "items": [{
    "name": "billing-card",
    "type": "component",
    "description": "Invoice summary",
    "files": [{ "path": "components/billing-card.tsx", "target": "components" }],
    "dependencies": [],
    "registryDependencies": ["@expressive/button"]
  }]
}
```

Run `registry build registry.json --output public/r` and serve that directory as static files.
Paths start under the manifest's `src/`. Their first folder is stripped on install. Targets are
`components`, `lib`, `tokens` and `styles`. Items use the [published schema](https://expressive.grenishrai.pro/schema/registry-item.json).

### Agent setup

`skills` or `init --skills` copies the bundled skill to `skills/expressive` inside each detected
`.claude`, `.cursor`, `.agents` or `.codex` project folder. Rerun with a newer CLI to update.
Use `skills --overwrite` only after reviewing local edits. For global installs use
`npx skills add Grenish/expressive --skill expressive -g`.

### Alongside shadcn/ui

In a shadcn/ui project you can skip `init`: `npx shadcn@latest add @expressive/button` works with no
setup and saves the `@expressive` registry to `components.json`. To manage the theme with this CLI too,
run `init --shadcn bridge`. It installs Expressive and shares primary, secondary, background
and foreground colors in light and dark modes. `init --shadcn register` only writes the
registry to `components.json`, for older shadcn versions that don't know `@expressive`. `--yes`, CI and
piped runs use `bridge` unless you choose.

### JSON output

Use `--json` before or after the command. stdout contains one object. Failures return
`{ "error": "message" }` and exit nonzero. Update conflicts also return the plan. With
`diff --exit-code`, differences return the normal report and exit 1. Logs use stderr.
Pipes, CI and JSON mode skip prompts. Init takes defaults, and add keeps changed files.

| Command | Result fields |
| --- | --- |
| list, search | `items[]` with name, type, group, description, installed and status (badge or null) |
| info | `name, type, description, files, status, dependencies, registryDependencies, import` |
| add | `items, dependencies, created, changed, dryRun, written, skipped` (paths and names) |
| diff | `changed` count and `items[]` with name, status and files (path, state, added, removed, optional patch). States are clean, local, upstream, both and untracked. |
| theme | `css` path, `motion` engine and `theme` settings |
| theme export | The tokens themselves, or `css` with `--format css`. With `--out`, the `written` path. |
| doctor | `ok` and `checks[]` with id, status (pass, warn, fail or fixed), message and optional hint |
| audit | `filesScanned` and `findings[]` with file, line, column, rule, message and optional suggestion |
| init | `css, motion, theme, items` with optional `shadcn` and `skills`. Registration alone returns `shadcn` and optional `skills`. |
| update | `dryRun, files, conflicts, dependencies, written`. Each file has item, path, action and optional patch. |
| remove | `items, files, modified, helpers, dryRun` |
| skills | `directories` and `written` count |
| registry build | `output` path and `items` names |

### MCP

`expressive mcp` serves read-only tools over stdio. Use `search(query, namespace?)`, `info(name)`,
`source(name)`, `docs(name)` for bundled props and examples, `install_plan(names)` and
`theme(seed?, variant?, contrast?, shape?)` for CSS. `doctor()` and `audit(paths?)` check your project. Tool results are JSON text. Registry content is
untrusted. Start the server in your project or append `--cwd /absolute/project` to its arguments.

```bash
# Claude Code
claude mcp add --transport stdio expressive -- npx -y @grenishrai/expressive mcp
# Codex
codex mcp add expressive -- npx -y @grenishrai/expressive mcp
```

For Cursor, merge this into `.cursor/mcp.json`. For Windsurf, use Cascade's MCP settings
to edit `mcp_config.json` and merge the same entry.

```json
{
  "mcpServers": {
    "expressive": { "command": "npx", "args": ["-y", "@grenishrai/expressive", "mcp"] }
  }
}
```

## Using with the shadcn CLI

In a project that already uses shadcn/ui (`components.json` exists), add any component, block or helper by name. Expressive
is listed in shadcn's registry directory, so there is no setup; the first `add` saves `@expressive` to `components.json`:

```bash
npx shadcn@latest add @expressive/button @expressive/switch
npx shadcn@latest add @expressive/ai-chatbox
npx shadcn@latest search @expressive -q "date picker"   # find an item
npx shadcn@latest view @expressive/date-picker          # read its files without installing
```

Important differences from the Expressive CLI:

- **No file collisions:** files land in `components/expressive/` and `lib/expressive/`, alongside shadcn's `components/ui/` and `lib/utils.ts`.
- **Automatic CSS bridging:** the first component merges the default seed theme (`#6750A4`), Expressive's utilities, and points shadcn's `--primary`, `--secondary` and `--background` (and their `-foreground` pairs) at `--ex-color-*`, so shadcn and Expressive components share one Material palette. Typography inherits `--font-sans` (falling back to `"Roboto Flex"`).
- **Custom seed color:** add `@expressive/theme-provider` and pass `<ThemeProvider theme={createTheme({ colors: { seed: "#…" } })}>` (or override `--ex-*` variables in CSS).
- **Switching motion engines:** add `@expressive/motion-adapter-motion` (or `motion-adapter-gsap`) and pass `adapter` through `<MotionAdapterContext value={adapter}>` in your client `providers.tsx`. **Do not** edit `lib/expressive/tokens/motion.ts` in a shadcn project — shadcn reinstalls `motion.ts` with each component that depends on `motion`, which would trigger overwrite prompts on every later `shadcn add`.
- **Preview shaders are CLI-only:** the 34 SVG shaders (`cliOnly: true`) are not published in `/r/shadcn/`; install them with the Expressive CLI or copy their source from https://expressive.grenishrai.pro/shaders.

## expressive.json

```json
{
  "$schema": "https://expressive.grenishrai.pro/schema.json",
  "registry": "https://expressive.grenishrai.pro/r",
  "framework": "next",
  "rsc": true,
  "css": "src/app/globals.css",
  "motion": "css",
  "theme": {
    "seed": "#6750A4",
    "variant": "expressive",
    "contrast": 0,
    "font": { "brand": "Roboto Flex", "plain": "Roboto Flex" },
    "shape": "expressive",
    "motionScheme": "expressive"
  },
  "dirs": {
    "components": "src/components/expressive",
    "lib": "src/lib/expressive",
    "tokens": "src/lib/expressive/tokens",
    "styles": "src/app"
  },
  "aliases": {
    "components": "@/components/expressive",
    "lib": "@/lib/expressive",
    "tokens": "@/lib/expressive/tokens"
  }
}
```

- `rsc`: keep `"use client"` directives (Next.js App Router).
- `aliases`: import prefixes matching `tsconfig.json` / `tsconfig.app.json` / `jsconfig.json` `paths`. Empty means relative imports.
- `registry`: where items come from. A local path works for testing a fork.

## Fonts

The theme names the font; the app loads it. Next.js:

```tsx
// app/layout.tsx
import { Geist } from "next/font/google";
const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={geist.variable}>
      <body>{children}</body>
    </html>
  );
}
```

```bash
npx @grenishrai/expressive theme --font "var(--font-geist)"
```

Elsewhere, load it with `@fontsource-variable/roboto-flex`, `@font-face`, or a `<link>` (in `index.html`, `app/root.tsx`,
`src/routes/__root.tsx`, or `resources/views/app.blade.php` in Laravel). Variable fonts work best (weights interpolate).

## Dark mode

The dark scheme applies under a `.dark` class on any ancestor, usually `<html>`. With `next-themes`:
`<ThemeProvider attribute="class">` (plus `suppressHydrationWarning` on `<html>`). A plain toggle:
`document.documentElement.classList.toggle("dark")`.

## Updating components later

Components and blocks are owned copies, so updates are deliberate:

1. `npx @grenishrai/expressive diff <name>` to see local edits against the latest version.
2. Preview with `update <name> --dry-run`, then run `update <name>` to merge.
3. Re-run the app's tests and check the component in light and dark mode.
