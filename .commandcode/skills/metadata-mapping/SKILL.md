---
name: metadata-mapping
description: Mapping novel metadata into the LNReader SourceNovel shape. Use when filling status, genres, author, rating, info fields, or when the app shows wrong metadata.
---

# Metadata Mapping

## SourceNovel fields
| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | Required; trimmed title |
| `path` | string | Required; relative path |
| `cover` | string | Absolute or Data URI |
| `author` | string | Comma-separate multiple authors |
| `artist` | string | Comma-separate multiple artists |
| `summary` | string | Plain text; preserve paragraph breaks with `\n\n` |
| `genres` | string | Comma-separated, e.g. `Action, Fantasy` |
| `status` | string | Must be a `NovelStatus` value |
| `rating` | number | 0-5 float |
| `ratingCount` | number | Integer |
| `info` | array | `{ label, value }`, display order preserved |
| `chapters` | array | See `pagination-and-chapters` |

## Status mapping
Use `NovelStatus` from `@libs/novelStatus`:
```ts
if (text.includes('ongoing') || text.includes('berjalan')) return NovelStatus.Ongoing;
if (text.includes('completed') || text.includes('tamat')) return NovelStatus.Completed;
if (text.includes('hiatus')) return NovelStatus.OnHiatus;
if (text.includes('dropped') || text.includes('dihentikan')) return NovelStatus.Cancelled;
return NovelStatus.Unknown;
```
Known values: `Unknown`, `Ongoing`, `Completed`, `Licensed`, `Publishing Finished`, `Cancelled`, `On Hiatus`, `STUB`, `Inactive`.

## Rules
- Do not invent data. Omit the field when the site does not provide it.
- Trim and collapse whitespace in names and authors.
- `genres` is a comma-separated string, not an array.
- `rating` must be normalized to 0-5; convert `8.5/10` to `4.25`.
- `releaseTime` accepts `YYYY-MM-DD` or an ISO string; omit when unknown.
- `chapterNumber` is numeric; leave it undefined for “Bab Lengkap” or specials.
- Use `info` for source-specific stats (Asal, Format, Rilis, Estimasi Baca, Total).

## Verify
- Live test prints `name`, `author`, `status`, `genres`, and chapter count.
- Compare at least one field with the real page.
- Check that specials are not sorted as chapter 0 unless intended.
