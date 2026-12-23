# @grenishrai/expressive

Add [Material 3 Expressive](https://m3.material.io)–inspired React components to your project. Like
shadcn/ui, the CLI copies the source into your codebase, so you own every line and can change anything.

**Docs and live demos:** [expressive.grenishrai.pro](https://expressive.grenishrai.pro)

## Requirements

- React 19 and TypeScript
- Tailwind CSS v4 (a CSS file containing `@import "tailwindcss"`)
- Next.js, Vite, React Router / Remix, TanStack Start or Astro (React islands)

## Quick start

```bash
npx @grenishrai/expressive init
npx @grenishrai/expressive add button dialog switch
```

`init` asks for a seed color, color scheme, font, motion scheme, motion engine and corner scale, then:

- writes `expressive.json` (your choices and where files go);
- copies the design tokens and helpers into `lib/expressive/`;
- adds `expressive.css` next to your global CSS and imports it after Tailwind;
- generates your theme (light and dark) as CSS variables from the seed color;
- installs the npm packages those files use.

Then use the components:

```tsx
import { Button } from "@/components/expressive/button";

export default function Page() {
  return <Button>Get started</Button>;
}
```

## Commands

| Command | What it does |
| --- | --- |
| `init` | Set up config, tokens, the motion layer, the stylesheet and your theme. |
| `add [items...]` | Show a plan and copy items and dependencies. Use `--group ai`, `--group shaders`, `--group blocks` or `--all` for every public item. |
| `theme` | Set `--seed`, `--variant`, `--contrast` (−1 to 1), `--font`, `--shape`, `--scheme` or `--motion`. Override either font with `--brand-font` or `--plain-font`. |
| `list` | Browse groups and status badges. Filter by `--group`, `--type` (component, block, shader or lib), `--installed` or `--modified`. |
| `search <query>` | Search names, descriptions and groups. |
| `info <item>` | Show files, dependencies, install status and an import example. |
| `diff [item]` | Compare one item or all installed items, including shared helpers. Use `--stat` for line counts and `--exit-code` to exit 1 on differences. |
| `update [items...]` | Preview and merge upstream changes. |
| `remove <items...>` | Remove tracked files after checking imports. |
| `skills` | Install or refresh the project skill. |
| `mcp` | Serve read-only tools on stdio. |
| `registry build [manifest]` | Compile a custom registry. |

Use `add --dry-run` to see files and packages without writing or installing anything. For changed files,
`add` asks before replacing them, `--yes` keeps them and `--overwrite` replaces them. Run `diff` first to see what
you would lose.
Use `--cwd <path>` to select a project. Registry readers accept `--registry <url|path>`. Relative registry paths start in the project directory.

Run any command with `--help` for its options. Install globally (`npm i -g @grenishrai/expressive`) to use the
shorter `expressive` command.

```bash
npx @grenishrai/expressive init --yes --seed "#0B57D0" --scheme fluid --motion motion
npx @grenishrai/expressive theme --seed "#B3261E" --variant vibrant
npx @grenishrai/expressive list --type shader
npx @grenishrai/expressive search dialog
npx @grenishrai/expressive info button
npx @grenishrai/expressive add --group ai --dry-run
npx @grenishrai/expressive diff --stat --exit-code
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

When `components.json` exists, choose `init --shadcn register` to configure only the shadcn
namespace or `init --shadcn bridge` to install Expressive and share primary, secondary, background
and foreground colors in light and dark modes. `--yes`, CI and piped runs use
`bridge` unless you choose.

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
| init | `css, motion, theme, items` with optional `shadcn` and `skills`. Registration alone returns `shadcn` and optional `skills`. |
| update | `dryRun, files, conflicts, dependencies, written`. Each file has item, path, action and optional patch. |
| remove | `items, files, modified, helpers, dryRun` |
| skills | `directories` and `written` count |
| registry build | `output` path and `items` names |

### MCP

`expressive mcp` serves read-only tools over stdio. Use `search(query, namespace?)`, `info(name)`,
`source(name)`, `docs(name)` for bundled props and examples, `install_plan(names)` and
`theme(seed?, variant?, contrast?, shape?)` for CSS. Tool results are JSON text. Registry content is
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

## What you get

- **Color from one seed**, generated with Google's Material color algorithm, as semantic roles in light and dark.
- **Motion on springs**: `expressive`, `standard` and `fluid` schemes. It runs on plain CSS by default, or on
  Motion or GSAP (`fluid` needs one of those two).
- **Typography, shape, elevation and interaction tokens**, exposed as Tailwind utilities such as `bg-primary`,
  `text-title-large`, `rounded-shape-large` and `shape-flower`.
- **78 components and counting**, on [Base UI](https://base-ui.com): button, icon button, button group, split button,
  FAB, FAB menu, chips, calendar, checkbox, combobox, date picker, menu, number field, radio group, select, slider, switch, text field,
  breadcrumb, file tree, navigation bar, drawer and rail, pagination, sidebar, tabs, toolbar, top app bar, accordion, avatar, bottom sheet,
  card, carousel, chart, code block, collapsible, dialog, divider, list, popover, preview card, scroll area, side sheet, table,
  shape, morphing, alert, alert dialog, badge, gauge, loading, progress, skeleton, snackbar, toast and tooltip, plus AI components:
  conversation, message, prompt input, model selector, voice input, reasoning, tool call, sources, plan, artifact,
  agent swarm, AI memory, chain of thought, checkpoint, context meter, conversation branch, generative diff, inline assistant,
  live transcript, model arena and voice orb.
- **All 35 Material 3 Expressive shapes**, morphing into each other.

## Configuration

`expressive.json` controls where files go (`dirs`), which import aliases are used (`aliases`, read from your
`tsconfig.json` paths), the registry URL, the motion engine and your theme. Edit it freely; every command reads
it.

## Links

- Documentation: https://expressive.grenishrai.pro/docs
- Source: https://github.com/Grenish/expressive
- Issues: https://github.com/Grenish/expressive/issues

## License

MIT. Expressive is inspired by Material 3 Expressive and is not affiliated with Google.
