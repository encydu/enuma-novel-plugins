---
name: local-device-testing
description: Testing plugins in LNReader on a phone or emulator from this repo. Use when Node tests pass but the app behaves differently, or before publishing.
---

# Local Device Testing

## Start the server
```bash
npm run serve:dev
```
This runs `build:full` and serves the repo on port 3000 with CORS.

## Add the repository in LNReader
- Phone and computer must be on the same network.
- Use the computer's LAN IP, not `localhost`:
  ```text
  http://192.168.x.x:3000/.dist/plugins.min.json
  ```
- Android emulator: use `http://10.0.2.2:3000/.dist/plugins.min.json`.
- Allow port 3000 through the firewall if the app cannot connect.

## Test flow
1. Install/refresh the plugin from the repository.
2. Open Popular and load page 2.
3. Search a known title.
4. Open a novel and confirm the chapter count.
5. Open the first and last chapter.
6. Test one filter option.
7. If Cloudflare appears, use **Open in WebView**, finish verification, then reload.

## When the app differs from Node
- Check for Node-only APIs in the plugin (see `hermes-runtime`).
- Check whether the app sends different filter defaults.
- Check whether cookies/session are required.
- Inspect the app logs (`adb logcat` on Android) for the plugin error code.
- Rebuild after each change: `npm run build:full`.

## Clear stale state
- Refresh the repository in settings.
- Reinstall the plugin after a version bump.
- If a cover is cached, open a different novel or restart the app.

## Before publishing
- Repeat the same flow against the published URL:
  ```text
  https://raw.githubusercontent.com/rickyond/plugnovindo/plugins/v3.0.0/.dist/plugins.min.json
  ```
- Record which checks passed on device and which were blocked by Cloudflare.
