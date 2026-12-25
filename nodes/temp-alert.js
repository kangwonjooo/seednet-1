// temp-alert: raises an alert when a temperature crosses a threshold.
// Output 1: alert (state change normal -> alert, then repeated every cooldown seconds while still hot)
// Output 2: recovery (temperature fell to threshold - hysteresis or lower)
// ES5 style so it also runs on the old runtime pinned in package.json.
module.exports = function(RED) {
    "use strict";

    function TempAlertNode(config) {
        RED.nodes.createNode(this, config);
        var node = this;
        var threshold = Number(config.threshold);
        var hysteresis = Number(config.hysteresis) || 0;
        var cooldownMs = (Number(config.cooldown) || 0) * 1000;
        var property = config.property || "payload";
        var inAlert = false;
        var lastAlertAt = 0;

        node.on("input", function(msg, send, done) {
            send = send || function() { node.send.apply(node, arguments); };
            var raw = RED.util.getMessageProperty(msg, property);
            var temp = Number(raw);
            if (raw === undefined || raw === null || raw === "" || isNaN(temp)) {
                node.status({ fill: "red", shape: "ring", text: "invalid value" });
                if (done) { done("temp-alert: not a number: " + raw); } else { node.error("temp-alert: not a number: " + raw, msg); }
                return;
            }
            var now = Date.now();
            var out = { topic: "temperature/alert", temp: temp, threshold: threshold, ts: now };

            if (temp > threshold) {
                if (!inAlert || (cooldownMs > 0 && now - lastAlertAt >= cooldownMs)) {
                    inAlert = true;
                    lastAlertAt = now;
                    out.state = "alert";
                    msg.payload = out;
                    node.status({ fill: "red", shape: "dot", text: "ALERT " + temp });
                    send([msg, null]);
                } else {
                    node.status({ fill: "red", shape: "ring", text: "alert (suppressed) " + temp });
                }
            } else if (inAlert && temp <= threshold - hysteresis) {
                inAlert = false;
                out.state = "recovered";
                msg.payload = out;
                node.status({ fill: "green", shape: "dot", text: "ok " + temp });
                send([null, msg]);
            } else {
                node.status(inAlert ? { fill: "yellow", shape: "ring", text: "cooling " + temp }
                                    : { fill: "green", shape: "ring", text: "ok " + temp });
            }
            if (done) { done(); }
        });
    }
    RED.nodes.registerType("temp-alert", TempAlertNode);
};
