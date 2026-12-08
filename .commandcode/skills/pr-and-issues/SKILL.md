---
name: pr-and-issues
description: Writing useful issues and pull requests for this repo. Use when reporting a source bug, requesting a new source, or preparing a contribution.
---

# Issues and Pull Requests

## Bug report template
```text
Plugin: <name> (<id>)
Site URL: <novel or chapter URL>
LNReader version: <version>
Problem: <what happens>
Steps: 1. ... 2. ... 3. ...
Expected: <what should happen>
WebView: <works / blocked / not tried>
Error text: <exact message>
```

Rules:
- Include a real URL, not the homepage.
- Say whether the site works in a browser/WebView.
- Include the exact app error, not a paraphrase.
- Do not paste cookies, tokens, or account data.
- One issue per source unless the cause is shared.

## New source request
- Name and URL of the site.
- Language and content type.
- Whether it is free, ad-supported, or coin-based.
- Whether it is Cloudflare-protected.
- Two example novel URLs.

## Pull request description
```text
## What
<one paragraph>

## Why
<bug/feature context>

## Plugin
<id> — version <old> -> <new>

## Testing
- typecheck:
- offline:
- live popular/search/novel/chapter:
- build:full:
- Cloudflare/WebView notes:

## Docs
- README updated: yes/no
```

## Rules
- One logical change per PR.
- Include the version bump and README row.
- Link the issue it fixes.
- Do not include generated files (`.js`, `.dist`) in the diff.
- Keep commits conventional (see `commit-messages`).

## Review response
- Address review comments with code or a clear explanation.
- Re-run the relevant checks after every change.
- Do not force-push a shared branch unless asked.
