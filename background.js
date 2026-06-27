/**
 * YouTube Auto PiP — Background Service Worker
 *
 * Uses chrome.tabs and chrome.windows events to reliably detect when the user
 * switches away from / back to a YouTube tab, then messages the content script
 * to enter or exit PiP accordingly.
 *
 * This is more reliable than visibilitychange in the content script because it
 * fires from the browser itself, independent of the page's JS environment.
 */

let previousTabId = null;

/** Send a message to a tab, silently ignoring errors (e.g. tab closed). */
function sendToTab(tabId, message) {
  chrome.tabs.sendMessage(tabId, message).catch(() => {});
}

/** Returns true if the given URL belongs to YouTube. */
function isYouTube(url) {
  return typeof url === "string" && url.includes("youtube.com");
}

// ─── Tab switch detection ─────────────────────────────────────────────────────

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  console.log(`Auto-PiP BG: tab activated → ${tabId} (previous: ${previousTabId})`);

  // If we just left a YouTube tab, tell it to enter PiP.
  if (previousTabId !== null && previousTabId !== tabId) {
    try {
      const prevTab = await chrome.tabs.get(previousTabId);
      if (isYouTube(prevTab.url)) {
        console.log(`Auto-PiP BG: left YouTube tab ${previousTabId} → sending tabHidden`);
        sendToTab(previousTabId, { action: "tabHidden" });
      }
    } catch {
      // Previous tab was likely closed — ignore.
    }
  }

  // If we just switched TO a YouTube tab, tell it to exit PiP.
  try {
    const currentTab = await chrome.tabs.get(tabId);
    if (isYouTube(currentTab.url)) {
      console.log(`Auto-PiP BG: arrived at YouTube tab ${tabId} → sending tabVisible`);
      sendToTab(tabId, { action: "tabVisible" });
    }
  } catch {}

  previousTabId = tabId;
});

// ─── Window focus detection (switching to another app) ────────────────────────

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    // Browser lost focus entirely — enter PiP on all active YouTube tabs.
    console.log("Auto-PiP BG: browser lost focus → sending tabHidden to active YouTube tabs");
    const tabs = await chrome.tabs.query({ url: "*://*.youtube.com/*", active: true });
    tabs.forEach((tab) => sendToTab(tab.id, { action: "tabHidden" }));
  } else {
    // Browser regained focus — check if the newly focused tab is YouTube.
    console.log(`Auto-PiP BG: browser regained focus on window ${windowId}`);
    const [activeTab] = await chrome.tabs.query({ active: true, windowId });
    if (activeTab && isYouTube(activeTab.url)) {
      console.log(`Auto-PiP BG: active tab is YouTube → sending tabVisible`);
      sendToTab(activeTab.id, { action: "tabVisible" });
    }
  }
});
