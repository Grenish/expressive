---
name: expressive-contributor
description: "Work on the Expressive repository itself (github.com/Grenish/expressive): the Material 3 Expressive component, block and preview shader registry in packages/registry, the @grenishrai/expressive CLI in packages/cli, the Expressive and shadcn registry builders, the docs site in apps/www, and the agent skills in skills/. Use when adding or changing an Expressive component, block, shader, token, motion feature, CLI command, skill or docs page, when writing registry/CLI tests, rebuilding the registries, adding a changeset, or preparing a pull request to this repo. Not for apps that consume Expressive (use the expressive skill for those)."
---

# Contributing to Expressive

Expressive is source-first: the Expressive CLI and the shadcn registry copy these files into other people's projects,
where people read and edit them. Every line you write in `packages/registry/src` ends up in someone else's codebase.
Optimize for readable, conventional code over cleverness, and comment the *why*.

Read `CONTRIBUTING.md` at the repo root for the human version. Also read `apps/www/AGENTS.md` when touching Next.js
code (the docs app runs Next.js 16.5). For the public API of existing components, shaders and blocks, see the
generated references in `skills/expressive/references/components.md` (`components/*.md`) and `references/blocks.md`.

## Repository map

| Path | What |
| --- | --- |
| `packages/registry/src/components/*.tsx` | Components (one file each, including the 25 AI components) |
| `packages/registry/src/components/blocks/*.tsx` | Installable multi-component screens (`type: "block"`) |
| `packages/registry/src/components/shaders/*.tsx` | Pure-SVG preview shaders (`cliOnly: true`) |
| `packages/registry/src/tokens/*` | Color, typography, shape, motion, elevation, spacing, interaction, `material-shapes.ts`, `theme.ts` |
| `packages/registry/src/lib/*` | `utils.ts` (`cn`), `spring.ts`, `use-motion.ts`, `use-fluid.ts`, `use-copy.ts`, `use-autosize.ts`, `shader.ts`, `scenery.tsx`, `voice-reply.ts`, adapters, `theme-provider.tsx` |
| `packages/registry/src/styles/` | `expressive.css` (generated `@theme` bridge) and `utilities.css` (`state-layer`, `focus-ring`, `rounded-pill`, `spring-*`, keyframes) |
| `packages/registry/registry.ts` | The manifest: every installable item (`component`, `block`, `lib`, `token`, `style`), its files, npm deps, registry deps, `internal`, and `cliOnly` |
| `packages/registry/scripts/` | `build-shapes`, `build-styles`, `build-registry` (`apps/www/public/r`), `build-shadcn` (`apps/www/public/r/shadcn`), `build-skills` (`skills/expressive/references/components.md`, `components/*.md`, `blocks.md`) |
| `packages/registry/test/` | Vitest + Testing Library + axe (jsdom), plus `shape-lint.test.ts` and `skills.test.ts` |
| `packages/cli` | The `@grenishrai/expressive` CLI (`init`, `add`, `theme`, `list`, `info`, `search`, `diff`, `doctor`, `audit`, `update`, `remove`, `mcp`, `skills`, `registry build`); released via Changesets |
| `.changeset/` | Changesets for `@grenishrai/expressive` CLI releases |
| `apps/www` | Next.js 16.5 docs site; `lib/site.ts`, `lib/component-docs.ts`, `lib/blocks.ts`, `lib/block-files.ts`, `lib/changelog.ts`, `lib/install-guides.ts`, `lib/seo.ts`, `lib/og/art.tsx`, `AGENTS.md` |
| `skills/` | Published agent skills (`expressive` for consumers, `expressive-contributor` for this repo) |

## Commands

```bash
pnpm install
pnpm --filter @expressive/registry build   # shapes, styles, Expressive & shadcn registries, skill references
pnpm test                                  # registry + CLI tests (includes shape-lint and skills-sync tests)
pnpm typecheck                             # every package
pnpm build                                 # everything, incl. the site, search index, .md copies and llms.txt
pnpm --filter @expressive/www dev          # docs at http://localhost:3000 (check if one is already running first)
pnpm changeset                             # add a changeset when a PR changes the published CLI (packages/cli)
```

