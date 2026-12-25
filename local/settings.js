// Local test settings: mirrors bluemix-settings.js but uses default file storage
// instead of Cloudant, so no VCAP_* env vars or cloud services are required.
var path = require("path");

module.exports = {
    uiPort: process.env.PORT || 1880,
    uiHost: "127.0.0.1",
    httpAdminRoot: "/red",                       // same as production
    httpStatic: path.join(__dirname, "..", "public"), // same welcome page
    // Custom nodes of the project (../nodes) are loaded here
    nodesDir: path.join(__dirname, "..", "nodes"),
    flowFile: "flows.json",
    credentialSecret: "local-test-secret",
    functionGlobalContext: {},
    logging: { console: { level: "info", metrics: false, audit: false } }
};
