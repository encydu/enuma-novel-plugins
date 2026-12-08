---
name: chapter-content-and-sanitize
description: Extracting and cleaning chapter HTML in this repo. Use when parseChapter returns empty text, ads/navigation leak into chapters, images break, or EPUB export fails.
---

# Chapter Content and Sanitization

## Always sanitize
```ts
const content = $('.chapter-content').first();
if (!content.length) {
  throw createPluginError(PluginError.EmptyContent, { url });
}
const html = sanitizeContent($, content, {
  baseUrl: url,
  remove: '.ads, .code-block, .nav-links',
});
if (!html) {
  throw createPluginError(PluginError.EmptyContent, { url });
}
return html;
```
- `sanitizeContent($, node, options)` mutates the node and returns HTML.
- `sanitizeHtml(fragment, options)` is for standalone HTML or API content.
- Never return raw site HTML to the app.

## What the sanitizer already does
- Removes `script`, `style`, `ins`, `noscript`, `iframe`.
- Removes `[hidden]` and hidden inline styles.
- Unwraps unknown tags while keeping their text (important for EPUB/XHTML).
- Absolutizes `<img src>` against `baseUrl`.
- Drops event handlers, `javascript:`/`vbscript:` URLs, and non-image `data:` URLs.
- Removes invalid XML attribute names and control characters.

## What it does not do
- It does not read lazy-image attributes. Copy `data-src`/`data-lazy-src`/`srcset` to `src` before sanitizing.
- It does not know site-specific junk. Pass a `remove` selector.
- It does not decide whether content is meaningful. Check length/text and throw `EmptyContent` yourself.

## Picking the container
- Prefer the narrowest node that contains only the story text.
- Use `.first()`; some themes duplicate the container for mobile/desktop.
- If content arrives as JSON, pass the string to `sanitizeHtml`.
- If the container includes the previous/next navigation, remove it explicitly.

## Lazy images
```ts
$('.chapter-content img').each((_, el) => {
  const img = $(el);
  const src = img.attr('src');
  if (!src || src.startsWith('data:')) {
    const lazy = img.attr('data-src') || img.attr('data-lazy-src');
    if (lazy) img.attr('src', lazy);
  }
});
```

## Verify
- Live test should print a chapter length in the thousands, not 0-50 characters.
- Inspect the snippet: no menu, ads, “next chapter”, or duplicated title.
- Test one chapter with images, not only text.
- If the site serves locked chapters differently, throw `AuthRequired` rather than returning partial content.
