---
name: test-fixtures
description: Building deterministic offline fixtures for plugin parsing in this repo. Use when a site is flaky, Cloudflare-blocked, or when you need a regression test without network access.
---

# Test Fixtures

The repo's `test:plugin` script hits the live site. For repeatable selector tests, add small fixtures.

## Layout
```text
test/fixtures/<plugin>/
  popular.html
  novel.html
  chapter.html
  search.html
  api.json
```
- Keep fixtures small; trim to the relevant DOM or a few JSON records.
- Do not commit full copyrighted chapters; a few paragraphs are enough.
- Do not commit cookies, tokens, or personal data.

## Stub fetch in a local harness
```js
import fs from 'fs';
const fixture = fs.readFileSync('test/fixtures/<plugin>/chapter.html', 'utf8');

globalThis.fetch = async () =>
  new Response(fixture, { status: 200, headers: { 'content-type': 'text/html' } });

const { default: plugin } = await import('./.js/.test-bundle.mjs');
const html = await plugin.parseChapter('<chapter-path>');
console.log(html.length);
```

Bundle the plugin first:
```bash
npx esbuild plugins/indonesian/<id>.ts --bundle --platform=node --format=esm \
  --outfile=.js/.test-bundle.mjs --alias:@libs=./src/libs --alias:@=./src
```

## What to assert
- Count of parsed novels or chapters.
- First and last item names/paths.
- Cover and author extraction.
- Chapter HTML contains expected text and no known junk selector.
- Empty/404 fixture throws the expected `PluginError`.

## Rules
- Fixtures supplement live tests, they do not replace them.
- Update the fixture when the site changes; that is the signal the selector changed.
- Keep the harness out of the published bundle; do not import it from a plugin.
