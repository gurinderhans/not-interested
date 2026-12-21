// This script can be run in the console to scrape the "Not interested" and "Don't recommend channel" labels from youtube

(async () => {
    const SVG_PATHS = {
        nah: "M12 1C5.925 1 1 5.925 1 12s4.925 11 11 11 11-4.925 11-11S18.075 1 12 1Zm0 2a9 9 0 018.246 12.605L4.755 6.661A8.99 8.99 0 0112 3ZM3.754 8.393l15.491 8.944A9 9 0 013.754 8.393Z",
        channel:
            "M12 1C5.925 1 1 5.925 1 12s4.925 11 11 11 11-4.925 11-11S18.075 1 12 1Zm0 2a9 9 0 110 18.001A9 9 0 0112 3Zm4 8H8a1 1 0 000 2h8a1 1 0 000-2Z",
    };

    const isSubscriptions = window.location.pathname === "/feed/subscriptions";

    const menuBtn = document.querySelector(
        ".ytLockupMetadataViewModelMenuButton button",
    );
    if (!menuBtn) {
        console.error(
            "No menu button found — make sure videos are loaded on the page.",
        );
        return;
    }
    menuBtn.click();

    function findLabelByPath(root, path) {
        for (const p of root.querySelectorAll("path")) {
            if (p.getAttribute("d") === path) {
                const item = p.closest(
                    "yt-list-item-view-model, ytd-menu-service-item-renderer",
                );
                return item?.textContent.trim() ?? null;
            }
        }
        return null;
    }

    const result = await new Promise((resolve, reject) => {
        const deadline = Date.now() + 5000;
        const timer = setInterval(() => {
            const dropdown = document.querySelector(
                "ytd-popup-container tp-yt-iron-dropdown:last-of-type",
            );
            const popupNode = dropdown?.querySelector(
                "yt-list-view-model, ytd-menu-popup-renderer #items",
            );
            if (!popupNode) return;

            const nah = findLabelByPath(popupNode, SVG_PATHS.nah);
            const channel = isSubscriptions
                ? null
                : findLabelByPath(popupNode, SVG_PATHS.channel);

            const done = isSubscriptions ? nah : nah && channel;
            if (done) {
                clearInterval(timer);
                resolve({ nah, channel });
            } else if (Date.now() > deadline) {
                clearInterval(timer);
                reject(
                    new Error(
                        `Timed out. Found so far: nah=${nah}, channel=${channel}`,
                    ),
                );
            }
        }, 50);
    });

    document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );

    const lang = document.documentElement.lang;
    const entry = isSubscriptions
        ? `"${lang}": { nah: ${JSON.stringify(result.nah)} },`
        : `"${lang}": { nah: ${JSON.stringify(result.nah)}, channel: ${JSON.stringify(result.channel)} },`;
    console.log(entry);
    prompt("Copy:", entry);
})();
