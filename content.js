/**
 * YouTube Auto Picture-in-Picture Extension
 * Content Script
 *
 * Auto-PiP is driven by messages from the background service worker, which
 * uses chrome.tabs.onActivated and chrome.windows.onFocusChanged to
 * detect tab switches. This is better than visibilitychange, which
 * does not fire consistently on YouTube.
 *
 * Messages received:
 *  - { action: "tabHidden" }  → user left this tab → enter PiP
 *  - { action: "tabVisible" } → user returned to this tab → exit PiP
 */

// Whether the video was playing just before the tab became hidden.
let videoWasPlaying = false;

function trackVideoPlayState(video) {
	if (video._pipTracked) return; // avoid duplicate listeners
	video._pipTracked = true;

	video.addEventListener("play", () => {
		videoWasPlaying = true;
		console.log("Auto-PiP: video started playing, tracking state.");
	});

	video.addEventListener("pause", () => {
		// Only update state if the tab is still visible.
		// When hidden, Chrome pauses the video but we still want to enter PiP.
		if (!document.hidden) {
			videoWasPlaying = false;
			console.log("Auto-PiP: video paused by user, tracking state.");
		}
	});

	video.addEventListener("ended", () => {
		videoWasPlaying = false;
	});

	// Sync initial state
	videoWasPlaying = !video.paused && !video.ended;
	console.log(
		"Auto-PiP: attached play-state tracker. Currently playing:",
		videoWasPlaying,
	);
}

function getActiveVideo() {
	const videos = [...document.querySelectorAll("video")];
	if (!videos.length) return null;

	return (
		videos.find((v) => !v.paused && !v.ended && v.readyState >= 2) ||
		videos.find((v) => v.readyState >= 1) ||
		videos[0]
	);
}

async function enterAutoPip() {
	console.log(
		"Auto-PiP: tab hidden — attempting to enter PiP. videoWasPlaying:",
		videoWasPlaying,
	);

	if (document.pictureInPictureElement) {
		console.log("Auto-PiP: already in PiP, skipping.");
		return;
	}

	const video = getActiveVideo();
	if (!video) {
		console.warn("Auto-PiP: no video element found on this page.");
		return;
	}

	// Use our tracked state instead of video.paused
	if (!videoWasPlaying) {
		console.log(
			"Auto-PiP: video was not playing before tab switch — skipping PiP.",
		);
		return;
	}

	try {
		await video.requestPictureInPicture();
		console.log("Auto-PiP: ✅ entered PiP successfully.");
	} catch (err) {
		console.warn(
			"Auto-PiP: ❌ could not enter PiP →",
			err.name,
			"—",
			err.message,
		);
	}
}

async function exitAutoPip() {
	console.log("Auto-PiP: tab visible — attempting to exit PiP.");

	if (!document.pictureInPictureElement) {
		console.log("Auto-PiP: not in PiP, nothing to exit.");
		return;
	}

	try {
		await document.exitPictureInPicture();
		console.log("Auto-PiP: ✅ exited PiP successfully.");
	} catch (err) {
		console.warn(
			"Auto-PiP: ❌ could not exit PiP →",
			err.name,
			"—",
			err.message,
		);
	}
}

chrome.runtime.onMessage.addListener((message) => {
	console.log("Auto-PiP: received message from background →", message.action);
	if (message.action === "tabHidden") {
		enterAutoPip();
	} else if (message.action === "tabVisible") {
		exitAutoPip();
	}
});

async function togglePictureInPicture() {
	const video = getActiveVideo();
	if (!video) {
		console.warn("Auto-PiP: manual toggle — no video found.");
		return;
	}

	try {
		if (document.pictureInPictureElement) {
			await document.exitPictureInPicture();
			console.log("Auto-PiP: manual toggle → exited PiP.");
		} else {
			await video.requestPictureInPicture();
			console.log("Auto-PiP: manual toggle → entered PiP.");
		}
	} catch (err) {
		console.error(
			"Auto-PiP: manual toggle error →",
			err.name,
			"—",
			err.message,
		);
	}
}

// Keyboard shortcut: Ctrl + Shift + P
document.addEventListener("keydown", (e) => {
	const active = document.activeElement;
	if (
		active &&
		(active.tagName === "INPUT" ||
			active.tagName === "TEXTAREA" ||
			active.isContentEditable)
	) {
		return;
	}

	if (e.ctrlKey && e.shiftKey && e.code === "KeyP") {
		e.preventDefault();
		togglePictureInPicture();
	}
});

// Can't seem to get this button to inject
// TODO: Inject the button successfully
function injectPipButton() {
	const controls = document.querySelector(".ytp-right-controls");
	if (!controls) return;
	if (document.querySelector(".ytp-pip-button")) return;

	const btn = document.createElement("button");
	btn.className = "ytp-button ytp-pip-button";
	btn.title = "Toggle Picture-in-Picture (Ctrl+Shift+P)";
	btn.setAttribute("aria-label", "Toggle Picture-in-Picture");
	btn.style.verticalAlign = "top";

	btn.innerHTML = `
    <svg viewBox="0 0 36 36" width="100%" height="100%" style="pointer-events: none;">
      <path fill="#fff" d="M25,17 L17,17 L17,23 L25,23 L25,17 Z M29,11 L7,11 C5.9,11 5,11.9 5,13 L5,25 C5,26.1 5.9,27 7,27 L29,27 C30.1,27 31,26.1 31,25 L31,13 C31,11.9 30.1,11 29,11 Z M29,25 L7,25 L7,13 L29,13 L29,25 Z"/>
    </svg>
  `;

	btn.addEventListener("click", (e) => {
		e.preventDefault();
		togglePictureInPicture();
	});

	const fullscreenBtn = controls.querySelector(".ytp-fullscreen-button");
	if (fullscreenBtn) {
		controls.insertBefore(btn, fullscreenBtn);
	} else {
		controls.appendChild(btn);
	}
}

const observer = new MutationObserver(() => {
	injectPipButton();

	document.querySelectorAll("video").forEach(trackVideoPlayState);
});

observer.observe(document.body, { childList: true, subtree: true });

injectPipButton();
document.querySelectorAll("video").forEach(trackVideoPlayState);
console.log("Auto-PiP extension loaded. Tab-switch auto-PiP is active.");
