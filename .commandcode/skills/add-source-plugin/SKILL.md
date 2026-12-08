---
name: add-source-plugin
description: End-to-end workflow for adding a new LNReader source plugin to this repo. Use when the user asks for a new novel site, a new source, or a plugin that does not exist yet.
---

# Add a Source Plugin

This is the umbrella workflow. Use `analyze-source-site`, `lnreader-plugin-conventions`, `testing-patterns`, and `release-plugins` for the details of each step.

## 1. Recon before code
- Run the `analyze-source-site` workflow on the target site.
- Write down base URL, listing route, search route, novel URL shape, chapter URL shape, chapter container selector, and protection (Cloudflare, login, coins).
- Confirm the site is actually a novel source and still online.

## 2. Pick the implementation style
- **Madara / WordPress manga theme** — reuse patterns from `wbnovel.ts` or `novelgo.ts`.
- **LightNovelWP** — reuse `bacalightnovel.ts` or `sakuranovel.ts`.
- **Blogspot** — reuse `grensia.ts` (search page) or `novelterjemahanindo.ts` (Atom/JSON feed).
- **JSON/REST API** — reuse `archtranslation.ts` or `meionovel.ts`.
- **Custom HTML** — start from `docs/plugin-template.ts`.

## 3. Scaffold
1. Copy `docs/plugin-template.ts` to `plugins/indonesian/<id>.ts`.
2. Set `id`, `name`, `site`, `version = '1.0.0'`, and `icon = 'src/id/<folder>/icon.png'`.
3. Keep `export default new XPlugin();` at the end.
4. Implement `popularNovels`, `parseNovel`, `parseChapter`, `searchNovels`, and `resolveUrl`.
5. Add `filters` only when the site really supports them (see `filters-and-search`).

## 4. Icon
- Add `public/static/src/id/<folder>/icon.png` as a real PNG, 96x96 px.
- The folder in the icon path must exist in `public/static/src/id/`.
- See `icons-and-assets`.

## 5. Validate
```bash
npm run typecheck
npm run test:plugin -- plugins/indonesian/<id>.ts --offline
npm run test:plugin -- plugins/indonesian/<id>.ts --search="cinta"
npm run test:plugin -- plugins/indonesian/<id>.ts
npm run format:check
npm run build:full
```

## 6. Document and release
- Add a row to the README table with source, site, plugin id, version, and a short note.
- Follow `release-plugins` for the version bump, commit, and push.

## Done checklist
- [ ] Metadata and icon exist and match each other.
- [ ] All four required methods return real data on a live test.
- [ ] Chapter HTML is sanitized and non-empty.
- [ ] Search and pagination work for at least two pages.
- [ ] README row and version are correct.
- [ ] `build:full` reports the expected plugin count.
