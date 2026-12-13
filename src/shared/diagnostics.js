"use strict";

// Forward only known event codes and bounded counters.
const Diagnostics = {
  level: BoostyChat.defaults.logLevel,
  sink(event, count) {
    chrome.runtime.sendMessage({type: "diagnostic", event, count}).catch(function() {});
  },
  events: Object.freeze({
    "extension.ready": "info",
    "popup.ready": "info",
    "patch.cleanupFailed": "warn",
    "startup.failed": "warn",
    "page.taskFailed": "warn",
    "page.requestFailed": "warn",
    "page.reconnected": "info",
    "page.reconnectFailed": "warn",
    "stream.mount": "info",
    "stream.unmount": "info",
    "chat.embedAttached": "info",
    "channel.manual": "info",
    "channel.detected": "info",
    "channel.disabled": "info",
    "channel.unresolved": "info",
    "chat.boosty": "info",
    "attachments.selected": "info",
    "attachments.preview": "info",
    "attachments.menuMissing": "warn",
    "attachments.inputMissing": "warn",
    "attachments.imagesOnly": "warn",
    "attachments.limit": "warn",
    "attachments.unsupported": "warn",
    "attachments.failed": "warn",
    "attachments.unconfirmed": "warn",
    "chat.twitch": "info",
    "channel.saved": "info",
    "channel.autoSaved": "info",
    "channel.saveFailed": "warn",
    "catalog.cacheHit": "debug",
    "catalog.loaded": "info",
    "emotes.pickerOpened": "debug",
    "emotes.inserted": "debug",
    "emotes.insertFailed": "warn",
    "emotes.channelsSaved": "info",
    "emotes.favoriteAdded": "info",
    "emotes.favoriteRemoved": "info",
    "catalog.partial": "warn",
    "catalog.failed": "warn",
    "player.attached": "debug",
    "player.resumed": "info",
    "player.quality": "info",
    "player.pipEntered": "info",
    "player.pipExited": "info",
    "player.bookmarkSaved": "debug",
    "theater.enabled": "info",
    "theater.disabled": "info",
    "header.pinned": "debug",
    "header.released": "debug",
    "gallery.rotated": "debug",
    "gallery.flipped": "debug",
    "player.pipFailed": "warn",
    "player.storageFailed": "warn",
    ...Object.fromEntries(Object.keys(BoostyChat.defaults).map(function(key) {
      return ["settings.saved." + key, "info"];
    })),
    "updates.checking": "info",
    "updates.available": "info",
    "updates.current": "info",
    "updates.failed": "warn",
    "notifications.failed": "warn",
    "notifications.enabled": "info",
    "notifications.disabled": "info",
    "notifications.denied": "warn",
    "settings.failed": "warn",
    "sync.failed": "warn",
    "sync.enabled": "info",
    "sync.disabled": "info",
    "rates.requested": "debug",
    "rates.cachedFallback": "warn",
    "rates.loaded": "info",
    "rates.failed": "warn",
    "pages.attach": "debug",
    "history.channelSets": "info",
    "history.cachedCodes": "debug",
    "history.rendered": "debug",
    "history.cacheFailed": "warn",
    "emotes.favoriteFailed": "warn"
  }),

  allows(event) {
    const rank = ["off", "warn", "info", "debug"];
    if (this.level === "off" || typeof event !== "string" || !Object.hasOwn(this.events, event)) return false;
    if (event === "extension.ready" || event === "popup.ready") return true;
    return rank.indexOf(this.events[event]) <= rank.indexOf(this.level);
  },

  write(event, count) {
    if (!this.allows(event)) return;
    const value = Number.isSafeInteger(count) && count >= 0 && count <= 100000 ? count : null;
    this.sink(event, value);
  }
};

let logSettingRevision = 0;
chrome.storage.onChanged.addListener(function(changes, area) {
  if (area === "local" && Object.hasOwn(changes, "logLevel")) {
    logSettingRevision++;
    Diagnostics.level = validPreference("logLevel", changes.logLevel.newValue) ? changes.logLevel.newValue : BoostyChat.defaults.logLevel;
  }
});
Diagnostics.ready = (async function() {
  let stored;
  try {
    stored = await chrome.storage.local.get("logLevel");
  } catch {
    return;
  }
  if (!logSettingRevision && validPreference("logLevel", stored.logLevel)) Diagnostics.level = stored.logLevel;
})();
