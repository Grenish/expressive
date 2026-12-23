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

Use `add --dry-run` to see files and packages without writing or installing anything. For changed files,
`add` asks before replacing them, `--yes` keeps them and `--overwrite` replaces them. Run `diff` first to see what
you would lose.
Every command accepts `--registry <url|path>` and `--cwd <path>`. Relative registry paths start in the project directory.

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
