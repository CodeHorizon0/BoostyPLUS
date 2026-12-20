"use strict";

(function() {
  const path = /^\/embed\/([a-z0-9_]{1,25})\/chat\/?$/.exec(location.pathname);
  if (!path || window.top === window || location.ancestorOrigins[0] !== "https://boosty.to" ||
      new URLSearchParams(location.search).get("parent") !== "boosty.to") return;

  const channel = path[1];
  const instance = new URLSearchParams(location.hash.slice(1)).get("bp");
  if (!instance) return;
  const logSelector = '[data-test-selector="chat-scrollable-area__message-container"], .chat-scrollable-area__message-container, .seventv-chat-list, [role="log"]';
  const bodySelector = '[data-a-target="chat-message-text"], .text-fragment, .seventv-message-body, .seventv-chat-message-body > .text-token, [data-a-target="chat-line-message-body"]';
  const composerSelector = '[data-a-target="chat-input"], [data-test-selector="chat-input"], .chat-input__textarea, .seventv-chat-input-textarea, .seventv-chat-input';
  const editableSelector = 'textarea, [contenteditable="true"], [contenteditable="plaintext-only"]';
  const copy = new ChatCopy(true);
  let prefs;
  let emotes;
  let tools;
  let frame = 0;
  let version = 0;
  let composer = null;

  function editor() {
    for (const el of document.querySelectorAll(composerSelector)) {
      const input = el.matches(editableSelector) ? el : el.querySelector(editableSelector);
      if (input) return input;
    }
    return null;
  }

  document.documentElement.toggleAttribute("data-bp-dark", new URLSearchParams(location.search).has("darkpopout"));
  let savedRange;
  PageSession.listen(document, "selectionchange", function() {
    const input = editor();
    if (!prefs?.twitchEmotes || !input?.isContentEditable) return;
    const selection = document.getSelection();
    if (selection?.rangeCount && input.contains(selection.anchorNode) && input.contains(selection.focusNode)) {
      savedRange = selection.getRangeAt(0).cloneRange();
    }
  });
  chrome.runtime.onMessage.addListener(function(message, sender, respond) {
    if (sender.id !== chrome.runtime.id || message?.type !== "twitch.insert" || message.instance !== instance) return;
    const item = emotes?.catalog.get(message.code) || pickerEmoji.get(message.code);
    respond(Boolean(prefs?.twitchEmotes && prefs.picker && item && insertEmote(editor(), item, savedRange, true)));
  });

  function refresh() {
    frame = 0;
    const messages = document.querySelector(".seventv-chat-list") || document.querySelector(logSelector);
    copy.attach(prefs.copyMessages ? messages : null);
    const root = prefs.twitchEmotes ? messages : null;
    if (emotes && emotes.root !== root) {
      emotes.destroy();
      emotes = null;
    }
    if (root && !emotes) {
      emotes = new EmoteChat(root, bodySelector, function() { tools?.menu?.refresh(); }, twitchOverlayBase);
      Diagnostics.write("chat.embedAttached");
    }
    const input = editor();
    composer = input?.closest(composerSelector) || input;
    if (composer?.isContentEditable && composer.parentElement?.isContentEditable) {
      while (composer.parentElement?.isContentEditable) composer = composer.parentElement;
    }
    const show = prefs.autocomplete && emotes && composer && ["boosty", ...BoostyChat.providers].some(function(provider) { return prefs[provider]; });
    if (show) {
      if (!tools) tools = new ChatTools(true, editor);
      tools.emotes = emotes;
      tools.picker.hidden = true;
      tools.host.hidden = tools.kind !== "completion";
      if (tools.host.nextElementSibling !== composer) composer.before(tools.host);
    } else if (tools) {
      tools.destroy();
      tools = null;
    }
    emotes?.configure(channel, prefs);
  }

  function schedule(records) {
    if (frame || (!prefs?.twitchEmotes && !prefs?.copyMessages)) return;
    const log = emotes?.root || copy.root;
    if (log?.isConnected && (!composer || composer.isConnected) && (!tools || tools.host.isConnected) &&
        records.every(function(record) { return log.contains(record.target); })) return;
    frame = requestAnimationFrame(refresh);
  }

  const load = PageSession.task(async function loadEmbed() {
    const token = ++version;
    const next = await BoostyChat.settings({channels:true});
    if (token !== version) return;
    prefs = next;
    document.documentElement.toggleAttribute("data-bp-twitch", prefs.compact);
    document.documentElement.toggleAttribute("data-bp-picker", prefs.twitchEmotes && prefs.picker && ["boosty", ...BoostyChat.providers].some(function(id) { return prefs[id]; }));
    document.documentElement.toggleAttribute("data-bp-scrollbars", prefs.uiFixes);
    refresh();
  });
  const observer = new MutationObserver(schedule);
  PageSession.cleanup(function() {
    version++;
    observer.disconnect();
    cancelAnimationFrame(frame);
    copy.attach(null);
    tools?.destroy();
    emotes?.destroy();
  });
  observer.observe(document.body, {childList: true, subtree: true});
  chrome.storage.onChanged.addListener(function(changes, area) {
    if (area === "local" && (changes.emoteChannels || hasPreferenceChanges(changes))) load();
  });
  Diagnostics.ready.then(load).catch(function() { Diagnostics.write("startup.failed"); });
})();
