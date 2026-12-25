var helper = require("node-red-node-test-helper");
var node = require("../../nodes/kakao-memo.js");
var assert = require("assert");
var http = require("http");
var qs = require("querystring");

helper.init(require.resolve("node-red"));

describe("kakao-memo node", function() {
    var server, calls, port, handler;
    beforeEach(function(done) {
        calls = [];
        server = http.createServer(function(req, res) {
            var b = "";
            req.on("data", function(c) { b += c; });
            req.on("end", function() { calls.push({ url: req.url, auth: req.headers.authorization, body: qs.parse(b) }); handler(req, res, calls.length); });
        }).listen(0, "127.0.0.1", function() { port = server.address().port; helper.startServer(done); });
    });
    afterEach(function(done) { helper.unload().then(function() { helper.stopServer(function() { server.close(done); }); }); });

    var ok = function(req, res) { res.setHeader("Content-Type", "application/json"); res.end('{"result_code":0}'); };
    function flow() {
        return [{ id: "k", type: "kakao-memo", prefix: "[t]", apiBase: "http://127.0.0.1:" + port, authBase: "http://127.0.0.1:" + port, wires: [["out"]] },
                { id: "out", type: "helper" }];
    }

    it("sends a formatted alert message with bearer token", function(done) {
        handler = ok;
        helper.load(node, flow(), { k: { accessToken: "TOK" } }, function() {
            helper.getNode("out").on("input", function(m) {
                assert.equal(calls.length, 1);
                assert.equal(calls[0].url, "/v2/api/talk/memo/default/send");
                assert.equal(calls[0].auth, "Bearer TOK");
                var t = JSON.parse(calls[0].body.template_object);
                assert.equal(t.object_type, "text");
                assert.ok(t.text.indexOf("[t] ") === 0 && t.text.indexOf("45") > 0 && t.text.indexOf("40") > 0);
                assert.ok(m.kakao.ok);
                done();
            });
            helper.getNode("k").receive({ payload: { state: "alert", temp: 45, threshold: 40 } });
        });
    });

    it("sends plain string payload as is", function(done) {
        handler = ok;
        helper.load(node, flow(), { k: { accessToken: "TOK" } }, function() {
            helper.getNode("out").on("input", function() {
                assert.equal(JSON.parse(calls[0].body.template_object).text, "[t] hello");
                done();
            });
            helper.getNode("k").receive({ payload: "hello" });
        });
    });

    it("refreshes the token on 401 and retries", function(done) {
        handler = function(req, res, n) {
            res.setHeader("Content-Type", "application/json");
            if (req.url === "/oauth/token") { res.end('{"access_token":"NEW"}'); }
            else if (req.headers.authorization === "Bearer NEW") { res.end('{"result_code":0}'); }
            else { res.statusCode = 401; res.end('{"code":-401}'); }
        };
        helper.load(node, flow(), { k: { accessToken: "OLD", restApiKey: "KEY", refreshToken: "RT" } }, function() {
            helper.getNode("out").on("input", function() {
                assert.equal(calls.length, 3);
                assert.equal(calls[1].url, "/oauth/token");
                assert.equal(calls[1].body.client_id, "KEY");
                assert.equal(calls[2].auth, "Bearer NEW");
                done();
            });
            helper.getNode("k").receive({ payload: "x" });
        });
    });

    it("fails without access token and makes no request", function(done) {
        handler = ok;
        helper.load(node, flow(), {}, function() {
            helper.getNode("k").receive({ payload: "x" });
            setTimeout(function() { assert.equal(calls.length, 0); done(); }, 80);
        });
    });

    it("does not forward when Kakao returns an error", function(done) {
        handler = function(req, res) { res.statusCode = 400; res.end('{"code":-2}'); };
        helper.load(node, flow(), { k: { accessToken: "TOK" } }, function() {
            var got = 0;
            helper.getNode("out").on("input", function() { got++; });
            helper.getNode("k").receive({ payload: "x" });
            setTimeout(function() { assert.equal(calls.length, 1); assert.equal(got, 0); done(); }, 100);
        });
    });
});
