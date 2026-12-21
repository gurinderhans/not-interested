// Opens each test browser, without any automation, so you can sign in to the
// YouTube test account by hand. The session is saved in a profile under
// .cache/live-profile/ and reused by the signed-in live tests.
//
// Run with `npm run test:live -- --login` (add `--browser chrome` for one).
//
// The browsers are started directly rather than through Puppeteer: Google
// often refuses sign-in from browsers that report being automated.

const puppeteer = require("puppeteer");
const fs = require("node:fs");
const { spawn } = require("node:child_process");
const { BROWSERS } = require("../e2e/browser");
const { profileDir } = require("./profiles");

const SIGN_IN_URL =
    "https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fwww.youtube.com%2F";

// The exact binary Puppeteer uses, found by starting it once.
async function browserBinary(browserName) {
    const browser = await puppeteer.launch({ browser: browserName });
    const binary = browser.process().spawnfile;
    await browser.close();
    return binary;
}

function argsFor(browserName, dir) {
    if (browserName === "chrome") {
        return [
            `--user-data-dir=${dir}`,
            // The same keychain settings Puppeteer uses, so the test runs
            // can read the cookies saved here.
            "--use-mock-keychain",
            "--password-store=basic",
            "--no-first-run",
            "--no-default-browser-check",
            SIGN_IN_URL,
        ];
    }
    return ["-profile", dir, "-no-remote", SIGN_IN_URL];
}

(async () => {
    for (const browserName of BROWSERS) {
        const dir = profileDir(browserName);
        fs.mkdirSync(dir, { recursive: true });
        const binary = await browserBinary(browserName);
        console.log(
            `\n${browserName}: sign in to the YouTube test account, then quit the browser (⌘Q).`,
        );
        const child = spawn(binary, argsFor(browserName, dir), {
            stdio: "ignore",
        });
        await new Promise((resolve) => child.on("exit", resolve));
        console.log(`${browserName}: profile saved in ${dir}`);
    }
})();
