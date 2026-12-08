---
name: lnreader-plugin-conventions
description: Conventions for writing and editing an LNReader source plugin in this repo. Use when creating a new plugin under plugins/indonesian/ or modifying an existing one.
---

# LNReader Plugin Conventions

This repo publishes Indonesian LNReader (v3.0.0+) source plugins. Follow `docs/plugin-template.ts` and the patterns in existing plugins like `plugins/indonesian/novelgo.ts`.

## File layout
- Plugin source: `plugins/indonesian/<id>.ts`
- Icon: `public/static/src/id/<id>/icon.png` (96x96 px), referenced as `src/id/<id>/icon.png` in the plugin's `icon` field.
- Start a new plugin by copying `docs/plugin-template.ts`.

## Imports (fixed convention)
```ts
import { CheerioAPI, load as parseHTML } from 'cheerio';
import { fetchApi } from '@libs/fetch';
import { Plugin } from '@/types/plugin';
import { Filters, FilterTypes } from '@libs/filterInputs';
import { NovelStatus } from '@libs/novelStatus';
import { PluginError, assertNoChallenge, checkResponse, createPluginError } from '@libs/pluginError';
```

## Plugin class shape
- Class implements `Plugin.PluginBase` and ends with `export default new XPlugin();`.
- Required members: `id`, `name`, `icon`, `site`, `version`, plus `popularNovels`, `parseNovel`, `parseChapter`, `searchNovels`, and `resolveUrl`.
- `id` convention: `novelgo.id`, `sakura.id`, `novelId` — mirror the real domain/app id.

## Fetching (always)
```ts
const res = await fetchApi(url);
const html = await res.text();
assertNoChallenge(html, url, res.url);   // for Cloudflare-protected sources
checkResponse(res, { search, notFoundCode });
```
- Use `fetchApi` from `@libs/fetch`, never bare `fetch`.
- Pass `notFoundCode` (e.g. `PluginError.NovelNotFound`, `PluginError.ChapterNotFound`) for detail/chapter requests.
- Pass `search: true` for search requests so a 404 is treated as "no results".

## Cloudflare covers
For sources like SakuraNovel/BacaLightNovel, resolve cover images to Data URIs via `fetchApi` + `res.arrayBuffer()` + base64 (see `fetchFile`), so they render without triggering Cloudflare.

## Filters
- Define as a `filters` property typed `satisfies Filters`.
- `FilterTypes.Picker` for single-select (sort, status, type, genre).
- Always include a "Semua"/empty option (`value: ''`) first for optional filters.
- Read values in `popularNovels` via `filters?.sort?.value || ''`.

## Status mapping
Map source text to `NovelStatus` constants (`Unknown`, `Ongoing`, `Completed`, `OnHiatus`, `Licensed`, `Cancelled`, …) from `@libs/novelStatus`.

## Chapter sanitization
Always clean chapter HTML with the shared sanitizer from `@libs/sanitize` before returning it:

- `sanitizeContent($, content, { baseUrl, remove })` for a node selected from the parsed page (mutates in place, returns the HTML).
- `sanitizeHtml(html, { baseUrl, remove })` for a standalone HTML fragment.

It strips scripts/ads/hidden elements, unwraps unknown tags, absolutizes image URLs, removes unsafe or invalid-XML attributes, and drops control characters. Pass site-specific junk via `remove` (e.g. `remove: '.code-block, .ads'`). The build inlines this module into every plugin (see `scripts/terser.js`), so it works in the app without `@libs/sanitize` existing there.

## Errors
Throw typed errors via `createPluginError(PluginError.<Code>, { url })`. Use `EmptyContent` when the chapter HTML is blank, `InvalidResponse` when JSON/HTML parsing fails.

## After changing a plugin
- Bump the plugin's `version`.
- Update the plugin row in the README table (version + note).
- Run the validation steps from the `testing-patterns` skill.