Run a single test file: `cd packages/registry && npx vitest run test/<file>.test.tsx`.

The registry build reads groups and release badges from `apps/www/lib/site.ts`. It also refreshes the command table
in `skills/expressive/references/setup-and-cli.md` from the Commands section of `packages/cli/README.md`.

## Adding a component: the full checklist

A new component touches about ten files. Missing one usually still type-checks, so work through the list.

1. **Check Base UI first.** `packages/registry/node_modules/@base-ui/react/docs/react/components/<name>.md` has the
   API (props, data attributes, CSS variables). Build on the primitive when one exists (Menu, Tabs, Toolbar,
   ToggleGroup, Drawer, Toast, Separator, Select, Popover, Collapsible, PreviewCard, ScrollArea…). Read the Material 3
   Expressive guidelines for the spec.
2. **Write `packages/registry/src/components/<name>.tsx`** following the conventions below.
3. **Add a manifest entry in `packages/registry/registry.ts`**: `name` (kebab-case), `type: "component"`, a one-line
   `description`, `files`, `dependencies` (`BASE_UI`, `CVA`, `DAY_PICKER`, `DIFF` constants, versioned ranges),
   `registryDependencies` (always `utils` and `styles`; `motion` if you import from `lib/use-motion` or `lib/use-fluid`;
   `ripple`; other components you import). Set `cliOnly: true` only for preview items excluded from `/r/shadcn/`.
4. **Write tests** in `packages/registry/test/` (see Testing).
5. **Register it on the docs site:**
   - `apps/www/lib/site.ts`: a title in `titles`, the slug in one of `groups` (`Actions`, `Selection & input`,
     `Navigation`, `Containment`, `Communication`, `AI`), and the slug in `newComponents`, with all older tags cleared
     (see Status tags).
   - `apps/www/lib/component-docs.ts`: `overview`, `usage`, `props` (tables per part), `accessibility`, optional
     `notes` and `guides` (long how-tos with code, rendered after Usage).
   - A demo function (in `apps/www/components/demos*.tsx`) and its entry in the `demos` map in `demos.tsx`. **The
     map ends with `} as const;`**: insert before that, or the page renders an undefined component and the build fails
     while `typecheck` still passes.
   - In `apps/www/lib/seo.ts`, add a search description and one-line social tagline next to a similar component.
     If the site tracks per-page dates, update the entry for this route in `apps/www/lib/page-dates.ts`.
   - `apps/www/lib/og/art.tsx`: a `case "<name>":` in the social-card art (Satori rules: explicit `display: flex`
     on any element with several children, flexbox only, inline SVG; use `Glyph` shapes and the `c` color roles).
   - `apps/www/lib/changelog.ts`: add or update the release entry when shipping a user-facing release.
6. **Rebuild the registry and skills**: `pnpm --filter @expressive/registry build`. This updates
   `apps/www/public/r/*.json`, `apps/www/public/r/shadcn/*.json`, `skills/expressive/references/components.md`,
   `skills/expressive/references/components/*.md`, and `skills/expressive/references/blocks.md`; commit all of them.
