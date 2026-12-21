// Shared setup for the end-to-end tests.
//
// Launches Chrome or Firefox (via Puppeteer) with the unpacked extension from
// src/ installed. Requests to youtube.com are answered with saved pages from
// tests/e2e/pages/, and every other request is blocked, so the tests never
// touch the network.

const puppeteer = require("puppeteer");
const fs = require("node:fs");
const path = require("node:path");

const EXTENSION_PATH = path.join(__dirname, "../../src");
const PAGES_DIR = path.join(__dirname, "pages");

// Which browsers to run, e.g. E2E_BROWSERS=firefox (default: both).
const BROWSERS = (process.env.E2E_BROWSERS ?? "chrome,firefox")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);

// E2E_HEADFUL=1 opens real windows and slows each action down so you can
// follow along. Headless is the default.
const HEADFUL = process.env.E2E_HEADFUL === "1";

async function launchWithExtension(browserName) {
    const browser = await puppeteer.launch({
        browser: browserName,
        headless: !HEADFUL,
        slowMo: HEADFUL ? 100 : 0,
        // Both are needed for installExtension() in Chrome.
        enableExtensions: true,
        pipe: true,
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
        return request.respond({
            status: 200,
            contentType: "text/html; charset=utf-8",
            body: fs.readFileSync(path.join(PAGES_DIR, file)),
        });
    });
    return page;
}

module.exports = { BROWSERS, launchWithExtension, openYouTubeTab };
