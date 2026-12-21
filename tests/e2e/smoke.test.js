// Proves the plumbing works in each browser: the extension installs, and its
// content script runs on a saved page served at a youtube.com URL.

const { describe, test, before, after } = require("node:test");
const { BROWSERS, launchWithExtension, openYouTubeTab } = require("./browser");

for (const browserName of BROWSERS) {
    describe(browserName, () => {
        let browser;
        before(async () => {
            browser = await launchWithExtension(browserName);
        });
        after(async () => {
            await browser?.close();
        });

        test("content script runs on youtube.com", async () => {
            const page = await openYouTubeTab(browser, { "/": "blank.html" });
            await page.goto("https://www.youtube.com/");

            // nah.js adds a <style> element with its button styles at startup.
            await page.waitForFunction(
                () =>
                    [...document.querySelectorAll("style")].some((el) =>
                        el.textContent.includes(".nah-btn"),
                    ),
                { timeout: 5000 },
            );
        });
    });
}
