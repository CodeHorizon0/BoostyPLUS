"use strict";

async function fetchFfzSet(scope) {
  const global = scope === "global";
  const path = global ? "set/global" : "room/" + scope.slice("channels/".length);
  const response = await fetch("https://api.frankerfacez.com/v1/" + path, {
    credentials:"omit", redirect:"error", referrerPolicy:"no-referrer", signal:AbortSignal.timeout(6000)
  });
  if (!global && response.status === 404) return {entries:[], partial:false};
  if (!response.ok) throw new Error("FFZ unavailable");
  const data = await readJson(response);
  const entries = [];
  for (const set of Object.values(data.sets || {})) {
    for (const item of set.emoticons || []) {
      if (entries.length >= 12000) break;
      if (!Number.isSafeInteger(item.id) || item.id < 1 || typeof item.name !== "string" ||
          !/^[^\s\p{C}]{1,100}$/u.test(item.name)) continue;
      const animated = [1, 2, 4].some(function(scale) { return item.animated?.[scale]; });
      const variants = animated ? item.animated : item.urls;
      const base = "https://cdn.frankerfacez.com/emote/" + item.id + (animated ? "/animated/" : "/");
      const sizes = {};
      for (const scale of [1, 2, 4]) {
        if (variants?.[scale]) sizes[scale] = base + scale;
      }
      if (!sizes[1] && !sizes[2] && !sizes[4]) sizes[1] = base + 1;
      entries.push({
        name:item.name, ...emoteSources(sizes), provider:"ffz", overlay: Boolean(item.modifier),
        flags: item.modifier && Number.isInteger(item.modifier_flags) ? item.modifier_flags & 0x3ffff : 0
      });
    }
  }
  return {entries, partial:false};
}
