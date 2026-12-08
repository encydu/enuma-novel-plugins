---
name: release-notes
description: Writing release notes and changelogs for this repo. Use when summarizing a batch of plugin changes for users or maintainers.
---

# Release Notes

## Audience
- **Users** — what changed in LNReader, which sources are fixed, what to do about Cloudflare.
- **Maintainers** — plugin versions, shared-library changes, known gaps.

## Gather changes
```bash
git log --oneline <last-release>..HEAD
git diff --stat <last-release>..HEAD
```
Group conventional commits by type: `feat`, `fix`, `perf`, `refactor`, `docs`, `chore`.

## Template
```markdown
## Plugins vX.Y.Z

### Sumber baru
- **Name** (`id`) — one-line description.

### Perbaikan
- **Plugin** — what was broken and what now works.

### Filter & pencarian
- ...

### Catatan
- Cloudflare sources may require Open in WebView.
- Repository URL: ...

### Versi plugin
| Plugin | Versi |
| --- | --- |
```

## Rules
- Use Bahasa Indonesia for user-facing notes.
- Name the plugin, not only the site.
- Say “full chapter list” only when verified.
- Distinguish fixed, improved, and still blocked.
- Do not claim a fix for a site that was not tested.
- Mention breaking changes (id/path changes) explicitly.

## Verify
- Every listed version matches the plugin source and README.
- The manifest on `plugins/v3.0.0` shows the same versions.
- Links resolve.
