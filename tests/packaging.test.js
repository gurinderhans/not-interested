// Builds the extension with build.sh and checks the zip contains every file
// the extension needs at runtime. build.sh lists files by hand, so a new file
// added to the manifest but not to build.sh would ship broken.

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const SRC = path.join(ROOT, "src");
const BUILD_VERSION = `packaging-check-${process.pid}`;
const ZIP_PATH = path.join(ROOT, "dist", `nah-${BUILD_VERSION}.zip`);

// Files the manifest refers to that build.sh deliberately leaves out.
const KNOWN_MISSING = [
    // TODO: page-bridge.js belongs to the experimental touchscreen support,
    // which is barely used and may be removed rather than fixed. Either add
    // it to build.sh or remove it from the manifest (along with
    // touchscreen.js), then delete this entry.
    "page-bridge.js",
];

// Every file the extension loads, worked out from the manifest and the
// pages it points to.
function requiredFiles() {
    const manifest = JSON.parse(
        fs.readFileSync(path.join(SRC, "manifest.json"), "utf8"),
    );
    const files = new Set(["manifest.json"]);

    for (const script of manifest.content_scripts ?? []) {
        for (const file of [...(script.js ?? []), ...(script.css ?? [])]) {
            files.add(file);
        }
    }
    for (const entry of manifest.web_accessible_resources ?? []) {
        for (const file of entry.resources ?? []) files.add(file);
    }
    for (const file of Object.values(manifest.icons ?? {})) files.add(file);

    const optionsPage = manifest.options_ui?.page;
    if (optionsPage) {
        files.add(optionsPage);
        const html = fs.readFileSync(path.join(SRC, optionsPage), "utf8");
        for (const [, src] of html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)) {
            files.add(src);
        }
    }

    return [...files].sort();
}

let zipContents;

before(() => {
    fs.rmSync(ZIP_PATH, { force: true }); // zip appends to an existing file
    execFileSync("bash", ["build.sh", BUILD_VERSION], {
        cwd: ROOT,
        stdio: "pipe",
    });
    zipContents = execFileSync("unzip", ["-Z1", ZIP_PATH], { encoding: "utf8" })
        .split("\n")
        .filter(Boolean);
});

after(() => {
    fs.rmSync(ZIP_PATH, { force: true });
});

test("built zip contains every file the extension needs", () => {
    const missing = requiredFiles().filter(
        (file) => !zipContents.includes(file) && !KNOWN_MISSING.includes(file),
    );
    assert.deepEqual(missing, [], "files missing from the build.sh zip");
});

test("known-missing files are still missing (remove fixed ones from the list)", () => {
    const nowPresent = KNOWN_MISSING.filter((file) =>
        zipContents.includes(file),
    );
    assert.deepEqual(nowPresent, [], "these are in the zip now");
});
