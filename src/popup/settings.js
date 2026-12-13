"use strict";

function showFailure() {
  document.getElementById("status").textContent = chrome.i18n.getMessage("save_failed");
  Diagnostics.write("settings.failed");
}

function showPreference(key, value) {
  const input = document.getElementById(key);
  if (input.type === "checkbox") input.checked = value;
  else input.value = value;
  if (key === "widescreen") document.getElementById("layoutWidth").disabled = !value;
  if (key === "layoutWidth") updateFullLayoutWidthValue(value);
}

function bindPreference(key, values) {
  const input = document.getElementById(key);
  const checkbox = input.type === "checkbox";
  showPreference(key, values[key]);
  input.addEventListener("change", async function() {
    const value = checkbox ? input.checked : (input.type === "range" ? input.valueAsNumber : input.value);
    if (!validPreference(key, value)) return showPreference(key, values[key]);
    input.disabled = true;
    try {
      await chrome.storage.local.set({[key]:value});
      values[key] = value;
      showPreference(key, value);
      document.getElementById("status").textContent = "";
      const result = checkbox ? Number(value) : input.type === "range" ? value : null;
      Diagnostics.write("settings.saved." + key, result);
    } catch {
      showPreference(key, values[key]);
      showFailure();
    } finally {
      input.disabled = key === "layoutWidth" && !values.widescreen;
    }
  });
}

async function configureNotifications() {
  const desktop = document.getElementById("desktopUpdates");
  const permission = {permissions:["notifications"]};
  desktop.checked = await chrome.permissions.contains(permission);
  desktop.addEventListener("change", async function() {
    desktop.disabled = true;
    try {
      if (desktop.checked) {
        desktop.checked = await chrome.permissions.request(permission);
        Diagnostics.write(desktop.checked ? "notifications.enabled" : "notifications.denied");
      } else {
        desktop.checked = !await chrome.permissions.remove(permission);
        if (!desktop.checked) Diagnostics.write("notifications.disabled");
        else showFailure();
      }
    } catch {
      desktop.checked = await chrome.permissions.contains(permission);
      showFailure();
    } finally {
      desktop.disabled = false;
    }
  });
}

async function openSettings() {
  const quality = document.getElementById("quality");
  for (const value of qualityChoices) {
    quality.add(new Option(value === "auto" ? chrome.i18n.getMessage("quality_auto") : value, value));
  }
  const sync = document.getElementById("sync");
  const [values, state] = await Promise.all([
    BoostyChat.settings(), chrome.storage.local.get("syncPreferences"), configureNotifications()
  ]);
  sync.checked = Boolean(state.syncPreferences);
  for (const key of Object.keys(values)) bindPreference(key, values);
  configureFullLayoutWidthControl();

  // Changes from another settings window and browser sync use the same path.
  chrome.storage.onChanged.addListener(function(changes, area) {
    if (area !== "local") return;
    if (changes.syncPreferences) sync.checked = Boolean(changes.syncPreferences.newValue);
    for (const [key, change] of Object.entries(changes)) {
      if (!Object.hasOwn(values, key)) continue;
      const value = validPreference(key, change.newValue) ? change.newValue : BoostyChat.defaults[key];
      values[key] = value;
      showPreference(key, value);
    }
  });
  sync.addEventListener("change", async function() {
    sync.disabled = true;
    const enabled = sync.checked;
    try {
      if (!await chrome.runtime.sendMessage({type:"sync.set", enabled})) throw new Error("Sync failed");
      Diagnostics.write(enabled ? "sync.enabled" : "sync.disabled");
      document.getElementById("status").textContent = "";
    } catch {
      sync.checked = !enabled;
      showFailure();
    } finally {
      sync.disabled = false;
    }
  });
}
