---
name: pagination-and-chapters
description: Loading complete chapter lists and listing pagination in this repo. Use when chapters are truncated, duplicated, out of order, or when deciding between a normal plugin and a PagePlugin.
---

# Pagination and Chapter Lists

## Listing pagination
- Clamp the page: `const page = Math.max(1, pageNo || 1);`.
- Use the site's real page route (`/page/2/`, `?page=2`, `?paged=2`).
- Stop when a page returns no new items, not only when it is short.
- Keep a `Set` of paths to deduplicate.

## Chapter lists
Goal: `parseNovel` returns the full list in one call whenever possible.

Loop rules:
1. Track `seen` paths.
2. Stop on an empty page.
3. Stop when a page adds nothing new.
4. Stop when a short page is proven to mean the end.
5. Keep a safety cap (e.g. 100 pages) to avoid infinite loops.

```ts
for (let page = 1; page <= 100; page++) {
  const list = await this.fetchChapterPage(novelPath, page);
  let added = 0;
  for (const chapter of list) {
    if (seen.has(chapter.path)) continue;
    seen.add(chapter.path);
    chapters.push(chapter);
    added++;
  }
  if (!added || list.length === 0) break;
}
```

## Page size gotchas
- Do not assume the site and the feed use the same page size.
- Blogger default feeds cap at 20; Blogger search feeds (`q=`) accept about 150.
- Stop on `page.length < pageSize`, where `pageSize` is the value actually sent.
- If the site exposes a total count, use it as an early exit, not as the only stop condition.

## Ordering
- Preserve site order when the site already lists oldest-first or newest-first consistently.
- Sort by `chapterNumber` only when the site order is unreliable.
- Grouped posts (“Bab 1 - Bab 5”) represent one item; do not split them unless the content does.
- Keep `chapterNumber` numeric and optional; never use it as the only identity.

## When to use a PagePlugin
Use `Plugin.PagePlugin` only when the list is too large or genuinely lazy-loaded:
- `parseNovel` returns `chapters` for page 1 plus `totalPages`.
- `parsePage(novelPath, page)` returns `{ chapters }`.
- Each `ChapterItem` carries `page`.
- Reference: `meionovel.ts`.

Prefer the “all chapters at once” approach for normal novels; it matches the repo preference.

## Verify
- Compare the count with the site's own total.
- Check the first and last chapter on a long series.
- Open a chapter near the middle and one near the end.
- Re-run the live test twice to ensure no duplicates.
