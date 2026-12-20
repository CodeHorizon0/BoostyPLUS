"use strict";

const BoostyChat = {
  defaults: Object.freeze({
    switcher: true, autodetect: true, compact: true, copyMessages: true, picker: true,
    widescreen: false, layoutWidth: 95, theater: false, gallery: true,
    playbackControls: true, resumePlayback: false, quality: "auto", uiFixes: true,
    pasteAttachments: true, pasteCommentImages: true,
    streamEmotes: true, twitchEmotes: true, messageEmotes: true, commentEmotes: true,
    postEmotes: true, profileEmotes: true, editorEmotes: true,
    autocomplete: true, favoriteEmotes: true, updateBadge: true, autoUpdates: true,
    logLevel: "info",
    boosty: true, twitch: true, "7tv": true, bttv: true, ffz: true
  }),
  providers: ["twitch", "7tv", "bttv", "ffz"],
  labels: {boosty: "Boosty", twitch: "Twitch", "7tv": "7TV", bttv: "BetterTTV", ffz: "FrankerFaceZ", emoji: "Эмодзи"},
  channelLimit: 8,

  pinnedChannels(value) {
    if (!Array.isArray(value)) return [];
    const names = value.map(BoostyChat.channel).filter(Boolean);
    return Array.from(new Set(names)).slice(0, BoostyChat.channelLimit);
  },

  channel(value) {
    if (typeof value !== "string") return "";
    let name = value.trim().toLowerCase();
    if (/^https?:\/\//.test(name)) {
      let url;
      try { url = new URL(name); } catch { return ""; }
      if (!["twitch.tv", "www.twitch.tv", "m.twitch.tv"].includes(url.hostname) ||
          url.username || url.password || url.port) return "";
      name = url.pathname.replace(/^\/|\/$/g, "");
    } else {
      name = name.replace(/^@/, "");
    }
    const reserved = ["directory", "downloads", "jobs", "settings", "subscriptions", "videos",
      "wallet", "turbo", "friends", "messages", "inventory", "drops", "search", "login",
      "signup", "embed", "popout", "products", "store", "broadcast", "teams", "team",
      "moderator", "creatorcamp", "p", "user", "bits", "dashboard", "prime"];
    return /^[a-z0-9_]{1,25}$/.test(name) && !reserved.includes(name) ? name : "";
  },

  author(path) {
    let owner;
    try {
      owner = decodeURIComponent(path.split("/")[1] || "").normalize("NFC").toLowerCase();
    } catch { return ""; }
    if (!/^[\p{L}\d_.-]{1,100}$/u.test(owner) || owner === "." || owner === "..") return "";
    const reserved = ["app", "feed", "settings", "search", "login", "subscriptions", "messages"];
    return reserved.includes(owner) ? "" : owner;
  },

  profileOwner(path) {
    return /^\/[^/]+\/?$/.test(path) ? BoostyChat.author(path) : "";
  },

  stream(path) {
    return /^\/[^/]+\/streams\/(?:video_stream(?:\/chat)?|only-chat)\/?$/i.test(path) ? BoostyChat.author(path) : "";
  },

  messages(path) {
    return /^\/(?:app\/)?messages(?:\/|$)/.test(path);
  },

  pageEmotesEnabled(settings, path) {
    if (BoostyChat.messages(path)) return settings.messageEmotes;
    if (BoostyChat.stream(path)) return settings.streamEmotes || settings.twitchEmotes;
    return settings.postEmotes || settings.profileEmotes || settings.commentEmotes ||
      settings.editorEmotes || settings.streamEmotes;
  },

  legacyEmotes(data) {
    const enabled = data.pageEmotes;
    return {messageEmotes: enabled, commentEmotes: enabled, postEmotes: enabled,
      profileEmotes: enabled, editorEmotes: enabled};
  },

  async settings({channels = false} = {}) {
    const keys = Object.keys(BoostyChat.defaults);
    const requested = [...keys, "pageEmotes", "options", "sync"];
    if (channels) requested.push("emoteChannels");
    const raw = await chrome.storage.local.get(requested);
    let legacy = raw.options?.data;
    if (raw.sync?.data === true) {
      legacy = (await chrome.storage.sync.get("options")).options?.data ?? legacy;
    }
    const inherited = {
      ...BoostyChat.legacyEmotes(raw),
      widescreen: legacy?.fullLayout, layoutWidth: legacy?.fullLayoutWidth,
      theater: legacy?.theaterMode, resumePlayback: legacy?.saveLastTimestamp,
      quality: legacy?.forceVideoQuality ? legacy.videoQuality : "auto",
      updateBadge: legacy?.showUpdateNotifications
    };
    const result = {...BoostyChat.defaults};
    for (const key of keys) {
      if (validPreference(key, inherited[key])) result[key] = inherited[key];
      if (validPreference(key, raw[key])) result[key] = raw[key];
    }
    if (channels) result.emoteChannels = BoostyChat.pinnedChannels(raw.emoteChannels);
    return result;
  },

  element(tag, label) {
    const node = document.createElement(tag);
    if (label !== undefined) node.textContent = label;
    if (tag === "button") node.type = "button";
    return node;
  }
};

const qualityChoices = ["auto", "2160p", "1440p", "1080p", "720p", "480p", "360p", "240p", "144p"];

function validPreference(key, value) {
  if (key === "quality") return qualityChoices.includes(value);
  if (key === "layoutWidth") return Number.isInteger(value) && value >= 65 && value <= 95;
  if (key === "logLevel") return ["off", "warn", "info", "debug"].includes(value);
  return Object.hasOwn(BoostyChat.defaults, key) && typeof value === "boolean";
}

function hasPreferenceChanges(changes) {
  return Object.keys(changes).some(function(key) {
    return key === "pageEmotes" || Object.hasOwn(BoostyChat.defaults, key);
  });
}
