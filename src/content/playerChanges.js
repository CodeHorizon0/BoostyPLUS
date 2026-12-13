"use strict";

function preferredQuality(wrapper, quality) {
  if (!wrapper || quality === "auto") return null;
  const requested = Number.parseInt(quality, 10);
  let best = null;
  let bestHeight = 0;
  for (const item of wrapper.querySelectorAll("li.item-quality[data-value]")) {
    if (item.matches('[disabled], [aria-disabled="true"]')) continue;
    const match = /^(\d{3,4})(?:p\d*)?$/i.exec(item.dataset.value);
    if (!match) continue;
    const height = Number(match[1]);
    if (height === requested) return item;
    // Prefer the closest available resolution below the requested one.
    if (!best || (height <= requested && height > bestHeight) ||
        (bestHeight > requested && height < bestHeight)) {
      best = item;
      bestHeight = height;
    }
  }
  return best;
}

class BoostyPlayer {
  constructor(media, settings) {
    this.media = media;
    this.settings = {};
    this.events = new AbortController();
    this.bookmark = new PlaybackBookmark(media);
    const options = {signal: this.events.signal};
    media.addEventListener("loadedmetadata", this.onSource.bind(this), options);
    media.addEventListener("durationchange", this.onDuration.bind(this), options);
    media.addEventListener("emptied", this.reset.bind(this), options);
    media.addEventListener("timeupdate", this.remember.bind(this, false), options);
    for (const name of ["pause", "ended"]) media.addEventListener(name, this.remember.bind(this, true), options);
    media.addEventListener("enterpictureinpicture", function() { Diagnostics.write("player.pipEntered"); }, options);
    media.addEventListener("leavepictureinpicture", function() { Diagnostics.write("player.pipExited"); }, options);
    this.configure(settings);
    Diagnostics.write("player.attached");
  }

  remember(force) {
    if (this.settings.resumePlayback) this.bookmark.save(force);
  }

  reset() {
    this.qualityItem = null;
    this.bookmark.reset();
  }

  onDuration() {
    if (this.settings.resumePlayback && !this.bookmark.ready && this.media.readyState >= 1) {
      this.bookmark.load();
    }
    this.updateControls();
  }

  onSource() {
    this.reset();
    if (this.settings.resumePlayback) this.bookmark.load();
    this.updateControls();
  }

  configure(settings) {
    const previous = this.settings;
    this.settings = settings;
    if (settings.resumePlayback && !previous.resumePlayback && this.media.readyState >= 1) this.bookmark.load();
    if (!settings.resumePlayback) this.bookmark.reset();
    this.updateControls();
  }

  async togglePip() {
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await this.media.requestPictureInPicture();
    } catch { Diagnostics.write("player.pipFailed"); }
  }

  updateControls() {
    if (!(this.media instanceof HTMLVideoElement)) return;
    const wrapper = this.media.closest(".player-wrapper");
    const quality = this.settings.quality;
    const item = preferredQuality(wrapper, quality);
    const choiceKey = item ? quality + "/" + item.dataset.value : null;
    if (item && this.qualityItem !== choiceKey) {
      this.qualityItem = choiceKey;
      item.click();
      Diagnostics.write("player.quality", Number.parseInt(item.dataset.value, 10));
    }
    if (!item) this.qualityItem = null;
    const container = wrapper?.querySelector(".controls .controls-right");
    if (!container || !this.settings.playbackControls || !document.pictureInPictureEnabled || this.media.disablePictureInPicture) {
      this.bar?.remove();
      return;
    }
    if (!this.bar) {
      this.bar = BoostyChat.element("span");
      this.bar.className = "bp-player-controls";
      const controls = this.bar.attachShadow({mode: "open"});
      this.releaseStyles = BoostyPlus.patch("player.controls", function(patch) {
        patch.styles(playerControlsSheet);
      }, controls);
      const button = uiButton("PiP", this.togglePip.bind(this), "Картинка в картинке");
      button.className = "pip";
      controls.append(button);
    }
    if (this.bar.parentNode !== container) container.append(this.bar);
  }

  destroy() {
    this.remember(true);
    this.bookmark.reset();
    this.events.abort();
    this.releaseStyles?.();
    this.bar?.remove();
  }
}
