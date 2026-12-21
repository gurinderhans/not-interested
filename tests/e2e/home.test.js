// Button injection on the homepage, against a captured YouTube homepage
// (tests/e2e/pages/youtube-home-en.html).

const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setTimeout: sleep } = require("node:timers/promises");
const { BROWSERS, launchWithExtension, openYouTubeTab } = require("./browser");

// nah.js scans for tiles every 2s (see the setInterval in nah.js).
const SCAN_INTERVAL_MS = 2000;

// Each extension button, and the menu item it should click.
const CLICK_CASES = [
    {
        button: "👎",
        selector: ".nah-btn.btn-top",
        menuItem: "Not interested",
    },
    {
        button: "❌",
        selector: ".nah-btn.btn-bottom",
        menuItem: "Don't recommend channel",
    },
];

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

        for (const { button, selector, menuItem } of CLICK_CASES) {
            describe(`clicking ${button}`, () => {
                let tab;
                let standIn;
                before(async () => {
                    // A fresh tab, so clicking doesn't affect other tests.
                    tab = await openYouTubeTab(browser, {
                        "/": "youtube-home-en.html",
                    });
                    await tab.goto("https://www.youtube.com/");
                    const nahButton = await tab.waitForSelector(selector, {
                        timeout: 5000,
                    });
                    // Click via the DOM rather than the mouse: captured pages
                    // have no YouTube CSS, so the absolutely positioned
                    // buttons of different tiles overlap and a mouse click
                    // would hit the wrong one.
                    await nahButton.evaluate((el) => el.click());

                    // nah.js opens the ⋮ menu, waits for it, then clicks the
                    // item.
                    await tab.waitForFunction(
                        () => window.__standIn.clicks.length > 0,
                        { timeout: 5000 },
                    );
                    standIn = await tab.evaluate(() => window.__standIn);
                });
                after(async () => {
                    await tab?.close();
                });

                test(`opens the ⋮ menu and clicks '${menuItem}'`, () => {
                    assert.equal(standIn.menuOpens, 1);
                    assert.deepEqual(
                        standIn.clicks.map((click) => click.label),
                        [menuItem],
                    );
                });

                test("keeps the menu hidden while clicking it", () => {
                    assert.equal(standIn.clicks[0].popupHidden, true);
                });

                test("un-hides the popup container afterwards", async () => {
                    await tab.waitForFunction(
                        () =>
                            !document
                                .querySelector("ytd-popup-container")
                                .classList.contains("hide-popup"),
                        { timeout: 5000 },
                    );
                });
            });
        }
    });
}
