---
name: html-selectors-cheatsheet
description: Robust Cheerio selector patterns for this repo. Use when extracting titles, covers, metadata, or chapter lists from inconsistent HTML.
---

# HTML Selector Cheatsheet

## Basic extraction
```ts
const name = $('.novel-title').first().text().trim();
const href = $('.novel-title a').first().attr('href') || '';
const cover =
  $('.novel-cover img').first().attr('src') ||
  $('.novel-cover img').first().attr('data-src') ||
  undefined;
```

## Fallbacks
- Try a specific selector, then a generic one, then `og:` metadata:
  ```ts
  const cover =
    $('.novel-cover img').attr('src') ||
    $('meta[property="og:image"]').attr('content') ||
    undefined;
  ```
- Always `|| undefined` or `|| ''` when a missing node is possible.
- Use `.first()` when themes duplicate markup for mobile and desktop.

## Lists
```ts
const genres = $('.genres a')
  .map((_, el) => $(el).text().trim())
  .get()
  .filter(Boolean)
  .join(', ');
```

## Images
Check all common attributes:
- `src`
- `data-src`
- `data-lazy-src`
- `data-original`
- `srcset` (take the first URL)
- inline `style="background-image:url(...)"`

## Text cleanup
- `.trim()` every extracted string.
- Collapse internal whitespace when the site uses line breaks inside names:
  ```ts
  const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
  ```
- Decode HTML entities when the source stores them (`&amp;`, `&#8217;`).

## URL handling
- Strip the origin for `path`: `href.replace(this.site, '')`.
- Resolve covers to absolute URLs.
- Use `resolveUrl` for display links, not for stored paths.

## Avoid
- Long `nth-child` chains when a data attribute or class exists.
- Selecting all `a` tags and filtering by text unless there is no better hook.
- Returning `$('.content').text()` when paragraph HTML is needed.
- Assuming a 404 page has the same selector as a novel page.
