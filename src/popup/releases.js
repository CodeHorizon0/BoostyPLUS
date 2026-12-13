"use strict";

(function setupReleasePanel() {
  const button = document.getElementById("release-check");
  const status = document.getElementById("release-status");
  const installed = document.getElementById("version");
  const installedLabel = document.getElementById("release-installed");
  installedLabel.textContent = installed.textContent;
  const shortcut = document.getElementById("release-shortcut");
  const link = document.getElementById("release-link");
  const errors = {
    missing: "release_missing", invalid: "release_invalid",
    limited: "release_limited", offline: "release_offline"
  };
  let current;

  function render(state) {
    current = state;
    const release = Releases.available(state?.tag);
    installed.hidden = Boolean(release);
    installedLabel.hidden = !release;
    shortcut.hidden = link.hidden = !release;
    if (release) {
      shortcut.href = link.href = release.url;
      shortcut.textContent = "↑ " + release.version;
      shortcut.title = link.textContent = chrome.i18n.getMessage("release_available", release.version);
      shortcut.setAttribute("aria-label", link.textContent);
    }

    if (state?.error) {
      status.textContent = chrome.i18n.getMessage(errors[state.error] || errors.offline);
    } else if (state?.checkedAt) {
      const time = new Date(state.checkedAt).toLocaleString(document.documentElement.lang, {
        day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"
      });
      status.textContent = chrome.i18n.getMessage(release ? "release_checked" : "release_current", time);
    } else {
      status.textContent = chrome.i18n.getMessage("release_idle");
    }
  }

  button.addEventListener("click", async function() {
    button.disabled = true;
    status.textContent = chrome.i18n.getMessage("release_checking");
    try {
      const state = await chrome.runtime.sendMessage({type: "updates.check"});
      if (!state) throw new Error("Missing check result");
      render(state);
    } catch {
      status.textContent = chrome.i18n.getMessage(errors.offline);
    } finally {
      button.disabled = false;
    }
  });

  chrome.storage.onChanged.addListener(function(changes, area) {
    if (area === "local" && changes.releaseCheck) render(changes.releaseCheck.newValue);
  });
  chrome.storage.local.get("releaseCheck").then(function(data) {
    if (!current && !button.disabled) render(data.releaseCheck);
  }).catch(function() { render({error: "offline"}); });
})();
