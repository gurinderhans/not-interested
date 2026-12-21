// Signed-in browser profiles for the live tests, kept in the gitignored
// .cache/live-profile/<browser>/. Created by `npm run test:live -- --login`.

const fs = require("node:fs");
const path = require("node:path");

const PROFILES_DIR = path.join(__dirname, "../../.cache/live-profile");

function profileDir(browserName) {
    return path.join(PROFILES_DIR, browserName);
}

function hasProfile(browserName) {
    return fs.existsSync(profileDir(browserName));
}

// Waits for YouTube's top bar to show either the account avatar (signed in)
// or a "Sign in" link (signed out).
async function isSignedIn(page) {
    const avatar = "#avatar-btn";
    const signInLink = 'a[href*="accounts.google.com/ServiceLogin"]';
    const found = await page.waitForSelector(`${avatar}, ${signInLink}`, {
        timeout: 30_000,
    });
    return found.evaluate((el, sel) => el.matches(sel), avatar);
}

module.exports = { profileDir, hasProfile, isSignedIn };
