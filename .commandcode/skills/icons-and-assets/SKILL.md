---
name: icons-and-assets
description: Icon and asset rules for plugins in this repo. Use when adding a plugin icon, fixing a missing icon, or checking manifest asset URLs.
---

# Icons and Assets

## Location
```text
public/static/src/id/<folder>/icon.png
```
- `<folder>` does not have to equal the plugin `id`, but the path must exist.
- The plugin field is relative to `public/static`:
  ```ts
  icon = 'src/id/<folder>/icon.png';
  ```

## Requirements
- Real PNG file, not a JPEG/SVG renamed to `.png`.
- 96x96 px (existing 128 or 180 px files are tolerated but not preferred).
- Small file size; avoid multi-megabyte images.
- Keep the same folder naming used by the plugin id when possible.

## Verify the format
PNG starts with bytes `89 50 4E 47 0D 0A 1A 0A`. JPEG starts with `FF D8 FF`.
```bash
node -e "const b=require('fs').readFileSync('public/static/src/id/<folder>/icon.png');console.log(b.subarray(0,8))"
```
Read dimensions from the PNG IHDR at bytes 16-24.

## Manifest
`scripts/build-plugin-manifest.js` builds:
```text
<branch>/public/static/<icon>
```
- If the file is missing, the manifest still builds but the app shows no icon.
- Rebuild with `npm run build:full` after changing assets.

## Other asset fields
- `customJS` and `customCSS` are also relative to `public/static`.
- Put custom files under `public/static/src/id/<folder>/`.
- Only use custom JS/CSS when the app needs behaviour the plugin cannot provide.

## Checklist
- [ ] File exists at the declared path.
- [ ] Signature is PNG.
- [ ] Dimensions are 96x96 (or note the exception).
- [ ] Manifest `iconUrl` resolves on the published branch.
- [ ] No unused asset folders left behind.
