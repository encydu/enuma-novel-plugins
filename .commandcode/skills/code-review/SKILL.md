---
name: code-review
description: Checklist for reviewing code in this repo — bugs, security, TypeScript correctness, and LNReader plugin behavior. Use when reviewing a diff, PR, or plugin change.
---

# Code Review Checklist

Review every change against these points. Be specific; cite file/line where possible.

## Correctness
- [ ] `popularNovels`, `searchNovels`, `parseNovel`, `parseChapter` all satisfy the `Plugin.PluginBase` contract from `src/types/plugin.ts`.
- [ ] Empty/unparseable content throws a `PluginError` (e.g. `EmptyContent`, `InvalidResponse`) instead of returning `''` or throwing a generic error.
- [ ] URLs are resolved through the plugin's own `resolveUrl`/`toAbsoluteUrl`, never string-concatenated blindly.
- [ ] `path` values are relative (site prefix stripped) — see `toPath`/`replace(this.site, '')`.

## Robustness
- [ ] Selector extraction guards against missing nodes (`|| ''`, `|| undefined`, optional chaining).
- [ ] Text is `.trim()`-ed and HTML entities decoded where the source uses them.
- [ ] Pagination clamps to `Math.max(1, pageNo || 1)`.
- [ ] Search URL encodes the term with `encodeURIComponent`.

## Security
- [ ] No hardcoded credentials, tokens, or secret keys.
- [ ] User/source input is never eval'd or interpolated into code paths unsafely.

## Cloudflare / fetch
- [ ] Fetches go through `fetchApi` (from `@libs/fetch`), not bare `fetch`.
- [ ] Responses pass `checkResponse(res, { search, notFoundCode })` and, when the source is Cloudflare-protected, `assertNoChallenge(html, url, res.url)`.

## Style
- [ ] Imports match repo convention: `@libs/*`, `@/types/*`, and `cheerio`'s `load as parseHTML`.
- [ ] Plugin class ends with `export default new XPlugin();`.
- [ ] No dead code, unused imports, or commented-out leftovers.

## Performance
- [ ] No duplicate fetches for the same URL in one call path.
- [ ] Chapter lists dedupe with a `Set` when the source can repeat entries.
