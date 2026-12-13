"use strict";

// Runs in the isolated world of an already open Boosty tab.
function prepareBoostyTab() {
  if (location.origin !== "https://boosty.to" || !document.body) return false;
  document.dispatchEvent(new Event("boosty-plus:verify"));
  if (typeof PageSession !== "undefined" && PageSession.active()) return false;
  if (typeof BoostyChat !== "undefined" || document.querySelector(
    "#bp-changelog, .bc-message-tools, .bc-toolbar, [data-bc-render], [data-bp-fixes]"
  )) {
    // Older builds have no disposal hook. Do not reload a draft or a playing stream.
    if (!document.getElementById("bp-refresh-tab")) {
      const button = document.createElement("button");
      button.id = "bp-refresh-tab";
      button.type = "button";
      button.textContent = chrome.i18n.getMessage("refresh_boosty_tab");
      button.style.cssText = "position:fixed;bottom:16px;left:16px;z-index:2147483647;max-width:90vw;padding:10px 14px;border:1px solid #ff965e;border-radius:10px;color:#fff;background:#252529;font:14px/20px system-ui;cursor:pointer";
      button.addEventListener("click", function(event) {
        if (event.isTrusted) location.reload();
      });
      document.body.append(button);
    }
    return false;
  }
  return true;
}

async function reconnectTab(tab, entry, pageScript) {
  if (tab.discarded || !Number.isInteger(tab.id)) return;
  const [frame] = await chrome.scripting.executeScript({
    target: {tabId:tab.id}, func:prepareBoostyTab
  });
  if (!frame?.result || !frame.documentId) return;
  // A navigation during the check must not inject into the next page.
  const target = {tabId:tab.id, documentIds:[frame.documentId]};
  if (pageScript) {
    await chrome.scripting.executeScript({target, world:"MAIN", files:pageScript.js});
  }
  await chrome.scripting.insertCSS({target, files:entry.css});
  await chrome.scripting.executeScript({target, files:entry.js});
  Diagnostics.write("page.reconnected");
}

async function reconnectBoostyTabs() {
  const match = "https://boosty.to/*";
  const scripts = chrome.runtime.getManifest().content_scripts.filter(function(script) {
    return script.matches.includes(match);
  });
  const entry = scripts.find(function(script) { return script.world !== "MAIN"; });
  const pageScript = scripts.find(function(script) { return script.world === "MAIN"; });
  const tabs = await chrome.tabs.query({url:match, status:"complete"});
  await Promise.all(tabs.map(function(tab) {
    return reconnectTab(tab, entry, pageScript).catch(function() { Diagnostics.write("page.reconnectFailed"); });
  }));
}

chrome.runtime.onInstalled.addListener(function(details) {
  if (details.reason === "install" || details.reason === "update") {
    reconnectBoostyTabs().catch(function() { Diagnostics.write("page.reconnectFailed"); });
  }
});
