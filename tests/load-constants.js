// Loads LABELS and SUBSCRIPTION_LABELS from src/constants.js.
// constants.js is a content script with top-level consts and no exports,
// so evaluate it in a sandbox and read the consts back out.

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function loadConstants() {
    const file = path.join(__dirname, "../src/constants.js");
    const code = fs.readFileSync(file, "utf8");
    return new vm.Script(
        `${code}\n;({ LABELS, SUBSCRIPTION_LABELS })`,
    ).runInNewContext();
}

module.exports = { loadConstants };
