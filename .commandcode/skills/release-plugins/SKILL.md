---
name: release-plugins
description: Release checklist for shipping a plugin change in this repo — version bump, README table update, build, commit, and the GitHub Actions auto-publish to the plugins branch. Use when a plugin change is ready to publish.
---

# Release / Publish Checklist

Publishing is automated by GitHub Actions. Your job is to land a clean change on `main`; the workflow publishes it.

## Before pushing
1. **Bump version** in the plugin's `.ts` file (e.g. `plugins/indonesian/novelgo.ts` → `version = '1.0.3'`).
2. **Update the README table** row for that plugin (Version + Catatan) so it matches the new version/behavior.
3. **Validate** — follow the `testing-patterns` skill:
   - `npm run typecheck`
   - `npm run test:plugin -- plugins/indonesian/<id>.ts --offline` (plus `--search` / live when selectors/URLs changed)
   - `npm run format:check`
4. **Build locally** to confirm the manifest regenerates cleanly:
   - `npm run build:full` (regenerates `.dist/plugins.min.json` and `total.svg`)
5. **Commit** with a Conventional Commit message (see `commit-messages` skill).

## Publish
Push to `main`. GitHub Actions (`.github/workflows/publish-plugins.yml`) then:
- builds and force-pushes the compiled plugins to the `plugins/v3.0.0` branch via `scripts/publish-plugins.sh`.

The public repo URL is `https://raw.githubusercontent.com/rickyond/plugnovindo/plugins/v3.0.0/.dist/plugins.min.json`.

## Gotchas
- Plugin `id` must be **unique** across every plugin — `build:manifest` throws `Duplicate plugin id detected` otherwise.
- The publish branch is derived from `package.json` `version` (`plugins/v<version>`). Bump `package.json` only for a repo-wide release, not a single-plugin change.
- Workflow triggers on paths: `plugins/**`, `public/**`, `scripts/**`, `package.json`, `tsconfig.production.json`, and the workflow file itself. Changes only to `docs/` or `README.md` do **not** trigger a publish.
- Forks need **Settings → Actions → General → Workflow permissions = Read and write** for the publish to work.
- `.dist/`, `.js/`, and `total.svg` are build artifacts — don't hand-edit them; regenerate with `npm run build:full`.