7. **Update hardcoded counts and skill pickers** (the docs site's `/`, `/docs`, and `/docs/why` read
   `components.length` dynamically, so don't hunt for hardcoded counts there; check these files instead):
   - `README.md`, `packages/cli/README.md` (count and list), `CONTRIBUTING.md` (two places)
   - `.github/PULL_REQUEST_TEMPLATE.md`, `.github/ISSUE_TEMPLATE/component_request.yml`
   - `skills/expressive/SKILL.md` (description, component count, picker row), `skills/expressive/references/alternatives.md` (two places), and `skills/expressive/references/setup-and-cli.md` (count).
8. **Verify** (see Verification), then commit.

## Status tags

- **New:** the component was added. It stands alone, never next to Updated or Fixed.
- **Updated:** it has new options, or looks or behaves differently on purpose.
- **Fixed:** a bug in it was fixed, whoever found it. A component can be both Updated and Fixed.
- **Deprecated:** something else replaces it. It still works, and its page says what to use instead.

Every PR that adds, updates or fixes a component or block clears all older New, Updated and Fixed tags, so only its own
remain: `newComponents`, `updatedComponents` and `fixedComponents` in `apps/www/lib/site.ts`, and `blockStatuses` in
`apps/www/lib/blocks.ts`. Several changes in one PR (or on one branch) keep their tags together, so compare
with `main` to see which tags are older. PRs that touch no component or block leave the tags alone. Deprecated and Preview
are never part of this clearing.

Don't tag refactors, tests or docs edits, or every component that a shared file (`ripple.tsx`, a token) changes. Rebuild the
registry afterwards: its index carries New and Deprecated.

## Adding a block: the checklist

Blocks are installable multi-component screens (`type: "block"`) published to both the Expressive CLI and the shadcn
registry (`registry:block`).

1. **Write `packages/registry/src/components/blocks/<slug>.tsx`** exporting `<Name>Block` and
   `export interface <Name>BlockProps` (with JSDoc comments on callbacks like `onSubmit`/`onSave`/`onUpload`, since
   `build-skills.ts` extracts `<Name>BlockProps` directly into `skills/expressive/references/blocks.md`). Compose only
   Expressive components and tokens; never animate `border-radius` from `rounded-shape-full` (`shape-lint.test.ts` scans
   `src/components/blocks/` too).
2. **Add a manifest entry in `packages/registry/registry.ts`** with `type: "block"`, `files`, and every Expressive
   component/lib it imports in `registryDependencies`.
3. **Register metadata in `apps/www/lib/blocks.ts`** (`BlockSlug` union + `BLOCKS` array with `slug`, `title`,
   `category`, `categoryLabel`, `description`, `components`, `layout: "page" | "panel"`, `sourcePath`, `displayPath`,
   `exportName`). `apps/www/lib/block-files.ts` and `/blocks/source` resolve its install tree automatically.
   Add the slug to `blockStatuses` in `apps/www/lib/blocks.ts` (see Status tags).
4. **Register the preview** in `apps/www/components/block-preview.tsx`. Add a dynamic import to `previews` and
   sizing classes to `fill`. Use `h-full` for an app shell or `min-h-full` for a screen that can scroll.
5. **Write the docs** in `apps/www/lib/block-docs/<slug>.ts` and register the export in `apps/www/lib/block-docs/index.ts`.
   Follow `messenger.ts` for the overview, features, connected example, guides, prop and data tables, accessibility
   and notes. Document every prop in `<Name>BlockProps`. Run `packages/registry/test/block-docs.test.ts` to check them.
6. **Add search and social copy** to `blockCopy` in `apps/www/lib/seo.ts`. Set the dates for `/blocks` and
   `/blocks/<slug>` in `apps/www/lib/page-dates.ts`.
7. **Write tests** in `packages/registry/test/<slug>.test.tsx` (and `test/blocks.test.tsx`).
8. **Rebuild & sync skills:** run `pnpm --filter @expressive/registry build` (updates `/r/`, `/r/shadcn/`, and
   `skills/expressive/references/blocks.md`), then update block counts and tables in `skills/expressive/SKILL.md`,
   `skills/expressive/references/patterns.md`, `skills/expressive/references/alternatives.md`,
   `skills/expressive/references/setup-and-cli.md`, `apps/www/lib/seo.ts`, and `apps/www/lib/changelog.ts`.

## Adding a shader (preview): the checklist

Shaders are pure-SVG backgrounds, lettering or filter wrappers. The Expressive CLI installs them.
`build-shadcn.ts` excludes them from the shadcn registry.

1. **Write `packages/registry/src/components/shaders/<slug>.tsx`** using `@/registry/lib/shader` (and `scenery` where
   applicable) so it reads theme color roles, pauses off-screen, and respects `prefers-reduced-motion` and `motion="none"`.
2. **Add a manifest entry in `packages/registry/registry.ts`** with `type: "component"` and `cliOnly: true`.
   Shared helpers can stay public. A published shadcn item cannot depend on a CLI-only helper.
3. **Register on the site:** `apps/www/lib/site.ts` (`titles`; `shaders` auto-populates from `components/shaders/`),
   `apps/www/lib/component-docs.ts`, `apps/www/lib/seo.ts` (search copy and social tagline),
   `apps/www/lib/og/art.tsx`, and the live controls in `apps/www/components/shader-lab.tsx`.
4. **Write tests** in `packages/registry/test/shaders.test.tsx`.
5. **Rebuild & sync skills:** run `pnpm --filter @expressive/registry build` (updates `/r/` and
   `skills/expressive/references/components/shaders.md`), then update shader lists/counts in `skills/expressive/SKILL.md`,
   `skills/expressive/references/alternatives.md`, `skills/expressive/references/setup-and-cli.md`, and `apps/www/lib/changelog.ts`.

## Component conventions

Match the existing files; `button.tsx`, `chip.tsx`, `menu.tsx`, `tabs.tsx` and `navigation-bar.tsx` are good models.
For AI components, check `reasoning.tsx`, `tool-call.tsx`, `plan.tsx`, and `conversation.tsx` (active states read
`tertiary`; streaming uses `aria-busy` rather than live-region token spam; no bundled Markdown parser or AI SDK).

- **File header:** `"use client";` when it uses hooks, context or Base UI interactivity, then imports, then a block
  comment saying what the component is for and any non-obvious usage.
- **Imports** use `@/registry/...` (`@/registry/lib/utils`, `@/registry/components/ripple`). Both CLIs rewrite them.
- **Styling** with Tailwind token utilities only: role colors, `text-<role>`, `rounded-shape-*` / `rounded-pill`,
  `shadow-elevation-*`, `spring-*`. No hex, palette colors, pixel radii or hand-written durations. Arbitrary values
  are fine for layout math (`w-[calc(100vw-3.5rem)]`) and for referencing variables (`[--ex-control-height:2.5rem]`).
- **Variants** with `cva` when there are several axes (see `buttonVariants`); export the variants function so other
  components can reuse it (`fab-menu.tsx` reuses `fabVariants`).
- **`data-slot="<name>"`** on every rendered part; `data-motion={motion}` where a `motion` prop exists. State goes in
  `data-*` attributes (`data-selected=""`, `data-active=""`) so CSS variants can read it.
- **Props**: extend the Base UI part's props, `Omit` `className` and redeclare it as `string` (Base UI allows a
  function). Accept `motion?: MotionProp` on anything animated. Require accessible names in the types for icon-only
  controls (`{ "aria-label": string } | { "aria-labelledby": string }`).
