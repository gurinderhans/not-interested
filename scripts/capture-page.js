// Captures a YouTube page as a small, offline test page for tests/e2e/pages/.
//
// Paste into the browser console on youtube.com: the homepage, a watch page
// (for the sidebar), or /feed/subscriptions. It saves a few video tiles (plus
// a mix tile, if one is on the page; ads are skipped) and one tile's ⋮ menu, then
// downloads them as youtube-<page>-<lang>.html.
//
// The saved page has no YouTube scripts, styles or images. Titles, channel
// names, links and video IDs in the tiles are replaced with placeholders, so
// your recommendations don't end up in the repo. Menu labels are kept as-is,
// because nah.js matches on them.

(async () => {
    const MAX_TILES = 4;

    // Outermost tile elements nah.js works with (see addNahBtns in nah.js).
    const TILE_SELECTOR = "yt-lockup-view-model, ytd-rich-grid-media";
    // The elements nah.js adds its buttons to. Tiles without one (e.g. ads)
    // are skipped, just as nah.js skips them.
    const BUTTON_TARGET_SELECTOR = "yt-lockup-metadata-view-model, #details";
    const MENU_BUTTON_SELECTOR =
        ".ytLockupMetadataViewModelMenuButton button, #menu #button";
    const isMixTile = (tile) =>
        tile.querySelector('[class*="content-id-RD"]') != null ||
        tile.matches('[class*="content-id-RD"]');

    const allTiles = [...document.querySelectorAll(TILE_SELECTOR)].filter(
        (tile) =>
            !tile.parentElement.closest(TILE_SELECTOR) &&
            tile.querySelector(BUTTON_TARGET_SELECTOR),
    );
    if (allTiles.length === 0) {
        console.error("No video tiles found. Wait for the page to load.");
        return;
    }
    const tiles = allTiles.slice(0, MAX_TILES);
    const mix = allTiles.find(isMixTile);
    if (mix && !tiles.includes(mix)) tiles.push(mix);

    // Open the ⋮ menu of the first tile that has one, and wait for YouTube
    // to render it.
    const menuButton = tiles
        .map((tile) => tile.querySelector(MENU_BUTTON_SELECTOR))
        .find(Boolean);
    if (!menuButton) {
        console.error(
            `No ⋮ menu button found in ${tiles.length} tiles (looked for "${MENU_BUTTON_SELECTOR}").`,
        );
        return;
    }
    menuButton.click();
    const dropdown = await new Promise((resolve, reject) => {
        const deadline = Date.now() + 5000;
        const timer = setInterval(() => {
            const found = document.querySelector(
                "ytd-popup-container tp-yt-iron-dropdown:last-of-type",
            );
            if (
                found?.querySelector(
                    "yt-list-view-model, ytd-menu-popup-renderer #items",
                )
            ) {
                clearInterval(timer);
                resolve(found);
            } else if (Date.now() > deadline) {
                clearInterval(timer);
                reject(new Error("Timed out waiting for the ⋮ menu."));
            }
        }, 50);
    });
    const menuClone = clean(dropdown.cloneNode(true));
    document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );

    const tileClones = tiles.map((tile) =>
        anonymize(clean(tile.cloneNode(true))),
    );

    // Removes things the test page doesn't need. Works on detached clones
    // only: YouTube blocks innerHTML assignment (Trusted Types).
    function clean(root) {
        root.querySelectorAll(
            "script, style, link, iframe, img, .nah-btn",
        ).forEach((el) => el.remove());
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_COMMENT);
        const comments = [];
        while (walker.nextNode()) comments.push(walker.currentNode);
        comments.forEach((comment) => comment.remove());
        for (const el of [root, ...root.querySelectorAll("*")]) {
            for (const attr of ["src", "srcset", "style"]) {
                el.removeAttribute(attr);
            }
        }
        return root;
    }

    // Replaces personal details (what YouTube recommended to you) with
    // placeholders, keeping the structure nah.js depends on.
    function anonymize(root) {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (node.textContent.trim()) node.textContent = "Placeholder";
        }
        for (const el of [root, ...root.querySelectorAll("*")]) {
            for (const attr of ["aria-label", "title", "alt"]) {
                if (el.hasAttribute(attr)) el.setAttribute(attr, "Placeholder");
            }
            const href = el.getAttribute("href");
            if (href) {
                el.setAttribute(
                    "href",
                    href.startsWith("/watch")
                        ? "/watch?v=VIDEO_ID"
                        : href.startsWith("/@")
                          ? "/@channel"
                          : "/",
                );
            }
            // content-id-<video or playlist id>. Keep the RD prefix, which
            // marks a mix.
            for (const cls of [...el.classList]) {
                if (cls.startsWith("content-id-")) {
                    el.classList.replace(
                        cls,
                        cls.startsWith("content-id-RD")
                            ? "content-id-RDMIX_ID"
                            : "content-id-VIDEO_ID",
                    );
                }
            }
        }
        return root;
    }

    const { pathname } = window.location;
    const pageName =
        pathname === "/"
            ? "home"
            : pathname === "/watch"
              ? "watch"
              : pathname === "/feed/subscriptions"
                ? "subscriptions"
                : pathname.replace(/\W+/g, "-").replace(/^-|-$/g, "");
    const lang = document.documentElement.lang;
    const date = new Date().toISOString().slice(0, 10);

    const html = `<!doctype html>
<!--
    Captured from youtube.com${pathname} (${lang}) on ${date} by
    scripts/capture-page.js. Tile text, links and IDs are placeholders.
    #captured-menu holds the ⋮ menu YouTube showed for one of the tiles.
-->
<html lang="${lang}">
    <head>
        <meta charset="utf-8" />
        <title>YouTube</title>
    </head>
    <body>
        <div id="captured-tiles">
${tileClones.map((tile) => tile.outerHTML).join("\n")}
        </div>
        <ytd-popup-container></ytd-popup-container>
        <ytd-video-preview></ytd-video-preview>
        <template id="captured-menu">
${menuClone.outerHTML}
        </template>
    </body>
</html>
`;

    const fileName = `youtube-${pageName}-${lang}.html`;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    link.download = fileName;
    link.click();
    console.log(
        `Saved ${fileName}: ${tiles.length} tiles${mix ? " (including a mix)" : ""}, ${html.length} characters.`,
    );
})();
