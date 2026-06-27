# YouTube Auto PiP

A lightweight Chromium browser extension (Chrome, Brave) that automatically triggers **Picture-in-Picture** on YouTube whenever you switch away from the tab — and exits PiP when you return.

No configuration needed. Install it, play a video, switch tabs, and the video follows you.

---

## Features

- 🎬 **Auto PiP on tab switch** — Video pops into a floating window the moment you leave the YouTube tab
- 🔙 **Auto exit on return** — PiP closes automatically when you switch back to YouTube
- 🪟 **App switch support** — Also triggers when you switch to another application entirely (not just another tab)
- ⌨️ **Keyboard shortcut** — `Ctrl + Shift + P` to manually toggle PiP at any time
- 🖱️ **In-player button** — Custom PiP button injected into the YouTube player controls bar
- 🎯 **Smart video selection** — Prefers the actively playing video, ignoring ads and thumbnail previews

---

## Installation

> This extension is not on the Chrome Web Store. Load it manually as an unpacked extension.

1. Clone or download this repository:

    ```bash
    git clone https://github.com/your-username/auto-pip-ext.git
    ```

2. Open your browser's extension page:
    - **Chrome:** `chrome://extensions`
    - **Brave:** `brave://extensions`

3. Enable **Developer mode** (toggle in the top-right corner)

4. Click **Load unpacked** and select the `auto-pip-ext` folder

5. Open YouTube, play a video, and switch to another tab — PiP will activate automatically

---

## Brave-Specific Setup

Brave's **Shields** can block the extension from calling the PiP API on YouTube. If auto-PiP is not triggering:

1. Navigate to any YouTube video
2. Click the **Brave lion icon** in the address bar
3. Set Shields to **Down** for YouTube, or allow scripts from YouTube

The keyboard shortcut (`Ctrl + Shift + P`) always works regardless of Shields, since it's tied to a direct user interaction.

---

## How It Works

### Architecture

```
chrome.tabs.onActivated       ──┐
                                ├──▶  background.js  ──▶  sendMessage  ──▶  content.js  ──▶  requestPictureInPicture()
chrome.windows.onFocusChanged ──┘
```

Rather than relying on the page-level `visibilitychange` event (which YouTube's JS environment can suppress), the extension uses a **background service worker** that listens to Chrome's own tab and window events. These fire at the browser level and cannot be interfered with by the page.

### Why not `video.autoPictureInPicture`?

That attribute is a **Safari/WebKit-only API**. It has no effect in Chrome or Brave — it silently does nothing. This extension implements the equivalent behaviour manually.

### Why not `document.visibilitychange`?

The `visibilitychange` event is unreliable on YouTube for two reasons:

1. YouTube's own JavaScript can delay or suppress it
2. Chrome and Brave **pause the video before** the event fires, so checking `video.paused` always returns `true` and the PiP call is skipped

This extension solves both problems: tab detection is handled by the background service worker (browser-level), and playing state is tracked independently via `play`/`pause` event listeners on the video element.

---

## File Structure

```
auto-pip-ext/
├── manifest.json     # Extension manifest (MV3)
├── background.js     # Service worker — detects tab/window switches
├── content.js        # Injected into YouTube — handles PiP calls
└── popup.html        # Extension popup UI
```

---

## Permissions

| Permission | Reason                                                   |
| ---------- | -------------------------------------------------------- |
| `tabs`     | Read tab URLs in the background to identify YouTube tabs |

No network requests are made. No data is collected or transmitted.

---

## Browser Support

| Browser | Status                                     |
| ------- | ------------------------------------------ |
| Brave   | ✅ Working                                 |
| Chrome  | ✅ Working                                 |
| Edge    | ✅ Should work (Chromium-based, untested)  |
| Firefox | ❌ Not supported (different extension API) |
| Safari  | ❌ Not supported                           |

---

## Debugging

### Check if the content script loaded

Open DevTools on a YouTube tab (`F12`) → Console → filter by `Auto-PiP`. You should see:

```
Auto-PiP extension loaded. Tab-switch auto-PiP is active.
```

### Inspect the background service worker

- **Chrome:** `chrome://extensions` → YouTube Auto PiP → click **Service Worker**
- **Brave:** `brave://extensions` → YouTube Auto PiP → click **Service Worker**

Switch tabs while watching the service worker console — you'll see events like:

```
Auto-PiP BG: left YouTube tab 456 → sending tabHidden
```

### Test PiP directly

Paste this into the YouTube tab console to test if PiP works independently of the extension:

```js
document
	.querySelector("video")
	?.requestPictureInPicture()
	.then(() => console.log("✅ PiP works"))
	.catch((err) => console.error("❌", err.message));
```

---

## License

MIT
