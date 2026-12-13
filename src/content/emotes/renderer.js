"use strict";

const ignoreEmotes = 'a,button,input,textarea,code,pre,svg,time,[class*="DialogueMessageInfo-scss--module_"],[class*="StatusMessage-scss--module_"],.seventv-emote,.seventv-emote-box,.seventv-chat-emote,.bttv-emote,.ffz-emote,[contenteditable]:not([contenteditable="false"]),[class*="ChatMessage-scss--module_tooltip_"],[data-bc-render]';

class EmoteChat {
  constructor(root, selector, onUpdate, findOverlayBase = null) {
    this.root = root;
    this.selector = selector;
    this.textRegions = null;
    this.onUpdate = onUpdate;
    this.findOverlayBase = findOverlayBase;
    this.catalog = new Map();
    this.displayCatalog = this.catalog;
    this.originals = new Map();
    this.sources = new WeakMap();
    this.pending = new Set();
    this.version = 0;
    this.frame = 0;
    this.retry = 0;
    this.key = null;
    this.observer = new MutationObserver(this.changed.bind(this));
    this.loadCatalog = PageSession.task(this.loadCatalog.bind(this));
  }

  configure(channel, settings, force = false) {
    const providers = BoostyChat.providers.filter(function(provider) { return settings[provider]; });
    const channels = Array.from(new Set([channel, ...settings.emoteChannels].filter(Boolean)));
    const key = JSON.stringify([channels, providers, settings.boosty, settings.owner, settings.useRecent]);
    const favoritesChanged = this.settings?.favoriteEmotes !== settings.favoriteEmotes;
    this.settings = settings;
    this.channel = channel;
    if (EmoteCompletion.active?.emotes === this && (!settings.autocomplete || this.key !== key)) {
      EmoteCompletion.active.close();
    }
    if (this.key === key && !force) {
      if (favoritesChanged) this.onUpdate();
      return;
    }
    this.key = key;
    const generation = ++this.version;
    clearTimeout(this.retry);
    this.loadCatalog(channels, providers, generation);
  }

  async loadCatalog(channels, providers, generation) {
    this.historyCodes = null;
    const local = this.settings.boosty ? localBoostyEmotes : emptyCatalog;
    this.install(local, providers.length ? "Загрузка каталога…" : "", []);
    if (!providers.length) return;
    const history = this.settings.useRecent ? recentHistoryCodes() : null;
    const result = await getEmoteCatalog(channels, providers, local);
    if (this.version !== generation || !PageSession.active()) return;
    if (this.settings.history) Diagnostics.write("history.channelSets", channels.length);
    const status = result.partial ? "Часть каталога недоступна" : "";
    this.install(result.catalog, status, result.sets);
    const recent = await history;
    if (this.version !== generation || !PageSession.active()) return;
    if (recent?.codes?.size) {
      this.historyCodes = recent.codes;
      this.install(result.catalog, status, result.sets);
    }
    if (result.partial || recent?.partial) {
      this.retry = setTimeout(this.configure.bind(this, this.channel, this.settings, true), 65000);
    }
  }

  install(catalog, status, sets) {
    this.observer.disconnect();
    this.restore();
    this.catalog = catalog;
    this.displayCatalog = catalog;
    if (this.historyCodes?.size) {
      // Fallback codes are display-only. The active sets always win.
      this.displayCatalog = new Map(this.historyCodes);
      for (const [code, item] of catalog) this.displayCatalog.set(code, item);
    }
    this.sets = sets;
    this.status = status;
    this.resumeRendering();
    this.onUpdate();
  }

