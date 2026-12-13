"use strict";

class PlaybackBookmark {
  constructor(media) {
    this.media = media;
    this.key = "";
    this.version = 0;
    this.lastSave = 0;
    this.ready = false;
  }

  async identify() {
    const media = this.media;
    const wrapper = media.closest(".player-wrapper, [data-video-id], [data-audio-id]");
    const preview = wrapper?.querySelector(".container[style*=background-image]")?.style.backgroundImage;
    const poster = media.poster || /url\(["']?(.*?)["']?\)/.exec(preview || "")?.[1];
    let id = getContentID(media) || media.dataset.videoId || media.dataset.audioId || wrapper?.dataset.videoId || wrapper?.dataset.audioId;
    if (!id) {
      const address = poster || media.currentSrc || media.getAttribute("src");
      if (!address) return "";
      const url = new URL(address, location.href);
      if (!["https:", "http:"].includes(url.protocol)) return "";
      id = url.pathname.includes("videoPreview") && url.searchParams.get("id") || url.origin + url.pathname;
    }
    const bytes = new TextEncoder().encode(media.localName + "/" + id);
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    return "position:" + Array.from(digest, function(byte) { return byte.toString(16).padStart(2, "0"); }).join("");
  }

  reset() {
    this.indicator?.remove();
    this.indicator = null;
    this.version++;
    this.key = "";
    this.lastSave = 0;
    this.ready = false;
  }

  async load() {
    this.reset();
    const version = this.version;
    const player = this.media;
    if (!Number.isFinite(player.duration) || player.duration <= 60 || BoostyChat.stream(location.pathname)) return;
    try {
      const key = await this.identify();
      if (!key || version !== this.version) return;
      const legacyId = getContentID(player);
      const legacyKey = legacyId ? "t:" + legacyId : "";
      const stored = await chrome.storage.local.get(legacyKey ? [key, legacyKey] : key);
      if (version !== this.version) return;
      this.key = key;
      this.ready = true;
      const legacy = stored[legacyKey];
      const position = stored[key]?.seconds ?? (legacy && (!legacy.timeout || legacy.timeout > Date.now()) ? legacy.data : 0);
      if (Number.isFinite(position) && position > 3 && position < player.duration - 5 && player.currentTime < 3) {
        player.currentTime = position;
        this.indicator = injectSavedVideoTimestampIndicator(player.closest(".player-wrapper"), player.duration, position);
        Diagnostics.write("player.resumed");
      }
    } catch { Diagnostics.write("player.storageFailed"); }
  }

  async save(force = false) {
    if (!this.ready || !this.key || !PageSession.active()) return;
    const player = this.media;
    const now = Date.now();
    if (!force && now - this.lastSave < 12000) return;
    if (!Number.isFinite(player.duration) || player.duration <= 60) return;
    this.lastSave = now;
    const seconds = Math.floor(player.currentTime);
    let position;
    if (player.ended || seconds >= player.duration - 5) position = 0;
    else if (seconds >= 3) position = seconds;
    if (position !== undefined) {
      try {
        await chrome.storage.local.set({[this.key]: {seconds: position, updated: now}});
        if (force) Diagnostics.write("player.bookmarkSaved");
      } catch (error) {
        if (!PageSession.disconnected(error)) Diagnostics.write("player.storageFailed");
      }
    }
  }
}
