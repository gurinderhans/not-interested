// Button injection on the homepage, against a captured YouTube homepage
// (tests/e2e/pages/youtube-home-en.html).

const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setTimeout: sleep } = require("node:timers/promises");
const { BROWSERS, launchWithExtension, openYouTubeTab } = require("./browser");

// nah.js scans for tiles every 2s (see the setInterval in nah.js).
const SCAN_INTERVAL_MS = 2000;

// For each element nah.js adds buttons to, the text of the 👎 (btn-top) and
// ❌ (btn-bottom) buttons it contains.
function buttonsPerTile(page) {
    return page.evaluate(() =>
        [...document.querySelectorAll("yt-lockup-metadata-view-model")].map(
            (target) => ({
                top: [...target.querySelectorAll(".nah-btn.btn-top")].map(
                    (b) => b.textContent,
                ),
                bottom: [...target.querySelectorAll(".nah-btn.btn-bottom")].map(
                    (b) => b.textContent,
                ),
            }),
        ),
    );
}

for (const browserName of BROWSERS) {
    describe(`${browserName}: homepage`, () => {
        let browser;
        let page;
        before(async () => {
            browser = await launchWithExtension(browserName);
            page = await openYouTubeTab(browser, {
                "/": "youtube-home-en.html",
            });
            await page.goto("https://www.youtube.com/");
            await page.waitForSelector(".nah-btn", { timeout: 5000 });
        });
        after(async () => {
            await browser?.close();
        });

        test("every tile gets one 👎 and one ❌", async () => {
            const tiles = await buttonsPerTile(page);
            assert.ok(tiles.length > 0, "no tiles found in the page");
            for (const [i, tile] of tiles.entries()) {
                assert.deepEqual(
                    tile,
                    { top: ["👎"], bottom: ["❌"] },
                    `tile ${i}`,
                );
            }
        });

        test("re-scanning doesn't add duplicate buttons", async () => {
            await sleep(SCAN_INTERVAL_MS * 1.5);
            for (const [i, tile] of (await buttonsPerTile(page)).entries()) {
                assert.equal(tile.top.length, 1, `tile ${i} 👎 count`);
                assert.equal(tile.bottom.length, 1, `tile ${i} ❌ count`);
            }
        });
    });
}
