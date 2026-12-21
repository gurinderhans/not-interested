// Puppeteer config: keep its test browsers inside this repo (.cache/,
// gitignored) instead of the shared ~/.cache/puppeteer, and download Firefox
// as well as Chrome. `npm install` fetches the exact versions this Puppeteer
// release expects; deleting .cache/ removes them.
const { join } = require("node:path");

module.exports = {
    cacheDirectory: join(__dirname, ".cache", "puppeteer"),
    chrome: { skipDownload: false },
    "chrome-headless-shell": { skipDownload: true },
    firefox: { skipDownload: false },
};
