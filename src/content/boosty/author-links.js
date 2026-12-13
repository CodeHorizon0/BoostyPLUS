"use strict";

const AuthorLinks = (function() {
  const card = '[class*="AuthorCard-scss--module_root_"]';
  const about = '[class*="AboutAuthor-scss--module_content"],[class*="AuthorCard-scss--module_description_"],[class*="BlogDescription-scss--module_root_"]';
  const stream = '[class*="AboutStream-scss--module_description_"],[class*="StreamPanel-scss--module_author_"]';
  const social = '[class*="AuthorCard-scss--module_socialLinks_"],' +
    ':is(' + card + ',' + about + ',' + stream + ') [class*="SocialLinks-scss--module_root_"]';
  const areas = [social, about, stream].join(",");
  const excluded = '[class*="Chat-scss--module_root_"],[class*="Post-scss--module_root_"],[class*="CommentView"],' +
    '[class*="Dialogue"],[class*="Recommendation"],[contenteditable="true"],button,script,style';
  const seen = new WeakMap();
  const prefix = "authorSocial:";

  function key(owner) {
    return prefix + owner;
  }

  function isKey(name) {
    return name.startsWith(prefix);
  }

  function parseLink(value) {
    const raw = value.trim();
    const url = /^(?:www\.|m\.)?twitch\.tv\//i.test(raw) ? "https://" + raw : raw;
    if (!/^https?:\/\//i.test(url)) return "";
    const profileTab = /\/(?:about|schedule|videos|clips)\/?(?=[?#]|$)/i;
    return BoostyChat.channel(url.replace(profileTab, ""));
  }

  function parseText(text, names) {
    const urls = /(?:^|[\s(\[<«"'|,;:])((?:https?:\/\/)?(?:www\.|m\.)?twitch\.tv\/[a-z\d_]{1,25}(?:\/(?:about|schedule|videos|clips))?\/?)(?=[?#]|[.,!]*(?:$|[\s)\]>»"'|,;]))/gi;
    const handles = /(?:^|\s)(?:twitch|твич)\s*[:=-]?\s*@([a-z\d_]{1,25})(?!\w)/gi;
    const label = /^(?:twitch|твич)\s*[:=]\s*([a-z\d_]{1,25})$/i.exec(text.trim());
    const labeledLogin = BoostyChat.channel(label?.[1]);
    if (labeledLogin) names.add(labeledLogin);
    for (const match of text.matchAll(urls)) {
      const login = parseLink(match[1]);
      if (login) names.add(login);
    }
    for (const match of text.matchAll(handles)) {
      const login = BoostyChat.channel(match[1]);
      if (login) names.add(login);
    }
  }

  // Boosty can keep the previous profile mounted during navigation.
  function belongsTo(node, value, owner) {
    const previous = seen.get(node);
    if (previous && previous.owner !== owner && previous.value === value) return false;
    seen.set(node, {owner, value});
    return true;
  }

  function collect(selector, owner, includeText = false) {
    const names = new Set();
    for (const area of document.querySelectorAll(selector)) {
      if (area.closest(excluded)) continue;
      const profile = area.closest(card)?.querySelector('a[href][class*="authorName" i],a[href][class*="avatar" i]');
      if (profile) {
        let url;
        try { url = new URL(profile.href); } catch { continue; }
        if (url.origin !== location.origin || BoostyChat.profileOwner(url.pathname) !== owner) continue;
      }
      for (const link of area.querySelectorAll("a[href]")) {
        if (link.closest(excluded)) continue;
        const href = link.getAttribute("href");
        if (!belongsTo(link, href, owner)) continue;
        const login = parseLink(href.startsWith("//") ? link.href : href);
        if (login) names.add(login);
      }
      if (!includeText) continue;
      const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (!/twitch|твич/i.test(node.data) || node.parentElement.closest("a," + excluded)) continue;
        if (belongsTo(node, node.data, owner)) parseText(node.data, names);
      }
    }
    return names;
  }

  function unique(names) {
    return names.size === 1 ? names.values().next().value : "";
  }

  function detect(owner, cached = "") {
    if (!owner || owner !== location.pathname.split("/")[1]?.toLowerCase()) return "";
    // Track both sources even when one wins. Either can outlive the old route.
    const linked = collect(social, owner);
    const description = collect(about, owner, true);
    if (cached) return cached;
    if (linked.size) return unique(linked);
    if (description.size) return unique(description);
    return BoostyChat.stream(location.pathname) ? unique(collect(stream, owner, true)) : "";
  }

  function changed(records) {
    for (const record of records) {
      const target = record.target.nodeType === Node.TEXT_NODE ? record.target.parentElement : record.target;
      if (target?.closest?.(areas)) return true;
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
    let last = "";
    const observer = new MutationObserver(function(records) {
      if (!frame && changed(records)) frame = requestAnimationFrame(save);
    });

    async function save() {
      frame = 0;
      if (!owner || owner !== BoostyChat.profileOwner(location.pathname)) return;
      const channel = detect(owner);
      if (!channel || channel === last) return;
      const token = revision;
      last = channel;
      try {
        await chrome.storage.local.set({[key(owner)]:channel});
        Diagnostics.write("channel.autoSaved");
      } catch {
        if (revision === token && last === channel) last = "";
        Diagnostics.write("channel.saveFailed");
      }
    }

    async function route() {
      const token = ++revision;
      observer.disconnect();
      cancelAnimationFrame(frame);
      frame = 0;
      owner = BoostyChat.profileOwner(location.pathname);
      if (!owner) return;
      const name = key(owner);
      const [prefs, stored] = await Promise.all([BoostyChat.settings(), chrome.storage.local.get(name)]);
      if (revision !== token || !prefs.autodetect) return;
      last = BoostyChat.channel(stored[name]);
      observer.observe(document.body, {
        subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:["href", "class"]
      });
      save();
    }

    chrome.storage.onChanged.addListener(function(changes, area) {
      if (area === "local" && Object.hasOwn(changes, "autodetect")) route();
    });
    navigation.addEventListener("currententrychange", route);
    route();
  }

  return {key, isKey, detect, changed, watchProfile};
})();
