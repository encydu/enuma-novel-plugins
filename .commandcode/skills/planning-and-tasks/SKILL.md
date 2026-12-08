---
name: planning-and-tasks
description: Planning multi-step plugin work in this repo. Use when a request spans several plugins, a shared library change, or an uncertain source.
---

# Planning and Tasks

## Break work into phases
1. **Recon** — understand the site or bug; no code yet.
2. **Scaffold** — metadata, icon, empty methods.
3. **Core** — listing, detail, chapters, content.
4. **Search/filters** — only what the site supports.
5. **Hardening** — errors, sanitization, pagination limits.
6. **Docs/release** — README, version, commit, push.

Each phase needs a concrete exit check.

## Task list format
```text
[ ] Analyze site and record selectors
[ ] Scaffold plugin and icon
[ ] Implement popularNovels + parseNovel
[ ] Implement parseChapter with sanitizer
[ ] Implement searchNovels
[ ] Add filters (only supported ones)
[ ] Run offline + live tests
[ ] Update README and version
[ ] build:full + commit + push
```

## Rules
- Do the risky/unknown part first; do not spend time on polish before the source is understood.
- Prefer one plugin at a time unless the change is shared.
- Keep unrelated refactors out of the change.
- Update the plan when a finding invalidates it; say why.
- Define “done” as verified behavior, not code written.

## Estimate effort
- New Madara/LightNovelWP source: small.
- New custom/API source: medium to large.
- Shared sanitizer/fetch change: large blast radius; plan regression tests.
- Cloudflare source: add a WebView verification step.

## Stop conditions
- Ask before changing the publish workflow or branch strategy.
- Ask before a repo-wide version bump.
- Do not push if tests fail, unless the user explicitly wants a WIP.
