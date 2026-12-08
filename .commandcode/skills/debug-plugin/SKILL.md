---
name: debug-plugin
description: Diagnosis runbook for broken LNReader plugins in this repo. Use when a plugin returns empty chapters, no search results, wrong metadata, 403 errors, or truncated lists.
---

# Debug a Plugin

Work from the outside in: raw site response, then parsed output, then app behavior. Change one variable at a time.

## First commands
```bash
npm run typecheck
npm run test:plugin -- plugins/indonesian/<id>.ts --offline
npm run test:plugin -- plugins/indonesian/<id>.ts --search="cinta"
npm run test:plugin -- plugins/indonesian/<id>.ts --novel=<path> --chapter=<path>
```

## Symptom table
| Symptom | Check first | Likely fix |
| --- | --- | --- |
| Popular list empty | Status code, redirect URL, selector | Wrong route or selector; Cloudflare |
| Search returns 0 | Site search URL in a browser | Wrong param, encoding, site ignores `q` |
| Search returns unrelated novels | Site full-text search | Filter by normalized title locally |
| Novel detail missing fields | `<meta>`/JSON source | Add fallback selector or API field |
| Chapters empty | Chapter list container | Selector changed, list loaded by JS/API |
| Chapters truncated | Loop limits and page size | Increase pages, use `start-index`, stop only on short page |
| Chapter HTML empty | Content selector, token/cookie | Wrong container, locked chapter, missing token |
| Chapter has ads/menus | Sanitizer `remove` list | Add selectors to `remove` |
| Images broken | `src` vs `data-src` | Copy lazy attribute before sanitize |
| 403 / Captcha | Response title, host | Cloudflare; does the plugin call `assertNoChallenge`? |
| Timeout | Number of requests | Cache catalog, larger pages, fewer calls |

## Isolate the layer
1. Fetch the URL outside the plugin and confirm the HTML contains the expected data.
2. Compare the real HTML with the selector. Use `.first()`, `.text().trim()`, and `|| undefined`.
3. Log the parsed count and the first item during a temporary local test.
4. Only then change the plugin.

## Common root causes in this repo
- `path` still contains the site origin or a leading slash where `resolveUrl` expects none.
- The chapter list is paginated and the loop stops too early (`page.length < pageSize` on the wrong page size).
- A blogger search feed is capped at 20 while a search feed (`q=`) allows ~150.
- Covers use `data-src`, `data-lazy-src`, or a background-image style.
- Search term is interpolated without `encodeURIComponent`.
- The plugin returns `''` instead of throwing `EmptyContent`, hiding the real failure.

## Finish
- Add or update a live test that reproduces the original bug.
- Follow `verification-before-completion` before claiming it is fixed.
- If the site is Cloudflare-blocked locally, say so and verify in WebView instead of guessing.
