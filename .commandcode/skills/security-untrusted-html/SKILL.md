---
name: security-untrusted-html
description: Security rules for handling untrusted site HTML, JSON, and URLs in this repo. Use when parsing scraped content, adding custom JS/CSS, or reviewing a plugin diff.
---

# Security: Untrusted Source Data

Every response from a novel site is untrusted input.

## Required
- Parse with Cheerio; never `eval`, `Function`, or execute site scripts.
- Sanitize chapter HTML with `sanitizeContent` or `sanitizeHtml` before returning it.
- Validate URLs before navigating or fetching:
  - reject `javascript:` and `vbscript:`,
  - allow `data:` only for images,
  - resolve relative URLs against a known base.
- Encode user input with `encodeURIComponent` in query strings.
- Keep tokens and cookies in memory; never commit them.
- Keep custom JS/CSS minimal and free of remote script loading.

## Sanitizer guarantees
`sanitize.ts`:
- strips scripts, styles, iframes, `noscript`, `ins`,
- removes event handler attributes,
- removes unsafe `href`/`src`,
- removes invalid XML attribute names,
- removes hidden elements and control characters.

Do not bypass it “just this once”.

## Plugin-specific risks
- Chapter content may contain phishing links; keep them as links, never auto-fetch them.
- Cover URLs may point to tracking domains; do not add extra headers or credentials.
- API responses may contain HTML strings; treat them as HTML and sanitize.
- Search terms may contain quotes or `&`; always encode.
- A site may return a login page with 200 OK; detect it and throw `AuthRequired` instead of parsing it as a chapter.

## Review checklist
- [ ] No secrets, cookies, or tokens in source.
- [ ] No `fetch` outside `fetchApi`/`fetchFile` helpers.
- [ ] No `innerHTML` in customJS unless sanitized.
- [ ] Chapter output goes through the shared sanitizer.
- [ ] User-controlled values are encoded.
