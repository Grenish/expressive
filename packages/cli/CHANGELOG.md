# @grenishrai/expressive

## 0.3.0

### Minor Changes

- 4c919b2: Add the `gooey` motion scheme: tabs, navigation and the FAB menu move like thick liquid that stretches, snaps and melts back together. Set it with `--scheme gooey`. Like `fluid`, it needs the Motion or GSAP engine, so `init` picks Motion for it.
- 54fc744: Add the `tactile` motion scheme: quick and crisp like a good mechanical key, for tools people click all day. It settles almost twice as fast as `expressive` and runs on every engine. Set it with `--scheme tactile`.

### Patch Changes

- beb04e2: Make the `emphasized` easing Material's real curve instead of a copy of `standard`. `theme export` writes it as an alias of `standard`, because W3C design tokens only allow cubic Béziers.

## 0.2.0

### Minor Changes

- f9fef77: Track installed source, merge updates and remove unused items. Add JSON output, a read-only MCP server, project skills, private registries, registry builds and shadcn setup.
- fa245f5: Pick components from a searchable list with `add`, and edit your theme step by step with `theme`. Start a theme from a preset, a theme link or a logo with `--preset`, `--from` and `--from-image`, and see its colors and text contrast in the terminal. Export it as W3C design tokens, JSON or CSS with `theme export`. New `doctor` and `audit` commands check a project's setup and find styling that goes around the theme. Set the dark mode selector with `--dark-selector` and tune fluid motion with `--fluid`. Requires Node.js 20.12 or newer.

## 0.1.0

### Minor Changes

- a59be21: Search and inspect the registry, preview installs with `add --dry-run`, install groups, and check local edits with `diff --stat --exit-code`. Improve theme validation, font selection, workspace detection and registry errors.

## 0.0.2

### Patch Changes

- 97090eb: Detect Laravel projects: `init` puts components under `resources/js/` when the app has no path alias, and skips `vendor/` and `storage/` when looking for the CSS entry. The README now lists all 72 components and the AI kit.
