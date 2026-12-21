// Runs the end-to-end tests. Usage:
//   npm run test:e2e
//   npm run test:e2e -- --headful                  watch the browsers
//   npm run test:e2e -- --browser firefox          one browser only
//
// The flags are passed to the tests as E2E_HEADFUL / E2E_BROWSERS
// (see browser.js), which can also be set directly, e.g. in CI.

const { parseArgs } = require("node:util");
const { spawnSync } = require("node:child_process");

let options;
try {
    ({ values: options } = parseArgs({
        options: {
            headful: { type: "boolean" },
            browser: { type: "string" },
        },
    }));
} catch (err) {
    console.error(err.message);
    console.error(
        "Usage: npm run test:e2e -- [--headful] [--browser chrome|firefox]",
    );
    process.exit(2);
}

const env = { ...process.env };
if (options.headful) env.E2E_HEADFUL = "1";
if (options.browser) env.E2E_BROWSERS = options.browser;

const result = spawnSync(
    process.execPath,
    ["--test", "tests/e2e/**/*.test.js"],
    { stdio: "inherit", env },
);
process.exit(result.status ?? 1);
