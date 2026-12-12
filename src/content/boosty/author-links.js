"use strict";

const AuthorLinks = (function() {
  const about = '[class*="AboutAuthor-scss--module_content"],[class*="AboutStream-scss--module_description_"],[class*="StreamPanel-scss--module_author_"]';
  const social = '[class*="AuthorCard-scss--module_socialLinks_"],' +
    ':is([class*="AuthorCard-scss--module_root_"],' + about + ') [class*="SocialLinks-scss--module_root_"]';
  const areas = social + "," + about;
  const excluded = '[class*="Chat-scss--module_root_"], [class*="Post-scss--module_root_"], [class*="CommentView"], [class*="DialogueChat"], [class*="Recommendation"]';
  const seen = new WeakMap();

  function collect(selector, owner) {
    const names = new Set();
    let present = false;
    for (const area of document.querySelectorAll(selector)) {
      if (area.closest(excluded)) continue;
      const card = area.closest('[class*="AuthorCard-scss--module_root_"]');
      const profile = card?.querySelector('a[href^="/"][class*="authorName" i], a[href^="/"][class*="avatar" i]');
      if (profile && new URL(profile.href).pathname.replace(/^\/|\/$/g, "").toLowerCase() !== owner) continue;
      present = true;
      for (const link of area.querySelectorAll("a[href]")) {
        // Old author DOM may still be mounted when the SPA changes its URL.
        const href = link.href;
        const previous = seen.get(link);
        if (!profile && previous && previous.href === href && previous.owner !== owner) continue;
        seen.set(link, {owner, href});
        const channel = BoostyChat.channel(href);
        if (channel) names.add(channel);
      }
    }
    return {present, names};
  }

  function unique(names) {
    return names.size === 1 ? names.values().next().value : "";
  }

  function detect(owner, cached = "") {
    if (!owner || owner !== location.pathname.split("/")[1]?.toLowerCase()) return "";
    const linked = collect(social, owner);
    if (linked.names.size) return unique(linked.names);
    if (!linked.present && cached) return cached;
    return unique(collect(about, owner).names);
  }

  function changed(records) {
    for (const record of records) {
      if (record.target.closest?.(areas)) return true;
      for (const node of [...record.addedNodes, ...record.removedNodes]) {
        if (node.nodeType === 1 && (node.matches(areas) || node.querySelector(areas))) return true;
      }
    }
    return false;
  }

  function watchProfile() {
    let owner = "";
    let frame = 0;
    let revision = 0;
    let last;
    let hadCard = false;
    const observer = new MutationObserver(function(records) {
      if (!frame && changed(records)) frame = requestAnimationFrame(save);
    });

    function save() {
      frame = 0;
      const mounted = Array.from(document.querySelectorAll(social)).some(function(area) {
        return !area.closest(excluded);
      });
      if (!mounted && !hadCard) return;
      hadCard = mounted;
      const channel = unique(collect(social, owner).names);
      if (channel === last) return;
      last = channel;
      const token = revision;
      chrome.runtime.sendMessage({type: "social.save", owner, channel}).then(function(ok) {
        if (!ok && revision === token && last === channel) last = undefined;
      }, function() {
        if (revision === token && last === channel) last = undefined;
      });
    }

    async function route() {
      const token = ++revision;
      observer.disconnect();
      cancelAnimationFrame(frame);
      frame = 0;
      last = undefined;
      hadCard = false;
      owner = BoostyChat.profileOwner(location.pathname);
      if (!owner) return;
      const prefs = await BoostyChat.settings();
      if (revision !== token || !prefs.autodetect) return;
      observer.observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ["href", "class"]});
      save();
    }

    chrome.storage.onChanged.addListener(function(changes, area) {
      if (area === "local" && Object.hasOwn(changes, "autodetect")) route();
    });
    navigation.addEventListener("currententrychange", route);
    route();
  }

  return {detect, changed, watchProfile};
})();
