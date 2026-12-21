// Sanity checks for the menu label tables in src/constants.js.
// nah.js finds the right YouTube menu item by exact (case-insensitive) label
// match, so a missing, blank or padded label silently breaks that language.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// constants.js is a content script with top-level consts and no exports,
// so evaluate it in a sandbox and read the consts back out.
function loadConstants() {
    const file = path.join(__dirname, "../../src/constants.js");
    const code = fs.readFileSync(file, "utf8");
    return new vm.Script(
        `${code}\n;({ LABELS, SUBSCRIPTION_LABELS })`,
    ).runInNewContext();
}

const { LABELS, SUBSCRIPTION_LABELS } = loadConstants();

function assertUsableLabel(value, where) {
    assert.equal(typeof value, "string", `${where} is missing`);
    assert.notEqual(value.trim(), "", `${where} is blank`);
    assert.equal(value, value.trim(), `${where} has surrounding whitespace`);
}

test("every homepage language has nah and channel labels", () => {
    for (const [lang, labels] of Object.entries(LABELS)) {
        assertUsableLabel(labels.nah, `LABELS["${lang}"].nah`);
        assertUsableLabel(labels.channel, `LABELS["${lang}"].channel`);
    }
});

test("nah and channel labels differ within each language", () => {
    for (const [lang, { nah, channel }] of Object.entries(LABELS)) {
        assert.notEqual(
            nah.toLowerCase(),
            channel.toLowerCase(),
            `LABELS["${lang}"] uses the same label for both buttons`,
        );
    }
});

test("every subscriptions language has a nah label", () => {
    for (const [lang, labels] of Object.entries(SUBSCRIPTION_LABELS)) {
        assertUsableLabel(labels.nah, `SUBSCRIPTION_LABELS["${lang}"].nah`);
    }
});

test("both tables cover the same languages", () => {
    const home = Object.keys(LABELS).sort();
    const subs = Object.keys(SUBSCRIPTION_LABELS).sort();
    assert.deepEqual(
        home.filter((lang) => !subs.includes(lang)),
        [],
        "languages in LABELS but missing from SUBSCRIPTION_LABELS",
    );
    assert.deepEqual(
        subs.filter((lang) => !home.includes(lang)),
        [],
        "languages in SUBSCRIPTION_LABELS but missing from LABELS",
    );
});

// nah.js falls back from e.g. "en-US" to "en" when the full tag isn't listed.
test("both tables have the bare 'en' fallback", () => {
    assert.ok(LABELS.en, "LABELS.en is missing");
    assert.ok(SUBSCRIPTION_LABELS.en, "SUBSCRIPTION_LABELS.en is missing");
});
