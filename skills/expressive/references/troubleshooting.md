# Troubleshooting

Symptoms, causes and fixes. When something looks wrong, check the theme wiring first: most "unstyled" problems are a
missing import or an override. In Expressive CLI projects, `npx @grenishrai/expressive doctor` checks all of it, and
`doctor --fix` repairs most of it.

## Setup & CLI

| Symptom | Cause | Fix |
| --- | --- | --- |
| `init`: "Could not find a CSS file with @import "tailwindcss"" | Tailwind v4 isn't set up, or the CSS file is somewhere unusual | Set up Tailwind v4, or `init --css src/styles/global.css` |
| Components render but look unthemed (no colors, wrong fonts) | `expressive.css` not imported, imported before Tailwind, or theme markers missing | Global CSS must be `@import "tailwindcss";` then `@import "./expressive.css";`, then the `expressive:theme` block. Re-run `theme` to rewrite the block |
| Body background or text color wrong | A starter template sets `body { background: …; color: … }` | Remove the template's body/root styles; Expressive's base layer sets `body` to `surface` / `on-surface` |
| Utilities like `bg-primary` do nothing | The class isn't generated: the file isn't scanned by Tailwind, or `expressive.css` isn't loaded | Make sure the file is inside Tailwind's sources; check the import order |
| Import errors (`@/components/expressive/...` not found) | Aliases in `expressive.json` don't match `tsconfig.json` / `tsconfig.app.json` `paths` | Fix `aliases` (or empty them for relative imports), then `add --overwrite` to rewrite imports |
| Laravel: files land in root instead of `resources/js/` | Old CLI version (< 0.0.2) or missing `tsconfig.json` alias | Use `@grenishrai/expressive@latest` (auto-detects `laravel-vite-plugin` / `artisan` → `resources/js/` and skips `vendor/` & `storage/`) |
| Next.js: "useState only works in Client Components" from an Expressive file | `rsc` was `false` when the files were added, so `"use client"` is missing | Set `"rsc": true` in `expressive.json` and re-add, or add `"use client"` to the file |
| Astro: dialogs, tabs, switches or ripples don't respond | Interactive component wasn't hydrated in an `.astro` page | Add `client:load` or `client:visible` to the component (or wrap a composed `.tsx` island) |
| Hook error from `useSnackbar` / `useToast` | Called outside its provider, or in a Server Component | Wrap the app in `SnackbarProvider` / `ToastProvider` (in a client providers file); call hooks in Client Components |
| Font doesn't change | The theme names a font the app never loads | Load it (`next/font`, `@fontsource-variable/*`, `@font-face`, `<link>`) and pass its family or CSS variable to `theme --font` |

## shadcn CLI (`@expressive/*`)

| Symptom | Cause | Fix |
| --- | --- | --- |
| `shadcn add` says `Unknown registry "@expressive"` or that the registries index may be corrupted | An older shadcn CLI (3.x) that can't read the current registry directory | Run `npx shadcn@latest`, or write the registry to `components.json` with `npx @grenishrai/expressive init --shadcn register` |
| `shadcn add` keeps prompting to overwrite `tokens/motion.ts` | `tokens/motion.ts` was edited directly to switch engines | Revert `tokens/motion.ts` to the default CSS export and switch engines via `<MotionAdapterContext value={adapter}>` in your client `providers.tsx` |
| `npx shadcn add @expressive/mesh-gradient` (or any shader) fails / 404 | The 26 preview shaders are `cliOnly` and excluded from `/r/shadcn/` | Install shaders with `npx @grenishrai/expressive add <shader>` or copy the source from https://expressive.grenishrai.pro/shaders |
| Want a custom seed color in a shadcn CLI project | The shadcn `styles` item installs the default `#6750A4` theme | Add `@expressive/theme-provider` and wrap the app with `<ThemeProvider theme={createTheme({ colors: { seed: "#…" } })}>` |
| Running `expressive init` broke shadcn colors | Both CLI setups wrote competing `--color-primary` definitions | Review the duplicate mappings. For new projects use `init --shadcn register` or `init --shadcn bridge` |

## Theme

