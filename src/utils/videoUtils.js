"use strict";

function parseVideoId(previewUrl) {
  let urlObject;
  try {
    urlObject = new URL(previewUrl);
  } catch {
    return null;
  }
  if (urlObject.pathname.includes("videoPreview")) return urlObject.searchParams.get("id");
  if (/^images\d*\.boosty\.to$/.test(urlObject.hostname)) {
    const pathParts = urlObject.pathname.split("/").filter(Boolean);
    return pathParts.at(-1) || null;
  }
  return null;
}

function getVideoId(playerWrapper) {
  if (playerWrapper?.dataset.videoId) return playerWrapper.dataset.videoId;
  const previewContainer = playerWrapper?.querySelector(".container[style*=background-image]");
  const previewAttribute = previewContainer?.style.backgroundImage || "";
  const previewUrl = /url\((['"]?)(.*?)\1\)/.exec(previewAttribute)?.[2];
  return previewUrl ? parseVideoId(previewUrl) : null;
}

function getContentID(player) {
  if (player instanceof HTMLVideoElement) {
    return player.dataset.videoId || getVideoId(player.closest(".player-wrapper")) || parseVideoId(player.poster);
  }
  const src = player.getAttribute("src");
  if (!src) return null;
  const url = new URL(src, location.href);
  return url.protocol === "https:" ? url.pathname.replace("/audio/", "") : null;
}

function injectSavedVideoTimestampIndicator(playerWrapper, duration, timestamp) {
  const bars = playerWrapper?.querySelector(".bars");
  if (!bars || !Number.isFinite(duration) || duration <= 0) return null;
  const indicator = document.createElement("span");
  indicator.id = "bp-video-last-timestamp";
  indicator.style.cssText = "position:absolute;pointer-events:none;height:100%;width:3px;background:#ae360c";
  indicator.style.left = (timestamp * 100 / duration) + "%";
  bars.append(indicator);
  return indicator;
}
