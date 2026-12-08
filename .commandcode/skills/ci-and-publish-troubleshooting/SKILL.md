---
name: ci-and-publish-troubleshooting
description: Diagnosing GitHub Actions and the plugins branch in this repo. Use when Check or Publish Plugins fails, the branch is stale, or the manifest still shows old versions.
---

# CI and Publish Troubleshooting

## Workflows
- `.github/workflows/check.yml` — runs on push/PR: `npm run typecheck` and `npm run format:check`.
- `.github/workflows/publish-plugins.yml` — runs on push to `main`/`master` when `plugins/**`, `public/**`, `scripts/**`, `package.json`, `tsconfig.production.json`, or the workflow changes.
- README-only or docs-only changes do **not** trigger a publish.

## Common failures
| Symptom | Cause | Fix |
| --- | --- | --- |
| Check fails on format | Prettier drift | `npm run format` and commit |
| Check fails on types | `tsc --noEmit` error | Fix the type, do not `@ts-ignore` |
| Publish fails: duplicate id | Two plugins share `id` | Rename one; ids must be unique |
| Publish fails: missing manifest | Build error | Run `npm run build:full` locally |
| Publish pushes nothing | Path filter not matched | Touch a plugin/public/script file |
| Plugin branch still old | Workflow failed or wrong branch | Check the run log |
| Fork cannot push | Workflow permissions | Settings → Actions → Read and write |

## Verify a run
```bash
gh run list --limit 5
gh run watch <run-id>
```
Or query the API:
```bash
curl -s https://api.github.com/repos/<owner>/<repo>/actions/runs?per_page=3
```

## Verify the published output
```bash
curl -s https://raw.githubusercontent.com/<owner>/<repo>/plugins/v3.0.0/.dist/plugins.min.json
```
- Check the plugin `version` and `url`.
- Open the plugin JS URL and confirm the fix is present.
- The published branch is generated; never hand-edit it.

## Branch details
- Branch name comes from `package.json` `version`: `plugins/v3.0.0`.
- `scripts/publish-plugins.sh` creates an orphan branch, rebuilds with `BRANCH=plugins/v3.0.0`, force-pushes, then returns to the original branch.
- Do not run the publish script locally unless you intend to force-push the plugins branch.

## Reporting
- Include the run URL, the failing step, and the exact error line.
- If the plugin branch is stale, say whether the workflow did not run or ran and failed.
