# Changesets

This folder holds [Changesets](https://changesets.dev): one small markdown file per user-facing change, saying how
it bumps the CLI and what changed. The release workflow turns them into a version bump and a `CHANGELOG.md` entry,
then publishes to npm.

Published package: `@grenishrai/expressive`, the CLI in `packages/cli`. The registry, the docs site and the video
are private and never versioned.

## Adding one

```bash
pnpm changeset          # pick the bump type, write a one-line summary
```

Commit the generated `.changeset/*.md` with your PR. Skip it for changes that don't reach the published CLI: tests,
CI, docs, and component changes that ship only through the hosted registry. Changes to the theme tokens the CLI
bundles from `packages/registry/src/tokens` do count.

Bump types while we're on `0.x`: `patch` for fixes, `minor` for features **and** breaking changes (note them as
**Breaking:** in the summary). `major` is reserved for `1.0.0`.

`0.1.0` is already taken on npm by an old build. If a "Version packages" PR bumps to `0.1.0`, change it to `0.1.1`
in that PR (`packages/cli/package.json` and the `CHANGELOG.md` heading) before merging.

## Releasing

Merging to `main` runs `.github/workflows/release.yml`:

1. With pending changesets, it opens (or updates) a **"Version packages"** PR that runs `changeset version`.
2. Merging that PR builds and tests the CLI, publishes it to npm (`pnpm run release`) with provenance, and pushes a
   git tag and a GitHub release.

Check what's pending locally with `pnpm changeset status`.
