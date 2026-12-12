"use strict";

importScripts("../shared/settings.js", "../shared/diagnostics.js", "ffz.js", "catalog.js", "preferences.js", "rates.js", "chat-input.js");

const popupUrl = chrome.runtime.getURL("src/popup/index.html");

async function forwardDiagnostic(event, count, tabId, useActiveTab) {
  await Diagnostics.ready;
  if (!Diagnostics.allows(event)) return false;
  try {
    if (useActiveTab) {
      const [active] = await chrome.tabs.query({active: true, lastFocusedWindow: true});
      tabId = active?.id;
    }
    if (!Number.isInteger(tabId)) return false;
    const value = Number.isSafeInteger(count) && count >= 0 && count <= 100000 ? count : null;
    await chrome.tabs.sendMessage(tabId, {type: "console.event", event, count: value}, {frameId: 0});
    return true;
  } catch {
    return false;
  }
}

Diagnostics.sink = function(event, count) {
  void forwardDiagnostic(event, count, undefined, true);
};

function respondAsync(promise, respond) {
  promise.then(respond, function() { respond(null); });
  return true;
}

async function sessionChannel(message, sender) {
  if (!sender.tab || sender.frameId !== 0) return null;
  const page = new URL(sender.url);
  if (page.origin !== "https://boosty.to") return null;
  const owner = message.type === "social.save" ? BoostyChat.profileOwner(page.pathname) : BoostyChat.stream(page.pathname);
  if (!owner || owner !== message.owner) return null;
  const key = "authorSocial:" + owner;
  if (message.type === "social.read") {
    const stored = await chrome.storage.session.get(key);
    return BoostyChat.channel(stored[key]);
  }
  if (message.channel === "") await chrome.storage.session.remove(key);
  else if (typeof message.channel === "string" && BoostyChat.channel(message.channel) === message.channel) {
    await chrome.storage.session.set({[key]: message.channel});
  } else return null;
  return true;
}

chrome.runtime.onMessage.addListener(function(message, sender, respond) {
  if (sender.id !== chrome.runtime.id || !message) return;
  if (message.type === "chat.insert") return respondAsync(insertInTwitch(message, sender), respond);
  if (message.type === "social.save" || message.type === "social.read") {
    return respondAsync(sessionChannel(message, sender), respond);
  }
  if (message.type === "history.catalog" && sender.tab && sender.frameId === 0 && sender.origin === "https://boosty.to") {
    return respondAsync(historyCatalog(sender), respond);
  }
  if (message.type === "catalog" && sender.tab) {
    return respondAsync(catalogs(message, sender), respond);
  }
  if (message.type === "diagnostic") {
    const fromPopup = sender.url === popupUrl;
    const fromEmbed = sender.origin === "https://www.twitch.tv" && sender.frameId > 0;
    if (!fromPopup && !fromEmbed) return;
    const tabId = fromPopup ? sender.tab?.openerTabId : sender.tab?.id;
    return respondAsync(forwardDiagnostic(message.event, message.count, tabId, fromPopup && !sender.tab), respond);
  }
  if (message.type === "openAbout" && sender.tab && sender.frameId === 0 && sender.origin === "https://boosty.to") {
    return respondAsync(chrome.tabs.create({url: chrome.runtime.getURL("src/about/index.html"), openerTabId: sender.tab.id}), respond);
  }
  if (sender.url !== popupUrl) return;
  if (message.type === "rates") return respondAsync(getCurrencyRates(message.refresh === true), respond);
  if (message.type === "sync.set") return respondAsync(setPreferenceSync(message.enabled), respond);
});

chrome.runtime.onInstalled.addListener(async function(details) {
  if (details.reason !== "update") return;
  const settings = await BoostyChat.settings();
  if (settings.updateBadge) await chrome.action.setBadgeText({text: "NEW"});
  if (await chrome.permissions.contains({permissions: ["notifications"]})) {
    const manifest = chrome.runtime.getManifest();
    await chrome.notifications.create("bp-update", {
      type: "basic",
      iconUrl: chrome.runtime.getURL("public/icons/icon.png"),
      title: manifest.name,
      message: "Установлена версия " + manifest.version
    });
  }
});


chrome.notifications?.onClicked.addListener(function(notificationId) {
  if (notificationId === "bp-update") chrome.runtime.openOptionsPage();
});