  setPaused(paused) {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.observer.disconnect();
      this.restore();
    } else this.resumeRendering();
  }

  resumeRendering() {
    if (!this.paused && this.selector && this.displayCatalog.size) {
      this.enqueue(this.root);
      const options = {subtree:true, childList:true, characterData:true, characterDataOldValue:true};
      if (this.settings.history) options.attributeFilter = ["id", "class"];
      this.observer.observe(this.root, options);
    }
  }

  restore() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.pending.clear();
    for (const node of this.originals.keys()) this.clearRender(node, true);
  }

  clearRender(node, restoreText) {
    const saved = this.originals.get(node);
    if (!saved) return;
    this.originals.delete(node);
    saved.layers?.remove();
    saved.span.remove();
    if (restoreText && !node.data) node.data = saved.text;
  }

  disable() {
    if (this.key === null) return;
    this.destroy();
    this.key = null;
    this.settings = null;
    this.catalog = emptyCatalog;
    this.displayCatalog = emptyCatalog;
    this.historyCodes = null;
    this.sets = [];
  }

  destroy() {
    this.version++;
    clearTimeout(this.retry);
    this.observer.disconnect();
    this.restore();
  }

  enqueue(node) {
    const el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    if (!el || el.closest(ignoreEmotes)) return;
    const message = el.closest(this.selector);
    if (message) this.pending.add(message);
    else if (node.nodeType === Node.ELEMENT_NODE) {
      for (const child of node.querySelectorAll(this.selector)) this.pending.add(child);
    }
    if (!this.frame && this.pending.size) this.frame = requestAnimationFrame(this.flush.bind(this));
  }

  changed(records) {
    for (const record of records) {
      if (record.type === "attributes") {
        // Virtualized rows can receive their message class after the text.
        if (record.target.matches(this.selector) || record.target.id.startsWith("message:") ||
            record.target.matches('[class*="DialogueMessageWrapper-scss--module_message_"]')) this.enqueue(record.target);
        continue;
      }
      if (record.type === "characterData") {
        const node = record.target;
        const saved = this.originals.get(node);
        if (saved && !node.data) {
          if (record.oldValue === "") this.clearRender(node, false);
          continue;
        }
        this.enqueue(node);
        continue;
      }
      for (const node of record.removedNodes) this.release(node);
      for (const node of record.addedNodes) this.enqueue(node);
    }
  }

  release(node) {
    const source = this.sources.get(node) || node;
    const saved = this.originals.get(source);
    if (saved && (!this.root.contains(source) || source.nextSibling !== saved.span ||
        (saved.layers && !this.root.contains(saved.layers)))) {
      this.clearRender(source, true);
      if (this.root.contains(source)) this.enqueue(source);
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.hasAttribute("data-bc-render")) return;
    for (const span of node.querySelectorAll("[data-bc-render]")) this.release(span);
  }

  flush() {
    this.frame = 0;
    let count = 0;
    const before = this.originals.size;
    const start = performance.now();
    for (const message of this.pending) {
      this.pending.delete(message);
      if (this.root.contains(message)) this.render(message);
      if (++count >= 64 || performance.now() - start > 7) break;
    }
    if (this.settings?.history && this.originals.size > before) {
      Diagnostics.write("history.rendered", this.originals.size - before);
    }
    if (this.pending.size) this.frame = requestAnimationFrame(this.flush.bind(this));
  }

  render(message) {
    const walker = document.createTreeWalker(message, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.data || node.parentElement.closest(ignoreEmotes)) continue;
      // A comment inside a post follows the comment switch.
      if (this.textRegions && node.parentElement.closest(this.textRegions) !== message) continue;
      nodes.push(node);
    }
    for (const node of nodes) {
      this.clearRender(node, false);
      const text = node.data;
      if (text.length > 20000) continue;
      const base = this.findOverlayBase?.(node, this.catalog);
      const layers = base ? BoostyChat.element("span") : null;
      const span = renderEmoteText(text, this.displayCatalog, layers);
      if (!span) continue;
      if (layers) {
        layers.className = "bc-native-layers";
        layers.dataset.bcRender = "";
        this.sources.set(layers, node);
        base.append(layers);
      }
      this.originals.set(node, {text, span, layers});
      this.sources.set(span, node);
      node.data = "";
      node.after(span);
    }
  }
}
