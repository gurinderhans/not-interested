// Live smoke test against real youtube.com, signed in to the test account
// (see login.js). Run with `npm run test:live`; browsers without a saved
// profile, or whose session has expired, are skipped with instructions.
//
// Checks the parts the logged-out test can't:
// - YouTube's ⋮ menu has the "Not interested" and "Don't recommend channel"
//   labels nah.js matches, for the page's language.
// - A real mouse click on 👎 on the homepage makes YouTube remove the video.
//   This marks a video "Not interested" on the test account on every run.

const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { BROWSERS, launchWithExtension } = require("../e2e/browser");
const { loadConstants } = require("../load-constants");
const { profileDir, hasProfile, isSignedIn } = require("./profiles");

const WATCH_URL =
    process.env.LIVE_URL ?? "https://www.youtube.com/watch?v=jNQXAC9IVRw";
const TIMEOUT_MS = 30_000;
const MENU_BUTTON_SELECTOR = ".ytLockupMetadataViewModelMenuButton button";
const LOGIN_HINT = "run `npm run test:live -- --login` to sign in";

const { LABELS } = loadConstants();

// Looks up labels the way nah.js does: the full tag, then the base language.
function labelsFor(lang) {
    return LABELS[lang] ?? LABELS[lang.split("-")[0]];
}

for (const browserName of BROWSERS) {
    describe(`${browserName}: live (signed in)`, () => {
        if (!hasProfile(browserName)) {
            test(`skipped: no signed-in profile, ${LOGIN_HINT}`, {
                skip: true,
            });
            return;
        }

        let browser;
        let page;
        let signedIn;
        before(async () => {
            browser = await launchWithExtension(browserName, {
                userDataDir: profileDir(browserName),
            });
            page = await browser.newPage();
            await page.goto(WATCH_URL, { waitUntil: "domcontentloaded" });
            signedIn = await isSignedIn(page);
        });
        after(async () => {
            await browser?.close();
        });

        test("watch page: ⋮ menu has the labels nah.js matches", async (t) => {
            if (!signedIn) {
                t.skip(`the saved session has expired, ${LOGIN_HINT}`);
                return;
            }
            const lang = await page.evaluate(
                () => document.documentElement.lang,
            );
            const expected = labelsFor(lang);
            assert.ok(expected, `no LABELS entry for page language "${lang}"`);

            // A real mouse click, on a tile with a ❌ (so not a mix).
            await page.waitForSelector(".nah-btn.btn-bottom", {
                timeout: TIMEOUT_MS,
            });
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

            const lowered = items.map((item) => item.toLowerCase());
            for (const key of ["nah", "channel"]) {
                assert.ok(
                    lowered.includes(expected[key].toLowerCase()),
                    `menu has no "${expected[key]}" (${lang}). Menu items: ${JSON.stringify(items)}`,
                );
            }
        });

        test("homepage: a real click on 👎 removes the video", async (t) => {
            if (!signedIn) {
                t.skip(`the saved session has expired, ${LOGIN_HINT}`);
                return;
            }
            const home = await browser.newPage();
            try {
                await home.goto("https://www.youtube.com/", {
                    waitUntil: "domcontentloaded",
                });
                await home.waitForSelector(
                    "ytd-rich-item-renderer .nah-btn.btn-top",
                    { timeout: TIMEOUT_MS },
                );

                // The first homepage tile with a 👎, and its title, to
                // recognise when YouTube has replaced it.
                const tile = await home.evaluateHandle(() =>
                    document
                        .querySelector(
                            "ytd-rich-item-renderer .nah-btn.btn-top",
                        )
                        .closest("ytd-rich-item-renderer"),
                );
                const title = await tile.evaluate(
                    (el) => el.querySelector("h3")?.textContent.trim() ?? "",
                );
                assert.ok(title, "the tile has no title to check against");

                const nahButton = await tile.$(".nah-btn.btn-top");
                await nahButton.evaluate((el) =>
                    el.scrollIntoView({ block: "center" }),
                );
                // A real mouse click: fails if something covers the button.
                await nahButton.click();

                // YouTube swaps the tile for a "Video removed" notice (in the
                // page's language), so wait for the title to disappear.
                await home.waitForFunction(
                    (el, oldTitle) =>
                        !el.isConnected || !el.textContent.includes(oldTitle),
                    { timeout: TIMEOUT_MS },
                    tile,
                    title,
                );
                // And nah.js un-hides the popup container afterwards.
                await home.waitForFunction(
                    () =>
                        !document
                            .querySelector("ytd-popup-container")
                            ?.classList.contains("hide-popup"),
                    { timeout: TIMEOUT_MS },
                );
            } finally {
                await home.close();
            }
        });
    });
}
