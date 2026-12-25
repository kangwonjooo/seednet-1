# Local test environment

Runs the Node-RED app locally without Bluemix/Cloudant.

```bash
cd local
npm install
npm start          # http://127.0.0.1:1880/red
npm test           # headless smoke test (port 18800)
```

- `settings.js` – local equivalent of `../bluemix-settings.js` (file storage, no VCAP_*)
- `userDir/flows.json` – seed flow (inject → function → switch → debug)
- Custom nodes in `../nodes/` (e.g. `temp-alert`) are loaded automatically.
- `npm test` = smoke test + mocha unit tests for `temp-alert`.

## KakaoTalk alerts (`kakao-memo` node)
`temp-alert` → `kakao-memo` sends a "send to me" KakaoTalk message.
1. Create an app at developers.kakao.com, enable **Kakao Login** and the `talk_message` scope.
2. Get an access token (and optionally the REST API key + refresh token for auto-renewal).
3. Paste them into the `kakao-memo` node's credentials in the editor (stored encrypted in `userDir/flows_cred.json`, git-ignored).
