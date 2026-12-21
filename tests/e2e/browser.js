// Shared setup for the end-to-end tests.
//
// Launches Chrome or Firefox (via Puppeteer) with the unpacked extension from
// src/ installed. Requests to youtube.com are answered with saved pages from
// tests/e2e/pages/, and every other request is blocked, so the tests never
// touch the network. Each served page also gets youtube-stand-in.js, which
// fakes the bits of YouTube's own JavaScript that nah.js relies on.

const puppeteer = require("puppeteer");
const fs = require("node:fs");
const path = require("node:path");

const EXTENSION_PATH = path.join(__dirname, "../../src");
const PAGES_DIR = path.join(__dirname, "pages");
const STAND_IN_SCRIPT = fs.readFileSync(
    path.join(__dirname, "youtube-stand-in.js"),
    "utf8",
);

// Which browsers to run, e.g. E2E_BROWSERS=firefox (default: both).
const BROWSERS = (process.env.E2E_BROWSERS ?? "chrome,firefox")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);

// E2E_HEADFUL=1 opens real windows and slows each action down so you can
// follow along. Headless is the default.
const HEADFUL = process.env.E2E_HEADFUL === "1";

// userDataDir: a browser profile to reuse, e.g. a signed-in one for the live
// tests. Omit it for a fresh, throwaway profile.
async function launchWithExtension(browserName, { userDataDir } = {}) {
    const browser = await puppeteer.launch({
        browser: browserName,
        userDataDir,
        headless: !HEADFUL,
        slowMo: HEADFUL ? 100 : 0,
        // Both are needed for installExtension() in Chrome.
        enableExtensions: true,
        pipe: true,
        // Mute audio (the live tests open a real, autoplaying watch page).
        args: browserName === "chrome" ? ["--mute-audio"] : [],
        extraPrefsFirefox: { "media.volume_scale": "0.0" },
    });
    await browser.installExtension(EXTENSION_PATH);
    return browser;
}

// Opens a new tab that serves saved pages for youtube.com paths, e.g.
//   const page = await openYouTubeTab(browser, { "/": "blank.html" });
//   await page.goto("https://www.youtube.com/");
async function openYouTubeTab(browser, routes) {
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on("request", (request) => {
        const url = new URL(request.url());
        const file = url.hostname === "www.youtube.com" && routes[url.pathname];
        if (!file) return request.abort();
        const html = fs.readFileSync(path.join(PAGES_DIR, file), "utf8");
        return request.respond({
            status: 200,
            contentType: "text/html; charset=utf-8",
            // A function, so "$" in the script isn't treated as a pattern.
            body: html.replace(
                "</body>",
                () => `<script>${STAND_IN_SCRIPT}</script></body>`,
            ),
        });
    });
    return page;
}

module.exports = { BROWSERS, launchWithExtension, openYouTubeTab };
