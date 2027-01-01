const assert = require('assert');
let passed = 0;
let failed = 0;

function check(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      passed++;
      console.log(`  PASS  ${name}`);
    })
    .catch((e) => {
      failed++;
      console.log(`  FAIL  ${name}\n        ${e.message.split('\n').join('\n        ')}`);
    });
}

function summary() {
  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed) process.exitCode = 1;
}

module.exports = { assert, check, summary };
