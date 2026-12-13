"use strict";

const cache = new Map();
const ttl = 15 * 60 * 1000;
const maxBytes = 6 * 1024 * 1024;
const imageRules = {
  "7tv": /^https:\/\/cdn\.7tv\.app\/emote\/[a-z\d_-]+\/[\w.-]+$/i,
  twitch: /^https:\/\/static-cdn\.jtvnw\.net\/emoticons\/v2\/[\w-]+\/(?:default|static|animated)\/(?:light|dark)\/[123]\.0$/,
  bttv: /^https:\/\/cdn\.betterttv\.net\/emote\/[\w-]+\/[\w.-]+$/,
  ffz: /^https:\/\/cdn\.frankerfacez\.com\/(?:emote|emoticon)\/\d+\/(?:animated\/)?[124]$/
};

async function readJson(response) {
  const reader = response.body.getReader();
  const buffer = [];
  let size = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.length;
    if (size > maxBytes) {
      await reader.cancel();
      throw new Error("Response too large");
    }
    buffer.push(part.value);
  }
  return JSON.parse(await new Blob(buffer).text());
}

function emoteSources(sizes) {
  const src = sizes[2] || sizes[1] || sizes[3] || sizes[4];
  const previewSrc = [sizes[3], sizes[4]].find(function(url) {
    return url && url !== src;
  });
  const result = {src};
  if (previewSrc) result.previewSrc = previewSrc;
  if (sizes[1] && sizes[1] !== src) result.fallbackSrc = sizes[1];
  return result;
}

async function fetchPublicSets(path, providers) {
  const url = "https://emotes.adamcy.pl/v2/" + path + "/emotes/" + providers.join(",") + "?scales=1,2,3,4";
  const response = await fetch(url, {
    credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(9000)
  });
  if (!response.ok) throw new Error(String(response.status));
  const data = await readJson(response);
  if (!Array.isArray(data.emotes)) throw new Error("Invalid catalog");
  const entries = [];
  for (const item of data.emotes.slice(0, 12000)) {
    if (!item || !providers.includes(item.provider) || typeof item.code !== "string" ||
        !/^[^\s\p{C}]{1,100}$/u.test(item.code) || !Array.isArray(item.images)) continue;
    const images = item.images.filter(function(image) {
      return image && typeof image.url === "string" && imageRules[item.provider].test(image.url);
    });
    const img = images.find(function(image) { return image.animated === true; }) || images[0];
    if (!img) continue;
    const sizes = {};
    for (const image of images) {
      if (image.format !== img.format || image.theme !== img.theme ||
          Boolean(image.animated) !== Boolean(img.animated)) continue;
      const scale = Number(image.scale);
      if ([1, 2, 3, 4].includes(scale)) sizes[scale] ||= image.url;
    }
    const sources = emoteSources(sizes);
    entries.push({
      name: item.code, provider: item.provider, overlay: item.zero_width === true,
      ...(sources.src ? sources : {src: img.url})
    });
  }
  const partial = data.providers?.some(function(provider) { return provider.status === "unavailable" || provider.status === "degraded"; });
  return {entries, partial: Boolean(partial)};
}

async function fetchCatalog(path, providers) {
  const tasks = [];
  const otherProviders = providers.filter(function(provider) { return provider !== "ffz"; });
  if (otherProviders.length) tasks.push(fetchPublicSets(path, otherProviders));
  if (providers.includes("ffz")) {
    tasks.push(fetchFfzSet(path).catch(async function() {
      const fallback = await fetchPublicSets(path, ["ffz"]);
      return {entries: fallback.entries, partial: true};
    }));
  }
  const sets = await Promise.allSettled(tasks);
  const entries = [];
  let partial = false;
  for (const set of sets) {
    if (set.status === "rejected") { partial = true; continue; }
    entries.push(...set.value.entries);
    partial ||= set.value.partial;
  }
  return {entries, partial};
}

function cached(path, providers) {
  const key = path + "/" + providers.join(",");
  const previous = cache.get(key);
  if (previous && previous.until > Date.now()) {
    return previous.promise;
  }
  if (cache.size >= 24) cache.delete(cache.keys().next().value);
  const entry = {until: Date.now() + ttl};
  entry.promise = fetchCatalog(path, providers).then(function(result) {
    if (result.partial) entry.until = Date.now() + 60000;
    return result;
  }).catch(function() {
    entry.until = Date.now() + 30000;
    return {entries: [], partial: true};
  });
  cache.set(key, entry);
  return entry.promise;
}

