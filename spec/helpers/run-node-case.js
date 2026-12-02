const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");

module.exports = function runNodeCase(program, marker, args = []) {
  const result = spawnSync(process.execPath, ["-e", program, ...args], {
    encoding: "utf8",
    windowsHide: true,
    timeout: 10000,
  });
  assert.equal(result.error, undefined, result.error?.message);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(result.stdout.includes(marker), result.stdout);
};
