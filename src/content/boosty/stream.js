"use strict";

function startBoostyStream() {
  const chatSelector = '[class*="Chat-scss--module_root_"]';
  const chatBoxSelector = '[class*="ChatBoxBase-scss--module_root_"]';
  const messageSelector = '[class*="ChatMessage-scss--module_text_"]';
  const mountSelector = chatSelector + "," + chatBoxSelector;
  let creator = "";
  let prefs;
  let binding = "";
  let cachedChannel = "";
  let channel = "";
  let channelSource = "";
  let chat = null;
  let tools = null;
  let frameBox = null;
  let instance = "";
  let resize = null;
  let scanFrame = 0;
  let revision = 0;
  let routeReady = false;
  const observer = new MutationObserver(onPageChange);

  function detect() {
    return prefs.autodetect ? AuthorLinks.detect(creator, cachedChannel) : "";
  }

  function currentChannel() {
    if (binding === "-") return "";
    return BoostyChat.channel(binding) || detect();
  }

  function getEditor() {
    return chat?.querySelector('[class*="ChatPublisher-scss--module_root_"] :is([contenteditable=true],textarea), .codex-editor__redactor [contenteditable=true], textarea');
  }

  function switchChat(twitch) {
    if (!tools) return;
    tools.close();
    if (twitch && !channel) {
      openMapping();
      return;
    }
    const wasTwitch = Boolean(frameBox);
    if (!twitch) {
      frameBox?.remove();
      frameBox = null;
      instance = "";
      chat.removeAttribute("data-bc-twitch");
    } else if (!frameBox) {
      const url = new URL("https://www.twitch.tv/embed/" + channel + "/chat");
      url.searchParams.set("parent", location.hostname);
      const theme = document.documentElement;
      if (theme.matches('[data-theme="dark"],.dark') || (!theme.matches('[data-theme="light"]') && matchMedia("(prefers-color-scheme: dark)").matches)) {
        url.searchParams.set("darkpopout", "");
      }
      const frame = BoostyChat.element("iframe");
      frame.title = "Twitch · " + channel;
      frame.referrerPolicy = "strict-origin";
      frame.sandbox = "allow-storage-access-by-user-activation allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-modals";
      instance = crypto.randomUUID();
      url.hash = "bp=" + instance;
      frame.src = url.href;
      frameBox = BoostyChat.element("div");
      frameBox.className = "bc-frame";
      frameBox.append(frame);
      chat.append(frameBox);
      chat.dataset.bcTwitch = "";
    }
    if (wasTwitch !== Boolean(frameBox)) Diagnostics.write(frameBox ? "chat.twitch" : "chat.boosty");
    tools.insertRemote = frameBox ? insertInEmbed : null;
    updateBar();
  }

  function insertInEmbed(item) {
    return chrome.runtime.sendMessage({type: "chat.insert", instance, code: item.name})
      .catch(function() { return false; });
  }

  function updateBar() {
    const enabled = frameBox ? prefs.twitchEmotes : prefs.streamEmotes;
    const canPick = enabled && prefs.picker && ["boosty", ...BoostyChat.providers].some(function(provider) { return prefs[provider]; });
    tools.boosty.hidden = !prefs.switcher;
    tools.twitch.hidden = !prefs.switcher || binding === "-";
    tools.twitch.title = channel ? "Twitch · " + channel : "Указать Twitch-канал";
    tools.mapping.hidden = !prefs.switcher;
    tools.picker.hidden = !canPick;
    tools.host.hidden = !prefs.switcher && !canPick;
    tools.boosty.setAttribute("aria-pressed", String(!frameBox));
    tools.twitch.setAttribute("aria-pressed", String(Boolean(frameBox)));
    tools.external.hidden = !frameBox;
    if (channel) tools.external.href = "https://www.twitch.tv/popout/" + channel + "/chat";
    else tools.external.removeAttribute("href");
    if (tools.kind === "picker" && !canPick || tools.kind === "mapping" && !prefs.switcher ||
        tools.kind === "completion" && (!enabled || !prefs.autocomplete)) tools.close();
    tools.emotes.setPaused(Boolean(frameBox) || !enabled);
    if (enabled) tools.emotes.configure(channel, prefs);
    else tools.emotes.disable();
  }

  function openMapping() {
    const owner = creator;
    showChannelSettings(tools, owner, binding, detect, function(value) {
      if (owner !== creator || !tools) return;
      binding = value;
      tools.close();
      refresh();
    });
  }

  function attach(root) {
    chat = root;
    chat.dataset.bcChat = "";
    if (getComputedStyle(chat).position === "static") chat.dataset.bcPosition = "";
    tools = new ChatTools(false, getEditor);
    tools.boosty = uiButton("Boosty", function() { switchChat(false); });
    tools.twitch = uiButton("Twitch", function() { switchChat(true); });
    tools.mapping = uiButton("Канал", openMapping, "Привязка Twitch-канала");
    tools.mapping.setAttribute("aria-expanded", "false");
    tools.external = BoostyChat.element("a", "↗");
    tools.external.title = "Открыть Twitch-чат в отдельной вкладке";
    tools.external.setAttribute("aria-label", tools.external.title);
    tools.external.target = "_blank";
    tools.external.rel = "noopener noreferrer";
    tools.bar.prepend(tools.boosty, tools.twitch, tools.external);
    tools.bar.append(tools.mapping);
    tools.emotes = new EmoteChat(chat, messageSelector, function() { tools.menu?.refresh(); });
    chat.prepend(tools.host);
    resize = new ResizeObserver(function() {
      if (tools) chat.style.setProperty("--bc-bar", tools.host.offsetHeight + "px");
    });
    resize.observe(tools.host);
    Diagnostics.write("stream.mount");
  }

  function detach() {
    if (!tools) return;
    Diagnostics.write("stream.unmount");
    resize.disconnect();
    frameBox?.remove();
    frameBox = null;
    tools.emotes.destroy();
    tools.destroy();
    for (const key of ["bcTwitch", "bcChat", "bcPosition", "bcCompact"]) delete chat.dataset[key];
    chat.style.removeProperty("--bc-bar");
    chat = null;
    tools = null;
    channel = "";
    channelSource = "";
  }

  function refresh() {
    if (!chat) return;
    const name = currentChannel();
    if (frameBox && (channel !== name || !prefs.switcher)) switchChat(false);
    let source = "channel.unresolved";
    if (binding === "-") source = "channel.disabled";
    else if (name) source = binding ? "channel.manual" : "channel.detected";
    if (source !== channelSource || name !== channel) Diagnostics.write(source);
    channelSource = source;
    channel = name;
    chat.toggleAttribute("data-bc-compact", prefs.compact);
    document.documentElement.toggleAttribute("data-bc-wide", prefs.compact);
    updateBar();
  }

  function mount() {
    scanFrame = 0;
    if (!routeReady || !creator) return;
    if (chat?.isConnected && tools.host.parentNode === chat) {
      refresh();
      return;
    }
    detach();
    const root = document.querySelector(chatSelector) || document.querySelector(chatBoxSelector)?.parentElement;
    if (!root || root === document.body || root.querySelector("video")) return;
    attach(root);
    refresh();
  }

  function schedule() {
    if (!scanFrame) scanFrame = requestAnimationFrame(mount);
  }

  function relevant(node) {
    if (node.nodeType !== Node.ELEMENT_NODE) return false;
    return node.matches(mountSelector) || Boolean(node.querySelector(mountSelector));
  }

  function onPageChange(records) {
    if (!chat?.isConnected || tools.host.parentNode !== chat) {
      schedule();
      return;
    }
    for (const record of records) {
      if (chat.contains(record.target)) continue;
      if (AuthorLinks.changed([record]) || [...record.addedNodes, ...record.removedNodes].some(relevant)) {
        schedule();
        return;
      }
    }
  }

  async function route(force = false) {
    const name = BoostyChat.stream(location.pathname);
    if (!force && name === creator) return;
    const token = ++revision;
    routeReady = false;
    observer.disconnect();
    cancelAnimationFrame(scanFrame);
    scanFrame = 0;
    detach();
    document.documentElement.removeAttribute("data-bc-wide");
    creator = name;
    if (!name) return;
    const key = "channel:" + name;
    const autoKey = AuthorLinks.key(name);
    const [settings, mapping] = await Promise.all([
      BoostyChat.settings({channels:true}), chrome.storage.local.get([key, autoKey])
    ]);
    if (revision !== token) return;
    prefs = settings;
    cachedChannel = BoostyChat.channel(mapping[autoKey]);
    binding = typeof mapping[key] === "string" ? mapping[key] : "";
    routeReady = true;
    observer.observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ["href", "class"]});
    mount();
  }
  let settingsVersion = 0;
  chrome.storage.onChanged.addListener(async function(changes, area) {
    if (area !== "local" || !creator) return;
    const key = "channel:" + creator;
    const autoKey = AuthorLinks.key(creator);
    if (!Object.hasOwn(changes, key) && !Object.hasOwn(changes, autoKey) && !changes.emoteChannels && !hasPreferenceChanges(changes)) return;
    if (!routeReady) { route(true); return; }
    if (Object.hasOwn(changes, autoKey)) cachedChannel = BoostyChat.channel(changes[autoKey].newValue);
    if (Object.hasOwn(changes, key)) binding = changes[key].newValue || "";
    const token = ++settingsVersion;
    const routeToken = revision;
    const settings = await BoostyChat.settings({channels:true});
    if (routeToken !== revision || token !== settingsVersion) return;
    prefs = settings;
    refresh();
  });
  navigation.addEventListener("currententrychange", function() { route(); });
  route();
}
