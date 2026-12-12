"use strict";

document.documentElement.lang = chrome.i18n.getUILanguage();
document.getElementById("version").textContent = chrome.runtime.getManifest().version;
for (const node of document.querySelectorAll("[data-locale]")) {
  node.textContent = chrome.i18n.getMessage(node.dataset.locale) || node.textContent;
}