async function catalogs(message, sender) {
  const page = new URL(sender.url);
  const embed = /^\/embed\/([a-z0-9_]{1,25})\/chat\/?$/.exec(page.pathname);
  const boosty = page.origin === "https://boosty.to" && sender.frameId === 0;
  const twitch = page.origin === "https://www.twitch.tv" && sender.frameId > 0 &&
    embed && page.searchParams.get("parent") === "boosty.to";
  if (!boosty && !twitch) return null;
  const name = message.channel;
  if (typeof name !== "string" || (name && BoostyChat.channel(name) !== name)) return null;
  const settings = await BoostyChat.settings({channels:true});
  if (twitch && name && name !== embed[1] && !settings.emoteChannels.includes(name)) return null;
  const providers = BoostyChat.providers.filter(function(provider) { return settings[provider]; });
  if (twitch ? !settings.twitchEmotes : !BoostyChat.pageEmotesEnabled(settings, page.pathname)) return null;
  if (!providers.length) return {entries: [], partial: false};
  const result = await cached(name ? "channels/" + name : "global", providers);
  if (boosty && name && BoostyChat.stream(page.pathname) && settings.autodetect && settings.messageEmotes &&
      !settings.emoteChannels.includes(name) && result.entries.length) {
    await rememberStreamSet(name, result, providers);
  }
  return result;
}

// Only public logins survive a restart. Catalog images and message text are never persisted.
let lastSavedSet = null;
let savingSets = Promise.resolve();

function recentNames(names) {
  return BoostyChat.pinnedChannels(names).slice(0, 3);
}

function rememberStreamSet(channel, result, providers) {
  savingSets = savingSets.then(async function() {
    if (lastSavedSet === result) return;
    const [{streamSets = []}, {recentStreamChannels}] = await Promise.all([
      chrome.storage.session.get("streamSets"), chrome.storage.local.get("recentStreamChannels")
    ]);
    const entries = [];
    let size = 0;
    for (const item of result.entries) {
      size += JSON.stringify(item).length;
      if (size > 600000) break;
      entries.push(item);
    }
    const others = streamSets.filter(function(set) { return set.channel !== channel; });
    const set = {channel, entries, providers, until:Date.now() + (result.partial ? 60000 : ttl)};
    await chrome.storage.session.set({streamSets:[set, ...others.slice(0, 2)]});
    const names = [channel, ...recentNames(recentStreamChannels), ...others.map(function(item) { return item.channel; })];
    await chrome.storage.local.set({recentStreamChannels:recentNames(names)});
    lastSavedSet = result;
  }).catch(function() { Diagnostics.write("history.cacheFailed"); });
  return savingSets;
}

async function historyCatalog(sender) {
  if (!BoostyChat.messages(new URL(sender.url).pathname)) return null;
  const settings = await BoostyChat.settings({channels:true});
  if (!settings.messageEmotes || !settings.autodetect) return null;
  const providers = BoostyChat.providers.filter(function(provider) { return settings[provider]; });
  if (!providers.length) return null;
  await savingSets;
  const [{streamSets = []}, {recentStreamChannels}] = await Promise.all([
    chrome.storage.session.get("streamSets"), chrome.storage.local.get("recentStreamChannels")
  ]);
  const names = recentNames(recentStreamChannels ?? streamSets.map(function(set) { return set.channel; }));
  const channels = names.filter(function(name) { return !settings.emoteChannels.includes(name); });
  const sets = await Promise.all(channels.map(function(name) {
    const saved = streamSets.find(function(set) { return set.channel === name; });
    if (saved?.until > Date.now() && providers.every(function(id) { return saved.providers.includes(id); })) return saved;
    return cached("channels/" + name, providers);
  }));
  const codes = new Map();
  for (const set of sets) {
    for (const item of set.entries) {
      if (!settings[item.provider]) continue;
      const previous = codes.get(item.name);
      if (!codes.has(item.name)) codes.set(item.name, item);
      else if (previous?.src !== item.src) codes.set(item.name, null);
    }
  }
  const entries = Array.from(codes.values()).filter(Boolean);
  return {entries, partial:sets.some(function(set) { return set.partial; })};
}
