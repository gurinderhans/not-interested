// Runs the browser tests. Usage:
//   npm run test:e2e                     saved pages (tests/e2e/)
//   npm run test:live                    real youtube.com (tests/live/)
//   npm run test:e2e -- --headful        watch the browsers
//   npm run test:e2e -- --browser firefox
//   npm run test:live -- --url https://www.youtube.com/watch?v=...
//   npm run test:live -- --login         sign in for the signed-in live tests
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

const args = options.login
    ? ["tests/live/login.js"]
    : [
          "--test",
          options.live ? "tests/live/**/*.test.js" : "tests/e2e/**/*.test.js",
      ];
const result = spawnSync(process.execPath, args, { stdio: "inherit", env });
process.exit(result.status ?? 1);
