# CLAUDE.md

## Project

"Nah" is a browser extension (Firefox and Chrome, Manifest V3) that adds one-click 👎 "Not interested" and ❌ "Don't recommend channel" buttons to YouTube video tiles. It is plain JavaScript with no build step and no framework.

- `src/manifest.json`: the extension manifest. The content scripts are `constants.js` and `nah.js` on `https://*.youtube.com/*`.
- `src/nah.js`: the content script. Every 2s it scans for video tiles, adds buttons, and on click opens YouTube's ⋮ menu and clicks the matching item by its translated label.
- `src/constants.js`: `LABELS` (homepage and sidebar) and `SUBSCRIPTION_LABELS` (subscriptions feed), keyed by YouTube's `<html lang>`.
- `src/options.html` / `src/options.js`: settings saved to `storage.sync` (`fontSize`, `isDebuggingEnabled`, `shouldHideNahButton`, `shouldHideChannelButton`, `nahButtonLabel`, `channelButtonLabel`, `isTouchscreenEnabled`).
- `src/touchscreen.js`, `src/page-bridge.js`: experimental touchscreen click support.
- `scripts/scrape-labels.js`: paste into the browser console on YouTube, with YouTube's language set to the one you're adding. It prints the `LABELS` entry (or the `SUBSCRIPTION_LABELS` entry, on `/feed/subscriptions`) to add to `constants.js`.
- `scripts/capture-page.js`: paste into the browser console on a YouTube page (home, watch or subscriptions) to download it as an offline test page for `tests/e2e/pages/`. It keeps a few tiles and the first tile's ⋮ menu, and replaces tile text, links and IDs with placeholders. Commit captured pages exactly as downloaded: `.prettierignore` excludes them, because reformatting changes the text `nah.js` matches on.

## Commands

- `./debug.sh`: run the extension in Firefox with `web-ext run --devtools`.
- `./build.sh <version>`: zip the extension into `dist/nah-<version>.zip`.
- `npm test`: every offline check, in order, stopping at the first failure: `format:check`, `lint`, `test:unit`, `test:packaging`, `test:e2e`. Run it before committing. It's what CI runs on PRs. (`test:live` isn't included, because it needs the network.)
- `npm run lint`: `web-ext lint` (the add-on store's validator) on `src/`. Warnings fail the run.
- `npm run format` / `npm run format:check`: Prettier on `src/`, `tests/` and `scripts/`, using the root `.prettierrc` (4-space indent).
- `npm run test:unit`: unit tests in `tests/unit/`, using Node's built-in test runner.
- `npm run test:packaging`: runs `build.sh` and checks the zip has every file the manifest and options page need (`tests/packaging.test.js`).
- `npm run test:e2e`: end-to-end tests in `tests/e2e/`, in Chrome and Firefox via Puppeteer. Saved pages from `tests/e2e/pages/` are served for youtube.com requests, and all other network requests are blocked. Headless by default. `npm run test:e2e -- --headful` opens real browser windows, and `-- --browser firefox` (or `chrome`) runs one browser. In CI, use the `E2E_HEADFUL=1` / `E2E_BROWSERS=firefox` environment variables instead. `npm install` downloads the test browsers into `.cache/puppeteer/` (see `.puppeteerrc.cjs`).
- `npm run test:live`: live smoke tests in `tests/live/` against real youtube.com, in Chrome and Firefox. It first checks each browser's saved sign-in to the test account, and opens the manual sign-in for any browser that has none or an expired one (see `--login` below). Then it runs the tests. The logged-out test loads a watch page (`-- --url <watch page>` to pick a different one; the default is YouTube's first video), checks that 👎/❌ are added to sidebar tiles, and checks that a real click on ⋮ opens the menu where `nah.js` looks for it. It needs the network, so it's not part of `test:e2e` or PR checks. Takes the same `--headful` / `--browser` flags. If it fails while `test:e2e` passes, YouTube probably changed its page.
- `npm run test:live -- --login`: opens each test browser, without automation, so you can sign in to the YouTube **test account** by hand. Then quit the browser. The session is saved in `.cache/live-profile/<browser>/` (gitignored, no password stored). Afterwards, `npm run test:live` also runs `tests/live/signed-in.test.js`, which checks that the ⋮ menu has the labels `nah.js` matches, and that a real click on 👎 on the homepage makes YouTube remove the video. That marks one video "Not interested" on the test account on each run. Browsers with no profile or an expired session are skipped with a hint to sign in again.

## Working agreement

- Work in **slices**. Each slice is one small commit that Liam can read and understand on its own.
- After each slice, stop and let Liam review. **Liam commits**, unless they say otherwise. Don't commit or push.
- Keep slices focused. Any unrelated fix or refactor gets its own slice.
- Don't fix out-of-scope issues you notice. Mention them and list them under "Known issues".

## Testing strategy

YouTube changing its page structure is the main way this extension breaks, much more often than bugs in our own code. So testing is split by what each kind of test protects against:

1. **Static checks (every PR)**: `prettier --check`, `web-ext lint` (the add-on store's validation), and a packaging check that every file the manifest refers to is in the built zip.
2. **Unit tests (every PR, minimal)**: only where they are cheap. For example, check that the label tables are complete: every language has non-empty labels, and both tables cover the same languages. The content script is one wrapped function that mostly manipulates the page, so don't restructure it just to unit test it.
3. **End-to-end tests against saved YouTube pages (every PR, the main safety net)**: Puppeteer installs the real `src/` into both Chrome and Firefox and serves saved YouTube HTML for `youtube.com` requests. YouTube's menu is built by its own JavaScript, so each saved page includes a small stand-in that inserts the captured menu HTML when ⋮ is clicked. Tests cover button injection, 👎/❌ clicks choosing the right menu item, mix tiles getting no ❌, the subscriptions feed, several languages, and the settings. They run with no network access and give the same result every time. Every test runs in both browsers. Puppeteer is used rather than Playwright because Playwright can't load Firefox extensions.
4. **Live YouTube check (run by hand, never blocks a PR)**: `npm run test:live` against real youtube.com, to spot YouTube changes the saved pages can't. Logged out, YouTube's ⋮ menu has no "Not interested" or "Don't recommend channel" (they need a signed-in account), so the logged-out test only checks that buttons are added and the menu opens. The signed-in run (test account, signed in once with `--login`) checks the menu labels and makes a real 👎 click on the homepage. Running it on a schedule in CI comes later. It is expected to be flaky (consent screens, bot checks), and it must not click "Not interested" on a real account.

**CI:** `.github/workflows/test.yml` runs `npm test` on every pull request and on pushes to `master` (Ubuntu, Node 22, with the test browsers cached). The live tests aren't run in CI.

When YouTube changes its page, update the saved pages (re-capture them) along with the code fix, so the tests reflect the new structure.

## Known issues (out of scope for now)

- **Touchscreen mode is broken**: `nah.js` calls `ensureBridge()`, which is defined in `touchscreen.js`, but `touchscreen.js` isn't in the manifest's `content_scripts`. Also, `build.sh` leaves out `touchscreen.js` and `page-bridge.js`.
