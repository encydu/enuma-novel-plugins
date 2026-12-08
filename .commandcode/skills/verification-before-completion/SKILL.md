---
name: verification-before-completion
description: Final gate before claiming a plugin change is done. Use at the end of any edit, fix, or review in this repo.
---

# Verification Before Completion

Do not say “done” without running the relevant checks and reporting evidence.

## Gate
- [ ] `npm run typecheck` passes.
- [ ] `npm run format:check` passes.
- [ ] `npm run test:plugin -- plugins/indonesian/<id>.ts --offline` passes.
- [ ] Live test run when selectors, URLs, search, or chapter parsing changed.
- [ ] `npm run build:full` succeeds and reports the expected plugin count.
- [ ] Version bumped for every changed plugin.
- [ ] README row matches the new version and behavior.
- [ ] `git diff` contains only intended files; no build artifacts.
- [ ] CI is green after push, when pushed.

## Evidence to report
- Commands run and their result.
- Live counts: novels, chapters, chapter HTML length.
- URLs or paths tested.
- Anything blocked (e.g. Cloudflare) and how it was handled.
- Commit hash and publish run status when released.

## Failure honesty
- If a test could not run, say why.
- If a source is blocked locally, do not claim it works; state the WebView limitation.
- If a count is lower than the site total, report both numbers.
- If only one path was tested, say so.

## Anti-patterns
- “Should work” without a run.
- Editing code until the test command is skipped.
- Reporting a partial chapter list as complete.
- Committing generated files or local agent config by accident.
