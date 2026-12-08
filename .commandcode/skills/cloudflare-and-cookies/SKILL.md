---
name: cloudflare-and-cookies
description: Handling Cloudflare challenges, cookies, sessions, and protected covers in this repo. Use for sources that return 403, Captcha pages, app-store redirects, or need session tokens.
---

# Cloudflare, Cookies, and Protected Assets

## Fetch correctly
```ts
const res = await fetchApi(url);
const html = await res.text();
assertNoChallenge(html, url, res.url);
checkResponse(res, { notFoundCode: PluginError.ChapterNotFound });
```
- Always use `fetchApi` from `@libs/fetch`, never bare `fetch`.
- Call `assertNoChallenge` after reading the body; it needs the HTML title.
- Call `checkResponse` for status handling and typed not-found errors.
- Keep the order: challenge check before or after status check is fine, but never skip both.

## What the errors mean
| Signal | Meaning | User action |
| --- | --- | --- |
| `Captcha` / title contains Cloudflare | Interactive challenge | Open in WebView once |
| `Cloudflare` (503/403) | Edge block | Wait, then WebView |
| App-store redirect | Site hijacked mobile traffic | `InvalidResponse` |
| 401/419 | Session/CSRF expired | WebView, then retry |
| `RateLimited` (429) | Too many requests | Wait and retry |

## Cookies and sessions
- Capture `set-cookie` with `res.headers.getSetCookie()` when available, otherwise split the header.
- Store cookies in a private in-memory map on the plugin instance.
- Send them back with `{ headers: { Cookie: cookieHeader } }`.
- Send `Referer`, `Origin`, `X-Requested-With`, and CSRF tokens when an API requires them.
- Never log or commit cookies or tokens.

## Protected covers
- Use `fetchFile(url)` from `@libs/fetch` and return a Data URI:
  ```ts
  const b64 = await fetchFile(coverUrl);
  return b64 ? `data:image/jpeg;base64,${b64}` : undefined;
  ```
- Only do this for sources that block direct image requests; it is expensive.
- `imageRequestInit` is available for header-based image loading when Data URIs are unnecessary.

## Testing limits
- A 403 from Node/PowerShell does not prove the app is blocked. The app may have a WebView session.
- Verify in LNReader with **Open in WebView**, then reload the source.
- When reporting, state clearly that the local test was blocked and what the plugin message says.
