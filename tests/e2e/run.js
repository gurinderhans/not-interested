// Runs the browser tests. Usage:
//   npm run test:e2e                     saved pages (tests/e2e/)
//   npm run test:live                    real youtube.com (tests/live/)
//   npm run test:e2e -- --headful        watch the browsers
//   npm run test:e2e -- --browser firefox
//   npm run test:live -- --url https://www.youtube.com/watch?v=...
//   npm run test:live -- --login         sign in again, without running tests
//
// The flags are passed to the tests as E2E_HEADFUL / E2E_BROWSERS /
// LIVE_URL (see browser.js and tests/live/), which can also be set directly,
// e.g. in CI.

const { parseArgs } = require("node:util");
const { spawnSync } = require("node:child_process");

let options;
try {
    ({ values: options } = parseArgs({
        options: {
            headful: { type: "boolean" },
            browser: { type: "string" },
            live: { type: "boolean" },
            url: { type: "string" },
            login: { type: "boolean" },
        },
    }));
} catch (err) {
    console.error(err.message);
    console.error(
        "Usage: npm run test:e2e -- [--headful] [--browser chrome|firefox]\n" +
            "       npm run test:live -- [--headful] [--browser chrome|firefox] [--url <watch page>] [--login]",
    );
    process.exit(2);
}

const env = { ...process.env };
if (options.headful) env.E2E_HEADFUL = "1";
if (options.browser) env.E2E_BROWSERS = options.browser;
if (options.url) env.LIVE_URL = options.url;

function runNode(args, extraEnv = {}) {
    return spawnSync(process.execPath, args, {
        stdio: "inherit",
        env: { ...env, ...extraEnv },
    }).status;
}

(async () => {
    if (options.login) process.exit(runNode(["tests/live/login.js"]) ?? 1);

    if (options.live) {
        // Sign in by hand first, for any browser without a working session.
        const { hasSignedInSession } = require("../live/profiles");
        const browsers = options.browser
            ? [options.browser]
            : ["chrome", "firefox"];
        for (const browserName of browsers) {
            process.stdout.write(`${browserName}: checking sign-in... `);
            if (await hasSignedInSession(browserName)) {
                console.log("signed in");
                continue;
            }
            console.log("not signed in");
            const status = runNode(["tests/live/login.js"], {
                E2E_BROWSERS: browserName,
            });
            if (status !== 0) process.exit(status ?? 1);
        }
    }

    const tests = options.live
        ? "tests/live/**/*.test.js"
        : "tests/e2e/**/*.test.js";
    process.exit(runNode(["--test", tests]) ?? 1);
})();
