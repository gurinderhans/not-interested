// Runs inside captured test pages in place of YouTube's own JavaScript, and
// does just enough of what YouTube does for nah.js to work:
//
// - Clicking a tile's ⋮ button renders the captured menu (the page's
//   <template id="captured-menu">) into <ytd-popup-container>, after a short
//   delay like the real thing.
// - Clicking a menu item records it in window.__standIn.clicks, then closes
//   the menu.
//
// tests/e2e/browser.js adds this to every page it serves. Pages without a
// captured menu are left alone.

(() => {
    const MENU_DELAY_MS = 100;
    const MENU_BUTTON_SELECTOR =
        ".ytLockupMetadataViewModelMenuButton button, #menu #button";

    const template = document.getElementById("captured-menu");
    const popupContainer = document.querySelector("ytd-popup-container");
    if (!template || !popupContainer) return;

    // Read by the tests with page.evaluate().
    window.__standIn = { menuOpens: 0, clicks: [] };

    document.addEventListener("click", (event) => {
        if (event.target.closest(MENU_BUTTON_SELECTOR)) {
            window.__standIn.menuOpens++;
            setTimeout(
                () => popupContainer.append(template.content.cloneNode(true)),
                MENU_DELAY_MS,
            );
            return;
        }

        const menuItem = event.target.closest(
            'ytd-popup-container [role="menuitem"]',
        );
        if (menuItem) {
            window.__standIn.clicks.push({
                label: menuItem.textContent.trim(),
                // nah.js hides the popup container while it works, so the
                // menu never flashes up on screen.
                popupHidden: popupContainer.classList.contains("hide-popup"),
            });
            menuItem.closest("tp-yt-iron-dropdown")?.remove();
        }
    });
})();
