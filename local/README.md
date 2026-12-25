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
