const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const context = {};
vm.runInNewContext(fs.readFileSync("smart-stop/smart_stop_model.js", "utf8"), context);
const m = context.SmartStopModel;
test("stopping distance and direction", () => {
  assert.equal(m.stoppingDistance(20, 100, 0.05), 3);
  assert.equal(m.directionalState(1, false, true, false), "stop");
  assert.equal(m.directionalState(-1, false, true, false), "allow");
  assert.equal(m.directionalState(-1, true, true, true), "fault");
  assert.equal(m.ema(200, 100, 0.5), 150);
});
