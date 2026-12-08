---
name: performance-budget
description: Keeping plugin requests and parsing fast in this repo. Use when a plugin is slow, times out, or makes too many requests to a source.
---

# Performance Budget

## Targets per user action
| Action | Requests | Notes |
| --- | --- | --- |
| Popular page | 1 | Never prefetch extra pages |
| Search | 1 | One request per page |
| Novel detail | 1 + chapter pages | Prefer a complete list in <= 5 requests |
| Chapter | 1-2 | One page, plus a token/API call if required |
| Cover | 0 extra | Data URI only for protected sources |

## Rules
- Cache a catalog promise on the instance when search/filter is local:
  ```ts
  private catalogCache?: Promise<ApiNovel[]>;
  ```
- Deduplicate requests and chapter paths with a `Set`.
- Use the largest page size the source actually honors; verify it, do not assume.
- Stop pagination as soon as a page adds nothing new.
- Avoid `Promise.all` over dozens of URLs; sources rate-limit aggressive clients.
- Do not fetch covers during listing; let the app load them.
- Sanitize only the content node, not the whole document.

## Watch for
- The same page fetched once per filter or once per novel.
- A loop that walks 100 pages when the site exposes a total count.
- A search implementation that fetches the full catalog for every keystroke/page.
- Rebuilding a large DOM with Cheerio more than once per request.
- Data URI conversion for every cover on every listing page.

## Measure
```bash
Measure-Command { npm run test:plugin -- plugins/indonesian/<id>.ts }
```
- Note the request count and wall time before/after.
- A long series may legitimately need several pages; keep it bounded and documented.
- If a source blocks rapid requests, add a small delay or reduce concurrency.
