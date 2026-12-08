---
name: regression-matrix
description: Smoke-test matrix for plugins in this repo. Use before releasing, after shared library changes, or when verifying that a fix did not break other sources.
---

# Regression Matrix

Run this for the changed plugin. Run it for **all plugins** after changing `src/libs/*`, `scripts/*`, or filters.

## Per-plugin checks
| Check | How |
| --- | --- |
| Metadata | `test:plugin --offline` |
| Popular page 1 | default run prints a count > 0 |
| Popular page 2 | pass a second page in a temporary harness or verify the URL directly |
| Search exact | `--search="<known title>"` |
| Search generic | `--search="cinta"` |
| Novel detail | `--novel=<path>` prints name, status, genres |
| Chapter count | compare with the site total |
| First/last chapter | open both paths |
| Chapter content | length > 1000, no ads/menu |
| Images | at least one chapter with an image |
| Filters | each non-empty option builds a working URL |
| Resolve URL | displayed link opens the real page |
| Cloudflare | message says to open in WebView |

## Batch run
```bash
Get-ChildItem plugins\indonesian\*.ts | ForEach-Object {
  npm run test:plugin -- $_.FullName --offline
}
```
Live runs must be sequential because `scripts/test-plugin.mjs` writes a shared temporary bundle.

## Record results
```text
plugin | popular | search | novel | chapter | notes
```
- Note Cloudflare blocks separately from real failures.
- Note partial data (e.g. “598 of 1267 chapters”) instead of calling it a pass.

## Priority
1. The plugin being changed.
2. Plugins that share the same platform/template.
3. All plugins if a shared lib or build script changed.

## Done
- [ ] No regression in the changed plugin.
- [ ] Shared-library changes tested on at least three different sources.
- [ ] Results recorded in the PR/commit description when non-trivial.
