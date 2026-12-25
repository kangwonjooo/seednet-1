// Smoke test: starts Node-RED headless with local/settings.js and checks the
// seeded flow loads and the admin API + welcome page respond.
const { spawn } = require("child_process");
const http = require("http");
const path = require("path");

const PORT = 18800;
const get = (p) => new Promise((res, rej) =>
  http.get({ host: "127.0.0.1", port: PORT, path: p, headers: { Accept: "application/json" } }, r => {
    let b = ""; r.on("data", d => b += d); r.on("end", () => res({ status: r.statusCode, body: b }));
  }).on("error", rej));
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const root = path.join(__dirname, "..");
  const p = spawn("node", ["node_modules/node-red/red.js", "--settings", "./settings.js", "--userDir", "./userDir"],
    { cwd: root, env: { ...process.env, PORT } , stdio: "ignore" });
  let failed = 0;
  const check = (name, ok) => { console.log((ok ? "PASS " : "FAIL ") + name); if (!ok) failed++; };
  try {
    let up = false;
    for (let i = 0; i < 40 && !up; i++) { await sleep(500); try { up = (await get("/red/flows")).status === 200; } catch (e) {} }
    check("Node-RED starts and admin API answers", up);
    const flows = JSON.parse((await get("/red/flows")).body);
    const list = Array.isArray(flows) ? flows : flows.flows;
    check("seeded flow loaded (7 items)", list && list.length === 7);
    check("welcome page served at /", (await get("/")).status === 200);
    const types = JSON.parse((await get("/red/nodes")).body.toString());
    check("temp-alert node registered", JSON.stringify(types).indexOf("temp-alert") !== -1);
    check("kakao-memo node registered", JSON.stringify(types).indexOf("kakao-memo") !== -1);
  } catch (e) { console.error(e); failed++; }
  p.kill();
  process.exit(failed ? 1 : 0);
})();
