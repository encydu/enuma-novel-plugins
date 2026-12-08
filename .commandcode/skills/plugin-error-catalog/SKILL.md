---
name: plugin-error-catalog
description: Choosing the right PluginError for each failure in this repo. Use when adding error handling or when the app shows a vague or misleading error message.
---

# PluginError Catalog

Import from `@libs/pluginError`:
```ts
import {
  PluginError,
  createPluginError,
  checkResponse,
  assertNoChallenge,
  isPluginError,
} from '@libs/pluginError';
```

## Codes and when to use them
| Code | Use when |
| --- | --- |
| `PluginError.NovelNotFound` | Novel detail request returns 404 or the novel was removed |
| `PluginError.ChapterNotFound` | Chapter request returns 404 or the chapter is gone |
| `PluginError.NotFound` | Generic listing/search resource missing |
| `PluginError.EmptyContent` | The chapter container exists but yields no usable text |
| `PluginError.InvalidResponse` | JSON parse failure, missing API fields, impossible page shape |
| `PluginError.Captcha` | Cloudflare/interactive challenge |
| `PluginError.Cloudflare` | Edge block without an interactive page |
| `PluginError.RateLimited` | 429 or the site's own “too many requests” code |
| `PluginError.AuthRequired` | Login, coins, Premium, or expired session |
| `PluginError.NetworkError` | Connection failure or unexpected 5xx |

## Patterns
```ts
checkResponse(res, {
  notFoundCode: PluginError.NovelNotFound,
});

throw createPluginError(PluginError.EmptyContent, { url });

throw createPluginError(PluginError.AuthRequired, {
  url,
  message: 'Chapter is locked on the source. Open it in WebView.',
});
```

## Rules
- Never return `''` for a missing chapter; throw `EmptyContent`.
- Never throw a bare `new Error` for source failures; the app cannot classify it.
- Use `checkResponse(res, { search: true })` so a 404 search is treated as no results.
- Keep user messages short and actionable; mention WebView when relevant.
- Use `isPluginError(error)` to branch without catching unrelated errors.
- Preserve the HTTP `status` and `url` when creating an error.
- Do not swallow errors in `try/catch` unless you are adding context and rethrowing.

## Security
- Do not include cookies, tokens, or full response bodies in error messages.
- Avoid echoing raw HTML into the message.
