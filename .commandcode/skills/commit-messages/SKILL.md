---
name: commit-messages
description: Conventional Commit message format used in this repo. Use when writing a git commit message.
---

# Commit Message Format

Use Conventional Commits, matching the repo's existing history.

```
<type>(<scope>): <lowercase, imperative subject>
```

## Types
- `fix` — bug fix (most common here)
- `feat` — new plugin or new feature
- `chore` — build/tooling/maintenance
- `docs` — README or docs only
- `refactor` — no behavior change
- `perf` — performance improvement

## Scope
Use the plugin id or affected area, lowercase:
- `novelringan`, `bacalightnovel`, `sakuranovel`, `novelgo`, `meionovel`, etc.
- Cross-plugin areas: `cloudflare-covers`, `filters`, `manifest`.

## Subject rules
- Lowercase first word, no trailing period.
- Imperative mood ("fix", "add", "restore", not "fixed"/"added").
- Explain *what* and *why* in one concise line.

## Examples (from this repo)
- `fix(cloudflare-covers): resolve covers as Data URIs via fetchApi for BacaLightNovel and SakuraNovel`
- `fix(novelringan): restore cover color hue (+120deg) alongside vertical un-flip`
- `fix(novelringan): use vertical &flip instead of &ro=180 so cover text is not mirrored`

## Notes
- Do not amend published commits or force-push without explicit request.
- Keep the subject to one line; put extra detail in the body.
