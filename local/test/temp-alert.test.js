var helper = require("node-red-node-test-helper");
var node = require("../../nodes/temp-alert.js");
var assert = require("assert");

helper.init(require.resolve("node-red"));

describe("temp-alert node", function() {
    beforeEach(function(done) { helper.startServer(done); });
    afterEach(function(done) { helper.unload().then(function() { helper.stopServer(done); }); });

    function flow(extra) {
        return [Object.assign({ id: "n1", type: "temp-alert", threshold: 40, hysteresis: 2, cooldown: 0, wires: [["alert"], ["rec"]] }, extra),
                { id: "alert", type: "helper" }, { id: "rec", type: "helper" }];
    }
    function run(extra, values, cb) {
        helper.load(node, flow(extra), function() {
            var n1 = helper.getNode("n1"), a = [], r = [];
            helper.getNode("alert").on("input", function(m) { a.push(m.payload); });
            helper.getNode("rec").on("input", function(m) { r.push(m.payload); });
            values.forEach(function(v) { n1.receive({ payload: v }); });
            setTimeout(function() { cb(a, r); }, 50);
        });
    }

    it("no output below threshold", function(done) {
        run({}, [20, 40], function(a, r) { assert.equal(a.length, 0); assert.equal(r.length, 0); done(); });
    });
    it("alerts once when crossing threshold (cooldown=0 -> every hot sample is suppressed after first)", function(done) {
        run({}, [41, 45, 50], function(a) { assert.equal(a.length, 1); assert.equal(a[0].state, "alert"); assert.equal(a[0].temp, 41); done(); });
    });
    it("recovers only after threshold - hysteresis", function(done) {
        run({}, [45, 39, 38], function(a, r) { assert.equal(a.length, 1); assert.equal(r.length, 1); assert.equal(r[0].temp, 38); done(); });
    });
    it("re-alerts after recovery", function(done) {
        run({}, [45, 30, 46], function(a, r) { assert.equal(a.length, 2); assert.equal(r.length, 1); done(); });
    });
    it("reads a custom property and numeric strings", function(done) {
        helper.load(node, flow({ property: "payload.d.temp" }), function() {
            var got = [];
            helper.getNode("alert").on("input", function(m) { got.push(m.payload); });
            helper.getNode("n1").receive({ payload: { d: { temp: "55" } } });
            setTimeout(function() { assert.equal(got.length, 1); assert.equal(got[0].temp, 55); done(); }, 50);
        });
    });
    it("rejects non-numeric input without output", function(done) {
        run({}, ["abc", null], function(a, r) { assert.equal(a.length + r.length, 0); done(); });
    });
});
