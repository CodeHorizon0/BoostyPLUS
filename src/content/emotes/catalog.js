"use strict";

const emptyCatalog = new Map();
const localBoostyEmotes = new Map();
for (const [id, src] of boostyImages) {
  const name = ":" + id + ":";
  localBoostyEmotes.set(name, {name, src, provider:"boosty"});
}
const catalogRequests = new Map();
const mergedCatalogs = new Map();

// Share each set between posts, even when their primary channels differ.
function requestEmoteSet(channel, providers) {
  const key = channel + "|" + providers.join(",");
  const previous = catalogRequests.get(key);
  if (previous && previous.expires > Date.now()) {
    Diagnostics.write("catalog.cacheHit");
    return previous.promise;
  }
  if (catalogRequests.size >= 24) catalogRequests.delete(catalogRequests.keys().next().value);
  const entry = {expires:Date.now() + 900000};
  entry.promise = chrome.runtime.sendMessage({type:"catalog", channel}).catch(function() {
    return null;
  }).then(function(result) {
    const partial = !result || result.partial;
    if (!result) Diagnostics.write("catalog.failed");
    else Diagnostics.write(partial ? "catalog.partial" : "catalog.loaded", result.entries.length);
    if (partial) entry.expires = Date.now() + 60000;
    return {channel, entries:result?.entries || [], partial};
  });
  catalogRequests.set(key, entry);
  return entry.promise;
}

async function getEmoteCatalog(channels, providers, local) {
  const sets = await Promise.all([...channels, ""].map(function(channel) {
    return requestEmoteSet(channel, providers);
  }));
  const key = JSON.stringify([channels, providers, local.size]);
  const previous = mergedCatalogs.get(key);
  if (previous && sets.every(function(set, index) { return set === previous.sets[index]; })) return previous;
  // Messages contain plain codes. Keep all variants for the picker, but resolve
  // a code to the primary channel, then pinned channels in order, then global.
  const catalog = new Map(local);
  for (const set of sets) {
    for (const item of set.entries) {
      if (!catalog.has(item.name)) catalog.set(item.name, item);
    }
  }
  const result = {catalog, sets, partial:sets.some(function(set) { return set.partial; })};
  if (mergedCatalogs.size >= 12) mergedCatalogs.delete(mergedCatalogs.keys().next().value);
  mergedCatalogs.set(key, result);
  return result;
}

// No message text, contact identifiers or search terms leave the page.
async function recentHistoryCodes() {
  const entries = await chrome.runtime.sendMessage({type:"history.catalog"}).catch(function() { return null; });
  if (!Array.isArray(entries)) return null;
  const codes = new Map();
  for (const item of entries) codes.set(item.name, item);
  Diagnostics.write("history.cachedCodes", codes.size);
  return codes;
}
