"use strict";

const AuthorLinks = (function() {
  const card = '[class*="AuthorCard-scss--module_root_"],[class*="AuthorCard-scss--module_block_"]';
  const about = '[class*="AboutAuthor-scss--module_content"],[class*="AuthorCard-scss--module_description_"],[class*="BlogDescription-scss--module_root_"]';
  const stream = '[class*="AboutStream-scss--module_description_"],[class*="StreamPanel-scss--module_author_"]';
  const social = '[class*="AuthorCard-scss--module_socialLinks_"],' +
    ':is(' + card + ',' + about + ',' + stream + ') [class*="SocialLinks-scss--module_root_"]';
  const areas = [card, social, about, stream].join(",");
  const excluded = '[class*="Chat-scss--module_root_"],[class*="Post-scss--module_root_"],[class*="CommentView"],' +
    '[class*="Dialogue"],[class*="Recommendation"],[contenteditable="true"],button,script,style';
  const seen = new WeakMap();
  let lastEvidence = "";
  function userId(root) {
    if (!root) return "";
    const explicit = root.getAttribute("data-user-id");
    if (/^\d{1,20}$/.test(explicit || "")) return explicit;
    const ids = new Set();
    for (const img of root.querySelectorAll('img[src*="/user/"]')) {
      if (img.closest('[class*="SocialLinks"],[class*="Recommendation"],[class*="Post-scss--module_root_"]')) continue;
      let url;
      try { url = new URL(img.src); } catch { continue; }
      if (url.origin !== "https://images.boosty.to") continue;
      const match = /^\/user\/(\d{1,20})\/avatar\/?$/.exec(url.pathname);
      if (match) ids.add(match[1]);
    }
    return unique(ids);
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

  function matchesOwner(container, owner) {
    if (container.closest(excluded)) return false;
    const profile = container.querySelector('a[href^="/"][class*="authorName" i],a[href^="/"][class*="avatar" i]');
    if (!profile) return true;
    try {
      const url = new URL(profile.href);
      return url.origin === location.origin && BoostyChat.profileOwner(url.pathname) === owner;
    } catch { return false; }
  }

  function profileId(owner) {
    const cards = document.querySelectorAll(card);
    return cards.length === 1 && matchesOwner(cards[0], owner) ? userId(cards[0]) : "";
  }

  function collect(selector, owner, includeText = false) {
    const names = new Set();
    const ids = new Set();
    for (const area of document.querySelectorAll(selector)) {
      if (area.closest(excluded)) continue;
      const container = area.closest(card);
      if (container && !matchesOwner(container, owner)) continue;
      const id = userId(container);
      const before = names.size;
      for (const link of area.querySelectorAll("a[href]")) {
        if (link.closest(excluded)) continue;
        const href = link.getAttribute("href");
        if (!belongsTo(link, href, owner)) continue;
        const login = parseLink(href.startsWith("//") ? link.href : href);
        if (login) names.add(login);
      }
      if (id && names.size > before) ids.add(id);
      if (!includeText) continue;
      const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (!/twitch|твич/i.test(node.data) || node.parentElement.closest("a," + excluded)) continue;
        if (belongsTo(node, node.data, owner)) parseText(node.data, names);
      }
      if (id && names.size > before) ids.add(id);
    }
    return {names, id:unique(ids)};
  }

  function unique(names) {
    return names.size === 1 ? names.values().next().value : "";
  }

  function detect(owner) {
    if (!owner || owner !== BoostyChat.author(location.pathname)) return "";
    const profile = BoostyChat.profileOwner(location.pathname);
    const linked = collect(social, owner);
    const description = collect(about, owner, true);
    const found = linked.names.size ? linked : description;
    const login = unique(found.names);
    const saved = AuthorChannels.saved(owner);
    const isStream = BoostyChat.stream(location.pathname);
    if (login && !isStream && (profile || !saved || saved === login)) {
      const source = profile ? (linked.names.size ? "social" : "description") : "card";
      const id = found.id || (profile ? profileId(owner) : "");
      // A stale tab must not re-save its unchanged DOM over a newer discovery.
      const evidence = [owner, source, login, id].join("|");
      if (evidence !== lastEvidence || !saved) {
        lastEvidence = evidence;
        void AuthorChannels.remember(owner, login, source, id);
      }
    }
    const current = AuthorChannels.saved(owner);
    if (current) return current;
    if (found.names.size) return login;
    return isStream ? unique(collect(stream, owner, true).names) : "";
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

  function watchProfile(enabled) {
    function scan() {
      const owner = BoostyChat.author(location.pathname);
      if (enabled && owner && !BoostyChat.stream(location.pathname) && PageSession.active()) detect(owner);
    }

    // A background tab may not get an animation frame before Boosty changes routes.
    const observer = new MutationObserver(function(records) {
      if (changed(records)) scan();
    });
    function route() {
      observer.disconnect();
      if (!enabled || !BoostyChat.author(location.pathname) || BoostyChat.stream(location.pathname)) return;
      observer.observe(document.body, {
        subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:["href", "class", "src", "data-user-id"]
      });
      scan();
    }
    chrome.storage.onChanged.addListener(function(changes, area) {
      if (area !== "local" || !changes.autodetect || !PageSession.active()) return;
      enabled = changes.autodetect.newValue !== false;
      route();
    });
    PageSession.cleanup(function() { observer.disconnect(); });
    PageSession.listen(navigation, "navigate", scan);
    PageSession.listen(navigation, "currententrychange", route);
    PageSession.listen(window, "pagehide", scan);
    route();
  }

  return {detect, changed, watchProfile, userId};
})();
