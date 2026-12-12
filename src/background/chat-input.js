"use strict";

// The receiving embed checks both its instance token and its own catalog.
async function insertInTwitch(message, sender) {
  if (!sender.tab || sender.frameId !== 0 || !sender.url) return false;
  const page = new URL(sender.url);
  if (page.origin !== "https://boosty.to" || !BoostyChat.stream(page.pathname)) return false;
  if (typeof message.instance !== "string" || !/^[0-9a-f-]{36}$/.test(message.instance)) return false;
  if (typeof message.code !== "string" || !/^[^\s\p{C}]{1,100}$/u.test(message.code)) return false;
  try {
    return await chrome.tabs.sendMessage(sender.tab.id, {
      type: "twitch.insert", instance: message.instance, code: message.code
    }) === true;
  } catch {
    return false;
  }
}
