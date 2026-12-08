---
name: filters-and-search
description: How to add and debug LNReader filters and search in this repo. Use when adding sort/genre/status filters, fixing search results, or wiring filter values into listing URLs.
---

# Filters and Search

## Filter types
| Type | Value | Needs `options` | Use for |
| --- | --- | --- | --- |
| `FilterTypes.Picker` | `string` | yes | sort, status, type, single genre |
| `FilterTypes.CheckboxGroup` | `string[]` | yes | multiple genres |
| `FilterTypes.TextInput` | `string` | no | author, year, free text |
| `FilterTypes.MultiText` | `string[]` | no | multiple keywords |
| `FilterTypes.Switch` | `boolean` | no | on/off toggles |
| `FilterTypes.ExcludableCheckboxGroup` | `{ include?, exclude? }` | yes | include/exclude lists |

## Definition rules
- Declare `filters = { ... } satisfies Filters;` on the plugin.
- Every filter needs `label`, `type`, and a default `value`.
- Picker and checkbox filters need `options`.
- Add an empty `{ label: 'Semua', value: '' }` first for optional single-select filters.
- Default checkbox values are `[]`, not `['']`.
- Keep labels in Bahasa Indonesia to match the rest of the repo.

```ts
sort: {
  label: 'Urutkan',
  value: 'populer',
  type: FilterTypes.Picker,
  options: [
    { label: 'Terbaru', value: 'terbaru' },
    { label: 'Populer', value: 'populer' },
  ],
},
genres: {
  label: 'Genre',
  value: [],
  type: FilterTypes.CheckboxGroup,
  options: [{ label: 'Action', value: 'action' }],
},
```

## Reading values
```ts
const sort = filters?.sort?.value || '';
const genres = filters?.genres?.value || [];
```
- `showLatestNovels` wins over the sort filter when the app requests the latest tab.
- Do not mutate filter objects.

## Building URLs
- Encode every user value: `encodeURIComponent(value)`.
- Encode array values one by one; do not join a raw array into the URL.
- Use the site's real parameter names (`genre[]`, `country[]`, `order`, `status`).
- Omit empty values instead of sending `param=` when the site treats empty as a filter.

## Search strategy
- **Server search** is preferred when it matches series titles.
- Treat a 404 on search as "no results": `checkResponse(res, { search: true })`.
- If the site search is full-text or noisy, cache the catalog and filter locally by normalized title:
  ```ts
  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
  ```
- Deduplicate series with a `Map` keyed by normalized name.
- Clamp pages with `Math.max(1, pageNo || 1)`.

## Test
```bash
npm run test:plugin -- plugins/indonesian/<id>.ts --search="cinta"
npm run test:plugin -- plugins/indonesian/<id>.ts
```
- Test a specific title and a generic word.
- Test with default filters and with the latest tab.
- Confirm page 1 and page 2 differ.
