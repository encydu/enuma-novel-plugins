---
name: testing-patterns
description: How to validate an LNReader plugin in this repo — typecheck, offline contract test, live search test, build, and formatting. Use before finishing any plugin change.
---

# Testing & Validation

Run these to validate a plugin change. Replace `novelgo.ts` with the plugin under test.

## TypeScript
```bash
npm run typecheck
```

## Offline contract test
Verifies the plugin loads and its methods satisfy the LNReader contract without hitting the network.
```bash
npm run test:plugin -- plugins/indonesian/novelgo.ts --offline
```

## Live tests (hit the real site)
```bash
# Search flow
npm run test:plugin -- plugins/indonesian/novelgo.ts --search="martial"

# Popular, novel detail, chapter content
npm run test:plugin -- plugins/indonesian/novelgo.ts
```

## Build
Compiles and regenerates the manifest (`.dist/plugins.min.json`).
```bash
npm run build:full
```

## Format
```bash
npm run format:check   # verify only
npm run format         # auto-fix
```

## Order
1. `typecheck` and `format:check` — zero changes needed.
2. `--offline` for the touched plugin.
3. `--search` (and/or live) when selectors/URLs changed.
4. `build:full` before publishing or testing in the app.

## Manual app test
Run `npm run serve:dev`, then add `http://localhost:3000/.dist/plugins.min.json` as a repository in LNReader. For Cloudflare-protected sources, complete verification via **Open in WebView** once.