| Symptom | Cause | Fix |
| --- | --- | --- |
| Manual CSS edits disappear | They were inside the `expressive:theme` markers | Move overrides below `/* expressive:theme:end */` |
| Dark mode doesn't switch | `.dark` isn't on an ancestor | Put `.dark` on `<html>` (`next-themes`: `attribute="class"`), or run `theme --dark-selector '[data-theme="dark"]'` to match the app's own selector |
| Flash of light theme on load | `.dark` added after hydration | Set the class before paint (`next-themes` with `suppressHydrationWarning`, or an inline script in `<head>`) |
| Brand color looks different from the seed | The `expressive` variant reinterprets hues | Use `--variant fidelity` or `content` to stay close to the seed |
| Text contrast too low in custom UI | Container color without its `on-` pair, or a palette color | Use the matching `on-*` role; never mix roles across pairs |
| Runtime theme flickers or is slow | `createTheme` runs on every render | Memoize: `useMemo(() => createTheme(...), [seed])` |

## Motion

| Symptom | Cause | Fix |
| --- | --- | --- |
| Console warning, fluid doesn't wobble | Fluid scheme with the CSS engine | `theme --motion motion` (or `gsap`), or `<MotionAdapterContext value={adapter}>` in shadcn projects |
| Pill corners snap or flash square while animating | `rounded-shape-full` (9999px) on an element whose radius animates | Use `rounded-pill` with `--ex-control-height` set to the element's height |
| An element jitters or animates twice in fluid mode | CSS transition and the fluid hook both animate `transform` | Add `fluid:transition-none` (or `fluid:transition-colors`) for the properties the hook drives |
| Nothing animates | OS reduced motion is on, or `motion="none"` | Expected; check the OS setting before debugging |
| Exit animation is cut off | The popup's transition isn't on the element Base UI watches | Put the `data-ending-style` transition on the popup/root element itself |

## Components

| Symptom | Cause | Fix |
| --- | --- | --- |
| TypeScript error on `Button size="icon…"` / `Fab` | Missing `aria-label` / `aria-labelledby` | Add one: icon-only controls need a name |
| TypeScript error on `Avatar` | Missing required `alt` prop | Pass `alt` (used for both `<img alt>` and initials fallback) |
| Link styled as a button breaks navigation or nests `<a>` in `<button>` | Wrapping a component in `<a>` | Use `render={<a href />}` (or `render={<Link href />}`) and `nativeButton={false}` on buttons |
| Tooltip never shows | Its child doesn't accept a ref or isn't a single element | Pass one element that forwards refs (Expressive components do) |
| Menu, select or popover opens behind a header | A parent creates a stacking context with a higher `z-index` | Popups portal to `body` with `z-50`; lower the header's z-index or raise the popup with `className` |
| Table header doesn't stick | No height limit on the container | `stickyHeader` plus `containerProps={{ className: "max-h-96" }}` |
| Toast close button "missing" for screen readers | By design in Base UI | Keyboard users press F6 to reach toasts and Escape to dismiss |
| Two components look different from the docs | Local edits | `npx @grenishrai/expressive diff <name>` |

## AI, Voice & Shaders

| Symptom | Cause | Fix |
| --- | --- | --- |
| Markdown renders as plain text inside `MessageContent` | `Message` has no bundled Markdown parser by design | Render Markdown inside `MessageContent` with `streamdown` or `react-markdown` |
| `VoiceAssistantBlock` demo replies don't play audio | Prerecorded demo audio is hosted for preview or blocked by autoplay | Wire `onRequest` to return text or your own `{ text, audioUrl }`, or pass `demoVoiceUrl={null}` to use device speech synthesis |
| `useMicrophoneLevel` / `VoiceInput` stays silent | Browser requires HTTPS (or `localhost`) and a user gesture for `getUserMedia` | Request mic access on click over HTTPS/`localhost` and handle permission denial gracefully |
| `Halftone` corners stay square | SVG filter paints after the element's own clipping | Round corners on a parent wrapper with `overflow-hidden` |
| `Chromatic variant="rgb"` shows no fringes on dark text | Transparent background + black text has no RGB channels to split | Use `variant="tint"` (the default) for text and icons on transparent backgrounds |

## Before asking the user

Gather: `expressive.json` or `components.json`, the global CSS (top imports and whether the theme markers exist), the
component or block file in question (it may have local edits), and the framework and Tailwind version from `package.json`.
