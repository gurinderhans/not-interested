// Live smoke test against real youtube.com, logged out. Not part of
// test:e2e or CI checks on PRs: it depends on the network and on whatever
// YouTube serves today. Run it with `npm run test:live`.
//
// A failure here, while test:e2e passes, usually means YouTube changed its
// page: capture the page again (scripts/capture-page.js), then fix nah.js.
//
// Logged out, YouTube's ⋮ menu has no "Not interested" or "Don't recommend
// channel" (those need a signed-in account), so this only checks that the
// buttons appear and that a real click on ⋮ opens the menu where nah.js looks
// for it. The menu labels are checked by the logged-in live test.

const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { BROWSERS, launchWithExtension } = require("../e2e/browser");

// YouTube's first video: public since 2005 and unlikely to disappear.
const WATCH_URL =
    process.env.LIVE_URL ?? "https://www.youtube.com/watch?v=jNQXAC9IVRw";
const TIMEOUT_MS = 30_000;
const MENU_BUTTON_SELECTOR = ".ytLockupMetadataViewModelMenuButton button";

for (const browserName of BROWSERS) {
    describe(`${browserName}: live watch page (logged out)`, () => {
        let browser;
        let page;
        before(async () => {
            browser = await launchWithExtension(browserName);
            page = await browser.newPage();
            await page.goto(WATCH_URL, { waitUntil: "domcontentloaded" });

            const { hostname } = new URL(page.url());
            if (hostname !== "www.youtube.com") {
                throw new Error(
                    `Redirected to ${page.url()} (consent or sign-in screen?). The live test doesn't handle this yet.`,
                );
            }
        });
        after(async () => {
            await browser?.close();
        });

        test("adds 👎 and ❌ to sidebar tiles", async () => {
            await page.waitForSelector(".nah-btn.btn-top", {
                timeout: TIMEOUT_MS,
            });
            const counts = await page.evaluate(() => ({
                tiles: document.querySelectorAll(
                    "yt-lockup-metadata-view-model",
                ).length,
                top: document.querySelectorAll(".nah-btn.btn-top").length,
                bottom: document.querySelectorAll(".nah-btn.btn-bottom").length,
            }));
            assert.ok(counts.tiles > 0, "no tiles found");
            assert.equal(counts.top, counts.tiles, "tiles without a 👎");
            // Mix tiles get no ❌, so there can be fewer ❌ than tiles.
            assert.ok(counts.bottom > 0, "no ❌ buttons at all");
        });

        test("a real click on ⋮ opens the menu where nah.js looks for it", async () => {
            // A tile with a ❌, so not a mix. Uses nah.js's ⋮ selector.
            const menuButton = await page.evaluateHandle((selector) => {
                const tile = [
                    ...document.querySelectorAll(
                        "yt-lockup-metadata-view-model",
                    ),
                ].find((el) => el.querySelector(".nah-btn.btn-bottom"));
                return tile?.querySelector(selector);
            }, MENU_BUTTON_SELECTOR);
            assert.ok(
                await menuButton.evaluate((el) => !!el),
                `no ⋮ button matching "${MENU_BUTTON_SELECTOR}"`,
            );
            await menuButton.evaluate((el) =>
                el.scrollIntoView({ block: "center" }),
            );
            await menuButton.click();

            // The same lookup as tryFindAndClick in nah.js.
            const menuSelector =
                "ytd-popup-container tp-yt-iron-dropdown:last-of-type yt-list-view-model";
            await page.waitForSelector(menuSelector, {
                visible: true,
                timeout: TIMEOUT_MS,
            });
            const items = await page.$eval(menuSelector, (menu) =>
                [...menu.children].map((item) => item.textContent.trim()),
            );
            await page.keyboard.press("Escape");
            assert.ok(items.length > 0, "the ⋮ menu has no items");
        });
    });
}