- **Press feedback** for pressables: `state-layer focus-ring`, `useFluidPress(ref, motion, !disabled)`,
  `<Ripple motion={motion} disabled={disabled} />` as the last child, and `useComposedRef(local, ref)` to merge refs.
- **Links**: navigation items use `useRender` + `mergeProps` with `defaultTagName: "a"` so callers can pass
  `render={<Link />}` (see `navigation-bar.tsx`).
- **Shared state between parts**: a small React context (React 19 `<Context value>` provider syntax), e.g. variant in
  `tabs.tsx`, color in `menu.tsx`.
- **Popups**: `Portal` → `Positioner` (`z-50`, `collisionPadding`) → `Popup` with enter/exit on
  `data-starting-style` / `data-ending-style` and `origin-(--transform-origin)`.

### Corners that animate

- Never animate from `rounded-shape-full` (9999px springs badly). `test/shape-lint.test.ts` fails any `className=`,
  `cn(` or `cva(` region in `components/`, `components/blocks/`, or `apps/www/components/` that mentions
  `border-radius` and `rounded-shape-full` together. Use `rounded-pill` with `--ex-control-height`.
- When some corners must stay pills while others change with state (connected buttons, split buttons), drive the
  four logical corner radii from variables (`--ex-corner-start`, `--ex-corner-end`) and change only
  `--ex-corner-inner` per state; see `button-group.tsx`. This avoids fights between `first:`, `active:` and
  `data-pressed:` variants, whose order in the generated CSS you don't control.
- tailwind-merge doesn't know `rounded-pill` or `rounded-shape-*`, so `cn()` won't dedupe them: conflicting radius
  classes resolve by stylesheet order. Don't rely on `className` overriding a radius from `cva`.

### Tailwind v4 & shadcn CSS constraints

