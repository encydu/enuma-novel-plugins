---
name: analyze-source-site
description: Recon checklist for understanding a novel site before writing or repairing its plugin. Use when starting a new source or when selectors, URLs, search, or chapter lists have changed.
---

# Analyze a Source Site

Do this before editing plugin code. The goal is a short, factual site note that the plugin can be written against.

## What to capture
- **Base URL** and whether `www` redirects elsewhere.
- **Listing**: popular route, latest route, page format (`/page/2/`, `?page=2`, `?paged=2`).
- **Search**: parameter name (`s`, `q`, `title`), whether it searches title only or full text, and how results are rendered.
- **Novel URL** shape and **chapter URL** shape. Record one real example each.
- **Novel page**: title, cover, author, artist, status, genres, summary, chapter list container.
- **Chapter page**: content container, ads/nav/junk selectors, lazy image attributes.
- **Protection**: Cloudflare, login wall, coin/Premium chapters, rate limits.
- **Platform hints**: `wp-manga`, `manga-title`, `chapter-content`, `blogspot`, `feeds/posts`, `__NEXT_DATA__`, `wp-json`, `.php?`, `series/`.

## How to inspect
- Fetch the HTML directly (`webfetch`, curl, or `Invoke-WebRequest`) and search for the fields above.
- Open the page in the browser tool when you need rendered DOM or network requests.
- Check `robots.txt`, `sitemap.xml`, and the search page for hidden routes.
- For JS-heavy sites, inspect the page source for API URLs and embedded JSON before assuming HTML parsing is impossible.

## Platform quick map
| Clue | Likely pattern | Reference plugin |
| --- | --- | --- |
| `wp-manga`, `.manga-title` | Madara | `wbnovel.ts` |
| `series`, `.chapter-content` | LightNovelWP | `bacalightnovel.ts` |
| `blogspot.com`, `feeds/posts` | Blogger | `grensia.ts`, `novelterjemahanindo.ts` |
| `wp-json/.../novels` | REST API | `archtranslation.ts` |
| `chapterList(JSON.parse(...))` | custom Laravel | `meionovel.ts` |

## Deliverable format
```text
Site: ...
Platform: ...
Listing: <url> page=<param>
Search: <url> param=<name> type=<title|fulltext>
Novel: <url pattern>
Chapter: <url pattern>
Content selector: ...
Junk selectors: ...
Cover: <attr/selector>
Covers/protection: ...
Notes: ...
```

## Rules
- Do not write selectors from memory; copy them from the actual HTML.
- Record both a working novel URL and a working chapter URL for later tests.
- If the site is Cloudflare-protected, note that local Node tests will fail with 403 and plan a WebView check.
