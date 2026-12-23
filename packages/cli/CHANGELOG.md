# @grenishrai/expressive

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