- **Keep `utilities.css` shadcn-compatible:** `scripts/build-shadcn.ts` converts `expressive.css` into shadcn's JSON
  `css` object, which only supports at-rules nesting at-rules/rules, `@utility`/`@keyframes` holding declarations/rules,
  and flat rules. Nesting `@media` inside `@utility`, nesting a rule inside a rule, or block `@custom-variant` fails the
  registry build (see how `state-layer` hover states are kept outside `@utility` inside `@layer utilities` in
  `packages/registry/src/styles/utilities.css`).
- Variant classes generate after plain ones, so `[&>*]:…` on a parent beats a child's own plain class of the same
  specificity. Selectors with attribute parts add specificity (`[&_[data-x][data-y]]:…`).
- `in-*`, `has-*`, `group-data-*/name` and arbitrary variants (`[tbody>&]:…`) all work; prefer a parent-level
  `[&>[data-slot=x]]:…` over `not-in-*` combinations.

## Testing

- One `describe` per component in `test/*.test.tsx`. Test **behavior**: keyboard (Tab, arrows, Enter, Space,
  Escape), ARIA state (`aria-pressed`, `aria-selected`, `aria-expanded`, `aria-current`, `aria-sort`), controlled
  and uncontrolled use, callbacks. Don't assert class names.
- Run axe on the rendered container (see `expectNoAxeViolations` in existing tests; color-contrast is disabled
  because jsdom has no layout).
- Portaled popups: `await screen.findByRole("menu" | "dialog")`; closing is async, so
  `await waitFor(() => expect(…).not.toBeInTheDocument())`.
- Base UI quirks seen in tests: `Toast.Close` is `aria-hidden` (query it with `getByLabelText`); menu `aria-expanded`
  updates after the click resolves (assert after `findBy…`); ToggleGroup single-select can be prevented from
  clearing by calling `details.cancel()` in `onValueChange`; Drawer reports `--drawer-swipe-progress: 1` at a partial
  snap point, so don't tie scrim opacity to it.
- `test/setup.ts` polyfills `PointerEvent` for jsdom.
- `test/skills.test.ts` checks that `skills/expressive/` references, links, and counts stay in sync with `registry.ts`
  and `apps/www/lib/blocks.ts`.

## Verification

1. `pnpm --filter @expressive/registry build`, `pnpm typecheck`, `pnpm test`, `pnpm build` all pass. `build` is the
   only check that renders every docs page and runs `apps/www/scripts/postbuild.mjs`.
2. Look at the page in a real browser: light and dark (`.dark` on `<html>`), 390px wide with no horizontal page
   scroll, keyboard focus visible, popups opened and closed, and reduced motion. A dev server may already be running on
   port 3000; reuse it rather than starting another.
3. Check that `skills/expressive/references/components.md`, `components/*.md`, and `blocks.md` changed the way you expect
   (they are regenerated by the registry build).

## Docs-site details

- `rich()` in `apps/www/components/docs/prose.tsx` renders inline `` `code` `` and `[text](url)` in docs strings.
- `PropRow` tables: `{ name, type, default?, description }`. Reuse the `motionProp` and `className` rows.
- `pnpm build` in `apps/www` runs `scripts/postbuild.mjs`: Pagefind search index, Markdown copies under `public/docs/` and
  `public/blocks/`, `public/blocks.md`, `public/index.md` (gitignored), `public/llms.txt` and `public/llms-full.txt`.
- Keep `apps/www/AGENTS.md` committed when Next.js updates it (see the comment inside that file).

## Pull requests & releases

- Branch from `main`; one topic per PR; fill in `.github/PULL_REQUEST_TEMPLATE.md`; light and dark screenshots for
  visual changes.
- Commit messages: short imperative summary ("Add a split button"), no `feat:`/`fix:` prefixes, a body explaining
  what and why when useful.
- **CLI releases use Changesets:** if a PR changes `packages/cli` (or anything shipped in `@grenishrai/expressive`),
  add a changeset with `pnpm changeset`. Don't bump `package.json` versions or publish manually; `.github/workflows/release.yml`
  opens the Version PR and publishes with npm trusted publishing (OIDC).
- New components, blocks or API changes: open an issue first to agree on the shape.
