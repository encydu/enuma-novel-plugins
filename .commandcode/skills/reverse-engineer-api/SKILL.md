---
name: reverse-engineer-api
description: Finding and replaying a site's private JSON or token-based API in a plugin. Use when HTML has no chapter text, the site is a SPA, or content is loaded by fetch/XHR.
---

# Reverse-Engineer a Site API

## Find the endpoint
- View page source and search for `fetch(`, `axios`, `/api/`, `wp-json`, `__NEXT_DATA__`, `csrf-token`, `.json`.
- Use the browser tool's network panel to record real requests, headers, and response bodies.
- Look for configuration embedded in HTML strings, for example `chapterList(JSON.parse('...'))`.
- Check whether the endpoint is same-origin; if not, note the required `Origin`/`Referer`.

## Replay the request
```ts
const res = await fetchApi(endpoint, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    'X-CSRF-TOKEN': csrf,
    'Referer': pageUrl,
    'Origin': new URL(pageUrl).origin,
  },
  body: JSON.stringify(payload),
});
const text = await res.text();
checkResponse(res, { notFoundCode: PluginError.ChapterNotFound });
```
- Parse JSON in `try/catch`; a non-JSON body means `InvalidResponse` or a challenge.
- Read the site's own error codes (`kode`, `error`, `message`) before the HTTP status.
- Handle 401/419/403 explicitly; those usually mean a session or token expired.

## Tokens and sessions
- CSRF usually comes from `<meta name="csrf-token">`.
- Short-lived content tokens are often embedded in the page's script.
- Send cookies captured from the page response; keep them in memory only.
- Never hardcode tokens, keys, or credentials.

## Encodings
- JSON inside a JS string may need `\\u0022` and `\\/` replacement.
- Base64 may contain URL-safe characters; normalize before decoding.
- XOR/offset schemes exist; document the algorithm in a comment and unit-test the decoder.
- Protobuf is available through `fetchProto` in `@libs/fetch`.

## MeioNovel case study
- Page embeds a token and a `novel` id.
- `POST /baca/daftar` returns chapter-list HTML.
- `POST /baca/isi` returns `{ k, p: [[offset, base64], ...] }`.
- Each chunk is XORed with the key at `offset`, then UTF-8 decoded once after joining.
- See `plugins/indonesian/meionovel.ts`.

## Safety
- Treat API data as untrusted; sanitize content with `sanitizeHtml`.
- Keep a safety cap on pagination and retries.
- If an endpoint is undocumented, add a comment explaining how it was found.
