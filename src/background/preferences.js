"use strict";

const bookmarkKey = /^position:[a-f0-9]{64}$/;
const bookmarkLimit = 200;
let syncQueue = Promise.resolve();
let nextCleanup = 0;

function queueSync(operation) {
  const result = syncQueue.then(operation);
  syncQueue = result.catch(function() { Diagnostics.write("sync.failed"); });
  return result;
}

function sharedPreference(key) {
  return key !== "logLevel" && key !== "autoUpdates" && Object.hasOwn(BoostyChat.defaults, key);
}

function isBookmark(value) {
  return Number.isSafeInteger(value?.seconds) && value.seconds >= 0 &&
    Number.isSafeInteger(value.updated) && value.updated > 0;
}

function trimBookmarks(data) {
  const entries = Object.entries(data).filter(function([key]) { return bookmarkKey.test(key); });
  entries.sort(function(left, right) { return (right[1]?.updated || 0) - (left[1]?.updated || 0); });
  const cutoff = Date.now() - 90 * 86400000;
  return entries.filter(function([, value], index) {
    return index >= bookmarkLimit || !isBookmark(value) || value.updated < cutoff;
  }).map(function([key]) { return key; });
}

async function prune(area) {
  const stale = trimBookmarks(await area.get(null));
  if (stale.length) await area.remove(stale);
}

async function mergeStorage() {
  const [local, cloud] = await Promise.all([chrome.storage.local.get(null), chrome.storage.sync.get(null)]);
  const merged = {};
  const legacy = BoostyChat.legacyEmotes({pageEmotes:cloud.pageEmotes ?? local.pageEmotes});
  for (const key of Object.keys(BoostyChat.defaults)) {
    if (!sharedPreference(key)) continue;
    if (validPreference(key, cloud[key])) merged[key] = cloud[key];
    else if (validPreference(key, local[key])) merged[key] = local[key];
    else merged[key] = validPreference(key, legacy[key]) ? legacy[key] : BoostyChat.defaults[key];
  }
  for (const [key, value] of [...Object.entries(local), ...Object.entries(cloud)]) {
    if (bookmarkKey.test(key) && isBookmark(value) && (!merged[key] || value.updated > merged[key].updated)) merged[key] = value;
  }
  const stale = trimBookmarks(merged);
  for (const key of stale) delete merged[key];
  if (stale.length) await Promise.all([chrome.storage.local.remove(stale), chrome.storage.sync.remove(stale)]);
  await chrome.storage.sync.set(merged);
  await chrome.storage.local.set(merged);
}

function setPreferenceSync(enabled) {
  return queueSync(async function() {
    if (typeof enabled !== "boolean") return false;
    if (enabled) await mergeStorage();
    await chrome.storage.local.set({syncPreferences:enabled});
    return true;
  });
}

async function mirrorChanges(keys, areaName) {
  const sync = (await chrome.storage.local.get("syncPreferences")).syncPreferences;
  if (sync) {
    const source = chrome.storage[areaName];
    const target = areaName === "local" ? chrome.storage.sync : chrome.storage.local;
    const [current, destination] = await Promise.all([source.get(keys), target.get(keys)]);
    const patch = {};
    for (const key of keys) {
      const value = current[key];
      if (bookmarkKey.test(key)) {
        if (isBookmark(value) && (!isBookmark(destination[key]) || destination[key].updated < value.updated)) patch[key] = value;
      } else if (validPreference(key, value) && destination[key] !== value) {
        patch[key] = value;
      }
    }
    if (Object.keys(patch).length) await target.set(patch);
  }
  if (Date.now() >= nextCleanup && keys.some(function(key) { return bookmarkKey.test(key); })) {
    nextCleanup = Date.now() + 3600000;
    await prune(chrome.storage.local);
    if (sync) await prune(chrome.storage.sync);
  }
}

chrome.storage.onChanged.addListener(function(changes, areaName) {
  if (areaName !== "local" && areaName !== "sync") return;
  const keys = Object.keys(changes).filter(function(key) { return sharedPreference(key) || bookmarkKey.test(key); });
  if (keys.length) queueSync(function() { return mirrorChanges(keys, areaName); });
});
