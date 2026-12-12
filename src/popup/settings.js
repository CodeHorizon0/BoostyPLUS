"use strict";

function showFailure() {
  document.getElementById("status").textContent = chrome.i18n.getMessage("save_failed");
  Diagnostics.write("settings.failed");
}

async function openSettings() {
  const quality = document.getElementById("quality");
  for (const value of qualityChoices) quality.add(new Option(value === "auto" ? chrome.i18n.getMessage("quality_auto") : value, value));
  const values = await BoostyChat.settings();
  for (const [key, saved] of Object.entries(values)) {
    const input = document.getElementById(key);
    const checkbox = input.type === "checkbox";
    if (checkbox) input.checked = saved;
    else input.value = saved;
    input.addEventListener("change", async function() {
      const value = checkbox ? input.checked : (input.type === "range" ? input.valueAsNumber : input.value);
      if (!validPreference(key, value)) { input.value = values[key]; return; }
      input.disabled = true;
      try {
        await chrome.storage.local.set({[key]: value});
        values[key] = value;
        document.getElementById("status").textContent = "";
        const result = checkbox ? Number(value) : input.type === "range" ? value : null;
        Diagnostics.write("settings.saved." + key, result);
      } catch {
        if (checkbox) input.checked = values[key];
        else input.value = values[key];
        showFailure();
      } finally { input.disabled = false; }
    });
  }
  configureFullLayoutWidthControl(values.layoutWidth, values.widescreen);
  const desktop = document.getElementById("desktopUpdates");
  const notificationPermission = {permissions: ["notifications"]};
  desktop.checked = await chrome.permissions.contains(notificationPermission);
  desktop.addEventListener("change", async function() {
    try {
      if (desktop.checked) {
        desktop.checked = await chrome.permissions.request(notificationPermission);
        Diagnostics.write(desktop.checked ? "notifications.enabled" : "notifications.denied");
      } else {
        desktop.checked = !await chrome.permissions.remove(notificationPermission);
        if (!desktop.checked) Diagnostics.write("notifications.disabled");
        else showFailure();
      }
    } catch {
      desktop.checked = await chrome.permissions.contains(notificationPermission);
      showFailure();
    }
  });
  const sync = document.getElementById("sync");
  sync.checked = Boolean((await chrome.storage.local.get("syncPreferences")).syncPreferences);
  sync.addEventListener("change", async function() {
    sync.disabled = true;
    try {
      if (!await chrome.runtime.sendMessage({type:"sync.set", enabled:sync.checked})) throw new Error("Sync failed");
      Diagnostics.write(sync.checked ? "sync.enabled" : "sync.disabled");
      const merged = await BoostyChat.settings();
      Object.assign(values, merged);
      for (const [key, value] of Object.entries(merged)) {
        const input = document.getElementById(key);
        if (input.type === "checkbox") input.checked = value;
        else input.value = value;
      }
      document.getElementById("layoutWidth").disabled = !values.widescreen;
      updateFullLayoutWidthValue(values.layoutWidth);
    } catch { sync.checked = !sync.checked; showFailure(); }
    finally { sync.disabled = false; }
  });
  await chrome.action.setBadgeText({text:""});
}

