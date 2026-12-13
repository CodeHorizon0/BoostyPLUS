"use strict";

// One local record per author. Manual choices and opt-outs are independent.
const AuthorChannels = (function() {
  const automatic = new Map();
  const manual = new Map();
  const automaticPrefix = "authorSocial:";
  const manualPrefix = "channel:";
  const listeners = new Set();

  function read(key, value) {
    if (key.startsWith(manualPrefix)) {
      const owner = key.slice(manualPrefix.length);
      const channel = value === "-" ? "-" : BoostyChat.channel(value);
      if (channel) manual.set(owner, channel);
      else manual.delete(owner);
      return owner;
    }
    if (!key.startsWith(automaticPrefix)) return "";
    const owner = key.slice(automaticPrefix.length);
    // Previous versions stored a Twitch login as a string.
    const record = typeof value === "string" ? {login:value, source:"profile"} : value;
    const login = BoostyChat.channel(record?.login);
    if (login) automatic.set(owner, {...record, login});
    else automatic.delete(owner);
    return owner;
  }

  async function load() {
    // Listen first so an old snapshot can't undo a change from a different tab.
    let pending = new Set();
    chrome.storage.onChanged.addListener(function(changes, area) {
      if (area !== "local" || !PageSession.active()) return;
      for (const [key, change] of Object.entries(changes)) {
        const owner = read(key, change.newValue);
        if (!owner) continue;
        pending?.add(key);
        for (const listener of listeners) listener(owner);
      }
    });
    const data = await chrome.storage.local.get(null);
    for (const [key, value] of Object.entries(data)) {
      if (!pending.has(key)) read(key, value);
    }
    pending = null;
  }

  function subscribe(listener) {
    listeners.add(listener);
    PageSession.cleanup(function() { listeners.delete(listener); });
  }

  function saved(owner) {
    return automatic.get(owner)?.login || "";
  }

  function binding(owner) {
    return manual.get(owner) || "";
  }

  function byUserId(id) {
    if (!id) return "";
    let match = "";
    for (const [owner, record] of automatic) {
      if (record.userId !== id) continue;
      if (match) return "";
      match = owner;
    }
    return match;
  }

  async function remember(owner, login, source, userId) {
    if (!owner || !login || !PageSession.active()) return;
    const old = automatic.get(owner);
    if (old && source === "card" && old.source !== "card" && old.login !== login) return;
    const record = {
      login, source: source === "card" && old ? old.source : source,
      userId: userId || old?.userId || "", updatedAt:Date.now()
    };
    if (old?.login === login && old.source === record.source && old.userId === record.userId) return;

    // Use the discovery immediately, including during same-document navigation.
    automatic.set(owner, record);
    try {
      await chrome.storage.local.set({[automaticPrefix + owner]:record});
      Diagnostics.write("channel.autoSaved");
    } catch (error) {
      if (automatic.get(owner) === record) {
        if (old) automatic.set(owner, old);
        else automatic.delete(owner);
      }
      if (!PageSession.disconnected(error)) Diagnostics.write("channel.saveFailed");
    }
  }

  async function setBinding(owner, value) {
    const key = manualPrefix + owner;
    if (value) await chrome.storage.local.set({[key]:value});
    else await chrome.storage.local.remove(key);
    read(key, value);
  }

  return {load, subscribe, saved, binding, byUserId, remember, setBinding};
})();
