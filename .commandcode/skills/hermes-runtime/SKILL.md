---
name: hermes-runtime
description: Runtime constraints for plugins when they run inside LNReader on React Native/Hermes. Use when a plugin works in the Node test but fails on device, or when adding decoding, crypto, or async code.
---

# Hermes / React Native Runtime

## Key fact
Local tests bundle the plugin with esbuild for **Node**. The app runs the compiled ES5 plugin in **Hermes**. A plugin can pass Node tests and still fail on device.

## Not available in the app
- Node built-ins: `fs`, `path`, `process`, `Buffer`, `crypto`, `util`.
- Browser DOM: `window`, `document`, `DOMParser`, `document.querySelector`.
- `atob` / `btoa` and sometimes `TextDecoder` in older Hermes builds.
- Top-level `await`, dynamic `import()` inside plugin methods.
- Node-only dependencies that are not already bundled by the app.

## Available through this repo
- `fetchApi`, `fetchFile`, `fetchText`, `fetchViaWebview`, `fetchProto` from `@libs/fetch`.
- `sanitizeContent`, `sanitizeHtml` from `@libs/sanitize` (inlined by `scripts/terser.js`).
- `PluginError` helpers from `@libs/pluginError` (also inlined).
- `storage` from `@libs/storage` for simple in-memory caching.
- `cheerio` for HTML parsing.
- Promises, `async/await`, `Map`, `Set`, typed arrays, `URL` (as provided by the app).

## Base64 and UTF-8
If `atob` is unavailable, decode manually:
- Normalize URL-safe characters.
- Accumulate 6-bit groups into bytes.
- Decode UTF-8 bytes once after joining chunks, so split characters survive.
- Reference: `base64ToBytes` and `utf8Decode` in `meionovel.ts`.

## Rules
- Keep plugin code free of Node APIs even if the test passes.
- Do not add npm dependencies without checking that the app can resolve them.
- Avoid huge synchronous loops over megabytes of text.
- Compile target is ES5; avoid syntax that TypeScript cannot downlevel cleanly.
- Use `fetchFile` (not `Buffer`) when converting images to Data URIs.

## Verify
```bash
npm run build:full
npm run test:plugin -- plugins/indonesian/<id>.ts
```
- Inspect the built output in `.js/plugins/indonesian/<id>.js`.
- Confirm the plugin still has no `require` of Node built-ins.
- Test on a real device/emulator via `local-device-testing` when possible.
