"use strict";

const releaseAlarm = "boosty-plus-releases";
const releasePeriodMinutes = 12 * 60;
const releasePeriodMs = releasePeriodMinutes * 60000;
const releaseEndpoint = "https://api.github.com/repos/" + Releases.repository + "/releases/latest";
const releaseNotification = "bp-release";
let pendingReleaseCheck;

async function requestLatestRelease() {
  const response = await fetch(releaseEndpoint, {
    credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
    cache: "no-store", signal: AbortSignal.timeout(10000)
  });
  if (response.status === 404) return {error: "missing", tag: null};
  if (response.status === 429 || response.status === 403) {
    const delay = Number(response.headers.get("retry-after")) * 1000;
    const reset = Number(response.headers.get("x-ratelimit-reset")) * 1000 - Date.now();
    const wait = delay > 0 ? delay : reset > 0 ? reset : 60000;
    return {error: "limited", retryAt: Date.now() + Math.min(wait, releasePeriodMs)};
  }
  if (!response.ok) throw new Error("Release check failed");
  const data = await readJson(response);
  if (data?.draft !== false || data.prerelease !== false || !Releases.version(data.tag_name)) {
    return {error: "invalid", tag: null};
  }
  return {tag: data.tag_name, checkedAt: Date.now()};
}

async function refreshReleaseBadge() {
  const [settings, state] = await Promise.all([BoostyChat.settings(), chrome.storage.local.get("releaseCheck")]);
  const available = Releases.available(state.releaseCheck?.tag);
  await chrome.action.setBadgeText({text: settings.updateBadge && available ? "NEW" : ""});
}

async function notifyRelease(release) {
  if (!await chrome.permissions.contains({permissions: ["notifications"]})) return;
  await chrome.notifications.create(releaseNotification, {
    type: "basic",
    iconUrl: chrome.runtime.getURL("public/icons/icon.png"),
    title: "Boosty PLUS " + release.version,
    message: chrome.i18n.getMessage("release_notification")
  });
}

async function runReleaseCheck(manual) {
  const {releaseCheck: previous = {}, autoUpdates} = await chrome.storage.local.get(["releaseCheck", "autoUpdates"]);
  const now = Date.now();
  if (previous.retryAt > now) return previous;
  if (!manual && autoUpdates === false) return previous;
  Diagnostics.write("updates.checking");
  let result;
  try {
    result = await requestLatestRelease();
  } catch {
    result = {error: "offline"};
  }

  // Сохраняем ссылку на найденную версию при временном сбое сети.
  const state = {tag: previous.tag || null, attemptedAt: now, ...result};
  const release = Releases.available(state.tag);
  const isNew = release && previous.seenVersion !== release.version;
  state.seenVersion = release?.version || previous.seenVersion || null;
  await chrome.storage.local.set({releaseCheck: state});
  Diagnostics.write(state.error ? "updates.failed" : release ? "updates.available" : "updates.current");
  await refreshReleaseBadge();
  if (!manual && isNew && !state.error) {
    try {
      await notifyRelease(release);
    } catch {
      Diagnostics.write("notifications.failed");
    }
  }
  return state;
}

function checkRelease(manual) {
  if (!pendingReleaseCheck) {
    pendingReleaseCheck = runReleaseCheck(manual).finally(function() { pendingReleaseCheck = null; });
  }
  return pendingReleaseCheck;
}

async function scheduleReleases() {
  const {autoUpdates, releaseCheck} = await chrome.storage.local.get(["autoUpdates", "releaseCheck"]);
  await refreshReleaseBadge();
  if (autoUpdates === false) {
    await chrome.alarms.clear(releaseAlarm);
    return;
  }
  const now = Date.now();
  const due = Math.min(now, releaseCheck?.attemptedAt || 0) + releasePeriodMs;
  await chrome.alarms.create(releaseAlarm, {
    when: due > now ? due : now + releasePeriodMs, periodInMinutes: releasePeriodMinutes
  });
  if (due <= now) await checkRelease(false);
}

function releaseFailure() {
  Diagnostics.write("updates.failed");
}

function startReleaseChecks() {
  scheduleReleases().catch(releaseFailure);
}

chrome.runtime.onInstalled.addListener(startReleaseChecks);
chrome.runtime.onStartup.addListener(startReleaseChecks);
chrome.alarms.onAlarm.addListener(function(alarm) {
  if (alarm.name === releaseAlarm) startReleaseChecks();
});
chrome.storage.onChanged.addListener(function(changes, area) {
  if (area !== "local") return;
  if (changes.autoUpdates) startReleaseChecks();
  else if (changes.updateBadge) refreshReleaseBadge().catch(releaseFailure);
});

function onReleaseClick(id) {
  if (id !== releaseNotification) return;
  chrome.storage.local.get("releaseCheck").then(function(state) {
    const release = Releases.available(state.releaseCheck?.tag);
    if (release) return chrome.tabs.create({url: release.url});
  }).catch(releaseFailure);
}

function listenForReleaseClicks() {
  const event = chrome.notifications?.onClicked;
  if (event && !event.hasListener(onReleaseClick)) event.addListener(onReleaseClick);
}

listenForReleaseClicks();
chrome.permissions.onAdded.addListener(listenForReleaseClicks);
