"use strict";

function startMediaRegistry() {
  const hostSelector = "vk-video-player, .shadow-root-container";
  const mediaSelector = "audio,video";
  const chatSelector = '[data-bc-chat], [class*="Chat-scss--module_root_"], [class*="ChatBoxBase-scss--module_root_"]';
  const watchedSelector = hostSelector + ",audio,video,.controls-right,.item-quality,[class*='AppAudioPlayer-scss--module_top_']";
  const players = new Map();
  const shadows = new Map();
  const probedHosts = new WeakSet();
  let settings;
  let revision = 0;
  let frame = 0;
  let skipMedia = false;

  function inChat(node) {
    while (node) {
      if (node.closest(chatSelector)) return true;
      node = node.getRootNode().host;
    }
    return false;
  }

  function isPlayer(media) {
    if (inChat(media)) return false;
    if (media.localName === "video" || media.controls) return true;
    if (media.closest('[class*="AudioPlayer-scss--module_root_"], [data-audio-id]')) return true;
    return Boolean(document.querySelector('[class*="AppAudioPlayer-scss--module_top_"]'));
  }

  function probeLateRoot(host) {
    if (probedHosts.has(host)) return;
    probedHosts.add(host);
    const delays = [50, 200, 750, 2000, 5000];
    function probe(index) {
      if (!host.isConnected || shadows.has(host)) return;
      if (host.shadowRoot) schedule();
      else if (index < delays.length) setTimeout(probe, delays[index], index + 1);
    }
    probe(0);
  }

  function scan(root) {
    for (const host of root.querySelectorAll(hostSelector)) {
      if (inChat(host)) continue;
      if (!host.shadowRoot) {
        probeLateRoot(host);
        continue;
      }
      if (!shadows.has(host)) {
        const observer = new MutationObserver(onMutation);
        observer.observe(host.shadowRoot, {childList:true, subtree:true});
        shadows.set(host, observer);
      }
      scan(host.shadowRoot);
    }
    for (const media of root.querySelectorAll(mediaSelector)) {
      if (!isPlayer(media)) continue;
      if (!players.has(media)) players.set(media, new BoostyPlayer(media, settings));
      else players.get(media).updateControls();
    }
  }

  function discover() {
    frame = 0;
    for (const [media, player] of players) {
      if (skipMedia || !media.isConnected || !isPlayer(media)) {
        player.destroy();
        players.delete(media);
      }
    }
    for (const [host, observer] of shadows) {
      if (skipMedia || !host.isConnected || inChat(host)) {
        observer.disconnect();
        shadows.delete(host);
      }
    }
    if (!skipMedia) scan(document);
  }

  function schedule() {
    if (!skipMedia && settings && !frame) frame = requestAnimationFrame(discover);
  }

  function onMutation(records) {
    if (frame || !settings) return;
    for (const record of records) {
      for (const node of [...record.addedNodes, ...record.removedNodes]) {
        if (node.nodeType === 1 && (node.matches(watchedSelector) || node.querySelector(watchedSelector))) {
          schedule();
          return;
        }
      }
    }
  }

  const load = PageSession.task(async function loadPlayerSettings() {
    const token = ++revision;
    const prefs = await BoostyChat.settings();
    if (token !== revision) return;
    settings = prefs;
    for (const player of players.values()) player.configure(settings);
    schedule();
  });

  const observer = new MutationObserver(onMutation);
  function onNavigation() {
    skipMedia = BoostyChat.messages(location.pathname) || /\/streams\/(?:only-chat|video_stream\/chat)\/?$/i.test(location.pathname);
    if (skipMedia) {
      observer.disconnect();
      cancelAnimationFrame(frame);
      discover();
      return;
    }
    observer.observe(document.body, {subtree:true, childList:true});
    schedule();
  }

  PageSession.cleanup(function() {
    revision++;
    skipMedia = true;
    observer.disconnect();
    cancelAnimationFrame(frame);
    discover();
  });
  PageSession.listen(navigation, "currententrychange", onNavigation);
  onNavigation();
  // A custom element can attach a shadow root after insertion.
  PageSession.listen(document, "pointerdown", function(event) {
    if (event.composedPath().some(function(node) { return node.matches?.(hostSelector); })) schedule();
  }, {capture:true, passive:true});
  PageSession.listen(window, "pagehide", function() {
    for (const player of players.values()) player.remember(true);
  });
  chrome.storage.onChanged.addListener(function(changes, area) {
    if (area === "local" && hasPreferenceChanges(changes)) load();
  });
  load();
}
