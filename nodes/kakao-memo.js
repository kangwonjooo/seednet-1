// kakao-memo: sends a KakaoTalk "send to me" (memo) text message via the Kakao REST API.
// Credentials: accessToken (required); optional restApiKey + refreshToken enable
// automatic refresh when Kakao answers 401 (expired token).
// ES5 style, no external dependencies.
var http = require("http");
var https = require("https");
var url = require("url");
var querystring = require("querystring");

module.exports = function(RED) {
    "use strict";

    function request(method, target, headers, body) {
        return new Promise(function(resolve, reject) {
            var u = url.parse(target);
            var lib = u.protocol === "http:" ? http : https;
            var req = lib.request({
                method: method, hostname: u.hostname, port: u.port, path: u.path, headers: headers
            }, function(res) {
                var data = "";
                res.on("data", function(c) { data += c; });
                res.on("end", function() {
                    var json = null;
                    try { json = JSON.parse(data); } catch (e) {}
                    resolve({ status: res.statusCode, json: json, raw: data });
                });
            });
            req.setTimeout(10000, function() { req.abort(); });
            req.on("error", reject);
            req.end(body);
        });
    }

    // Build the message text. temp-alert payloads get a readable Korean message.
    function buildText(msg, prefix) {
        var p = msg.payload;
        var text;
        if (p && typeof p === "object" && p.state && p.temp !== undefined) {
            if (p.state === "alert") {
                text = "\uD83D\uDD25 \uC628\uB3C4 \uACBD\uBCF4: " + p.temp + "\u00B0C (\uAE30\uC900 " + p.threshold + "\u00B0C \uCD08\uACFC)";
            } else {
                text = "\u2705 \uC628\uB3C4 \uC815\uC0C1 \uBCF5\uADC0: " + p.temp + "\u00B0C (\uAE30\uC900 " + p.threshold + "\u00B0C)";
            }
        } else if (typeof p === "string") {
            text = p;
        } else {
            text = JSON.stringify(p);
        }
        return (prefix ? prefix + " " : "") + text;
    }

    function KakaoMemoNode(config) {
        RED.nodes.createNode(this, config);
        var node = this;
        var apiBase = config.apiBase || "https://kapi.kakao.com";
        var authBase = config.authBase || "https://kauth.kakao.com";
        var linkUrl = config.linkUrl || "https://developers.kakao.com";

        function send(token, text) {
            var template = { object_type: "text", text: text.substring(0, 200),
                link: { web_url: linkUrl, mobile_web_url: linkUrl } };
            var body = querystring.stringify({ template_object: JSON.stringify(template) });
            return request("POST", apiBase + "/v2/api/talk/memo/default/send", {
                "Authorization": "Bearer " + token,
                "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
                "Content-Length": Buffer.byteLength(body)
            }, body);
        }

        function refresh() {
            var c = node.credentials || {};
            if (!c.restApiKey || !c.refreshToken) { return Promise.reject(new Error("no refresh credentials")); }
            var body = querystring.stringify({ grant_type: "refresh_token", client_id: c.restApiKey, refresh_token: c.refreshToken });
            return request("POST", authBase + "/oauth/token", {
                "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
                "Content-Length": Buffer.byteLength(body)
            }, body).then(function(r) {
                if (r.status !== 200 || !r.json || !r.json.access_token) { throw new Error("token refresh failed: " + r.raw); }
                c.accessToken = r.json.access_token;
                if (r.json.refresh_token) { c.refreshToken = r.json.refresh_token; }
                return c.accessToken;
            });
        }

        node.on("input", function(msg, nodeSend, done) {
            var c = node.credentials || {};
            if (!c.accessToken) {
                node.status({ fill: "red", shape: "ring", text: "no access token" });
                var e = new Error("kakao-memo: access token is not configured");
                if (done) { done(e); } else { node.error(e, msg); }
                return;
            }
            var text = buildText(msg, config.prefix);
            send(c.accessToken, text).then(function(r) {
                if (r.status === 401) {
                    return refresh().then(function(t) { return send(t, text); });
                }
                return r;
            }).then(function(r) {
                if (r.status === 200 && r.json && r.json.result_code === 0) {
                    node.status({ fill: "green", shape: "dot", text: "sent" });
                    msg.kakao = { ok: true, text: text };
                    if (nodeSend) { nodeSend(msg); } else { node.send(msg); }
                    if (done) { done(); }
                } else {
                    throw new Error("Kakao API " + r.status + ": " + r.raw);
                }
            }).catch(function(err) {
                node.status({ fill: "red", shape: "dot", text: "send failed" });
                if (done) { done(err); } else { node.error(err, msg); }
            });
        });
    }
    RED.nodes.registerType("kakao-memo", KakaoMemoNode, {
        credentials: {
            accessToken: { type: "password" },
            restApiKey: { type: "password" },
            refreshToken: { type: "password" }
        }
    });
};
