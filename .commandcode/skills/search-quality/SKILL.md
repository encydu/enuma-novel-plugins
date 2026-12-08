---
name: search-quality
description: Improving search relevance and coverage in this repo. Use when search returns nothing, too many unrelated novels, or duplicates.
---

# Search Quality

## First determine what the site does
- **Title search** — usually reliable; keep server results.
- **Full-text search** — returns posts containing the word, including unrelated series.
- **Ignored query** — returns the latest listing regardless of the term.
- **Exact/limited search** — returns only a few matches or requires a minimum length.

Test with a specific title and a generic word; compare the result count and names.

## Strategy by case
| Site behavior | Approach |
| --- | --- |
| Title search works | Use the server; `checkResponse(res, { search: true })` |
| Full-text or noisy | Filter results by normalized series title |
| Ignored query | Cache the catalog and filter locally |
| No search endpoint | Use the listing/catalog and filter locally |
| Paginated search | Pass `pageNo` through; stop on empty pages |

## Normalization
```ts
const normalize = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '');
```
- Compare normalized titles, not raw text.
- Keep the original display name in results.
- Deduplicate with a `Map` keyed by normalized name.

## Local catalog search
- Fetch the catalog once and cache the promise on the instance.
- Match title first; optionally match author and synopsis when useful.
- Paginate locally with the same page size as the listing.
- Clear the cache on failure so a later call can retry.

## Rules
- Never return unrelated novels just to fill a page.
- Encode the term with `encodeURIComponent`.
- Clamp `pageNo` and return `[]` when the site has no more results.
- Do not make one request per keystroke.
- Test three cases: exact title, partial word, and a word with no matches.

## Examples
- `archtranslation.ts` — local catalog search over title/synopsis/author.
- `novelterjemahanindo.ts` — feed search plus normalized series filter.
- `grensia.ts` — Blogger search plus series-name filtering.
