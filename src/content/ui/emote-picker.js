"use strict";

function pickerNode(tag, className, text) {
  const node = BoostyChat.element(tag, text);
  node.className = className;
  return node;
}

function pickerImage(item, large = false) {
  if (item.provider === "emoji") return pickerNode("span", "unicode", item.name);
  const image = makeEmoteImage(item, large);
  image.removeAttribute("title");
  return image;
}

function setIcon(item, global) {
  const icon = pickerNode("span", "set-icon");
  if (!item) {
    icon.textContent = "🌍";
    return icon;
  }
  const image = pickerImage(item);
  if (global) {
    image.addEventListener("error", function() { icon.textContent = "🌍"; }, {once:true});
  }
  icon.append(image);
  return icon;
}

class EmotePicker {
  constructor(tools) {
    this.tools = tools;
    this.favorites = new Set();
    this.collapsed = new Set();
    this.browser = pickerNode("div", "emote-browser");
    this.tabs = pickerNode("div", "source-tabs");
    this.tabs.setAttribute("role", "group");
    this.tabs.setAttribute("aria-label", "Источник эмоутов");
    this.search = pickerNode("input", "emote-search");
    this.search.type = "search";
    this.search.placeholder = "Поиск эмоута";
    this.search.setAttribute("aria-label", this.search.placeholder);
    this.search.addEventListener("input", this.draw.bind(this));
    this.list = pickerNode("div", "set-list");
    this.shortcuts = pickerNode("div", "shortcuts");
    const rail = pickerNode("div", "set-rail");
    const self = this;
    const settings = uiButton("⚙︎", function() { showPinnedChannels(self); }, "Наборы каналов");
    settings.className = "manage-sets";
    rail.append(this.shortcuts, settings);
    const results = pickerNode("div", "picker-results");
    results.append(this.list, rail);
    this.hint = pickerNode("div", "hint");
    this.hint.setAttribute("role", "status");
    const searchRow = pickerNode("div", "emote-search-row");
    searchRow.append(this.search);
    if (tools.anchor && tools.mapping) searchRow.append(tools.mapping);
    this.browser.append(this.tabs, searchRow, results, this.hint);
    this.channelBox = pickerNode("div", "pinned-channels");
    this.channelBox.hidden = true;
    this.preview = pickerNode("div", "item-preview");
    this.preview.popover = "manual";
    this.preview.setAttribute("aria-hidden", "true");
    tools.panel.classList.add("emote-panel");
    tools.panel.append(this.browser, this.channelBox, this.preview);
    this.list.addEventListener("scroll", this.onScroll.bind(this), {passive:true});
    this.columns = 0;
    this.observer = new IntersectionObserver(this.renderBatches.bind(this), {root:this.list, rootMargin:"260px 0px"});
    this.batches = new WeakMap();
    this.resize = new ResizeObserver(this.resizeGrid.bind(this));
    this.resize.observe(this.list);
    this.refresh();
    this.search.focus({preventScroll:true});
  }

  destroy() {
    this.hidePreview();
    this.observer.disconnect();
    this.resize.disconnect();
    this.tools.panel.classList.remove("emote-panel");
  }

  back() {
    this.syncChannels = null;
    this.channelBox.hidden = true;
    this.channelBox.replaceChildren();
    this.browser.hidden = false;
    this.search.focus({preventScroll:true});
  }

  async readFavorites() {
    try {
      const storage = await chrome.storage.local.get(null);
      if (!this.browser.isConnected) return;
      for (const [key, value] of Object.entries(storage)) {
        if (key.startsWith("favorite:") && value === true) this.favorites.add(key);
      }
      if (this.favorites.size) this.draw();
    } catch { Diagnostics.write("emotes.favoriteFailed"); }
  }

  favoriteKey(item, channel) {
    const key = "favorite:" + item.provider + ":" + item.name;
    return channel === undefined ? key : "favorite:channel:" + channel + ":" + item.provider + ":" + item.name;
  }

  isFavorite(item, channel) {
    if (this.favorites.has(this.favoriteKey(item, channel))) return true;
    // A favorite saved before channel grouping belongs to the resolved code.
    return this.tools.emotes.catalog.get(item.name) === item && this.favorites.has(this.favoriteKey(item));
  }

  async toggleFavorite(item, channel, star) {
    if (star.disabled) return;
    star.disabled = true;
    const key = this.favoriteKey(item, channel);
    const remove = this.isFavorite(item, channel);
    try {
      if (remove) {
        const saved = this.favorites.has(key) ? key : this.favoriteKey(item);
        await chrome.storage.local.remove(saved);
        this.favorites.delete(saved);
      } else {
        await chrome.storage.local.set({[key]:true});
        this.favorites.add(key);
      }
      Diagnostics.write(remove ? "emotes.favoriteRemoved" : "emotes.favoriteAdded");
      if (this.tools.source === "favorites" && this.browser.isConnected) this.draw();
      else star.setAttribute("aria-pressed", String(!remove));
    } catch { Diagnostics.write("emotes.favoriteFailed"); }
    finally { star.disabled = false; }
  }

  refresh() {
    const settings = this.tools.emotes.settings;
    this.syncChannels?.(settings.emoteChannels);
    if (settings.favoriteEmotes && !this.favoritesEnabled) this.readFavorites();
    this.favoritesEnabled = settings.favoriteEmotes;
    const sources = [["all", "Все", "Все источники"]];
    if (settings.favoriteEmotes) sources.push(["favorites", "★", "Избранное"]);
    for (const id of ["7tv", "ffz", "bttv", "twitch"]) {
      if (settings[id]) sources.push([id, id === "twitch" ? "Twitch" : id.toUpperCase(), BoostyChat.labels[id]]);
    }
    sources.push(["smiles", "☻", settings.boosty ? "Boosty и эмодзи" : "Эмодзи"]);
    this.tabs.replaceChildren();
    for (const [id, text, label] of sources) {
      const tab = uiButton(text, this.select.bind(this, id), label);
      tab.dataset.source = id;
      this.tabs.append(tab);
    }
    const selected = this.tools.source;
    this.select(sources.some(function(row) { return row[0] === selected; }) ? selected : "all");
  }

  select(id) {
    this.tools.source = id;
    for (const tab of this.tabs.children) tab.setAttribute("aria-pressed", String(tab.dataset.source === id));
    this.draw();
  }

  draw() {
    this.hidePreview();
    this.observer.disconnect();
    this.list.replaceChildren();
    this.shortcuts.replaceChildren();
    this.sections = [];
    const {emotes, source} = this.tools;
    const query = this.search.value.trim().toLowerCase();
    const groups = emotes.sets.map(function(set) {
      return {...set, label:set.channel || "Глобальные"};
    });
    if (emotes.settings.boosty) groups.push({label:"Boosty", entries:Array.from(localBoostyEmotes.values())});
    if (source === "smiles" || source === "favorites" || query && source === "all") groups.push(...emojiGroups);
    for (const group of groups) {
      const matches = [];
      const matchGroup = group.label.toLowerCase().includes(query);
      for (const item of group.entries) {
        if (source === "favorites") {
          if (!this.isFavorite(item, group.channel)) continue;
        } else if (source === "smiles") {
          if (item.provider !== "boosty" && item.provider !== "emoji") continue;
        } else if (source !== "all" && source !== item.provider) continue;
        if (matchGroup || item.name.toLowerCase().includes(query)) matches.push(item);
      }
      if (matches.length) this.addSection(group, matches);
    }
    this.list.scrollTop = 0;
    this.shortcuts.scrollTop = 0;
    this.hint.textContent = emotes.status;
    if (!this.sections.length && !emotes.status) {
      const empty = source === "favorites" && !query ? "Добавьте эмоуты в избранное кнопкой ★" : "Ничего не найдено";
      this.list.append(pickerNode("div", "empty", empty));
    }
    this.onScroll();
  }

  addSection(group, items) {
    const section = pickerNode("details", "emote-set");
    const key = this.tools.source + ":" + (group.channel ? "@" : "") + group.label;
    section.open = Boolean(this.search.value) || !this.collapsed.has(key);
    const heading = BoostyChat.element("summary");
    const global = group.channel === "";
    const icon = global ? group.entries.find(function(item) {
      return item.provider === "twitch" && item.name === "EarthDay";
    }) : items[0];
    const badge = setIcon(icon, global);
    heading.append(badge, pickerNode("span", "set-title", group.label), pickerNode("span", "count", String(items.length)));
    const grid = pickerNode("div", "emote-grid");
    section.append(heading, grid);
    this.list.append(section);
    const self = this;
    section.addEventListener("toggle", function() {
      if (!self.search.value) {
        if (section.open) self.collapsed.delete(key);
        else self.collapsed.add(key);
      }
      self.onScroll();
    });
    const shortcut = uiButton("", function() {
      section.open = true;
      self.list.scrollTop += section.getBoundingClientRect().top - self.list.getBoundingClientRect().top;
    }, "Перейти: " + group.label);
    shortcut.append(setIcon(icon, global));
    this.shortcuts.append(shortcut);
    const entry = {section, shortcut, grid, items, channel:group.channel};
    this.sections.push(entry);
    if (this.columns) this.prepareBatches(entry);
  }

  resizeGrid(records) {
    const width = records[0].contentRect.width;
    if (!width || !this.list.isConnected) return;
    const style = getComputedStyle(this.list);
    const gap = parseFloat(style.getPropertyValue("--tile-gap"));
    const padding = parseFloat(style.getPropertyValue("--grid-padding"));
    const minimum = parseFloat(style.getPropertyValue("--tile-min"));
    const columns = Math.max(1, Math.floor((width - 2 * padding + gap) / (minimum + gap)));
    if (columns === this.columns) return;
    this.columns = columns;
    this.list.style.setProperty("--columns", columns);
    this.hidePreview();
    this.observer.disconnect();
    for (const entry of this.sections) this.prepareBatches(entry);
    this.onScroll();
  }

  prepareBatches(entry) {
    // Reserve full rows so a scrollbar jump can reach any part of the set.
    const size = this.columns * 8;
    const fragment = document.createDocumentFragment();
    for (let start = 0; start < entry.items.length; start += size) {
      const end = Math.min(entry.items.length, start + size);
      const block = pickerNode("div", "emote-batch");
      block.style.setProperty("--rows", Math.ceil((end - start) / this.columns));
      this.batches.set(block, {entry, start, end});
      fragment.append(block);
      this.observer.observe(block);
    }
    entry.grid.replaceChildren(fragment);
  }

  renderBatches(records) {
    for (const record of records) {
      const block = record.target;
      if (!this.list.contains(block)) continue;
      if (!record.isIntersecting) {
        if (block.childElementCount && !block.matches(":focus-within")) block.replaceChildren();
        continue;
      }
      if (block.childElementCount) continue;
      const {entry, start, end} = this.batches.get(block);
      const fragment = document.createDocumentFragment();
      for (let index = start; index < end; index++) {
        fragment.append(this.cell(entry.items[index], entry.channel));
      }
      block.append(fragment);
    }
  }

  onScroll() {
    this.hidePreview();
    const top = this.list.getBoundingClientRect().top;
    let active = this.sections[0];
    for (const entry of this.sections) {
      if (entry.section.getBoundingClientRect().top <= top + 2) active = entry;
      else break;
    }
    if (this.list.scrollTop > 0 && this.list.scrollTop + this.list.clientHeight >= this.list.scrollHeight - 1) {
      active = this.sections.at(-1);
    }
    if (active !== this.activeSection) {
      this.activeSection?.shortcut.removeAttribute("data-current");
      active?.shortcut.setAttribute("data-current", "");
      this.activeSection = active;
    }
  }

  cell(item, channel) {
    const cell = pickerNode("div", "emote-cell");
    const label = item.name + " · " + BoostyChat.labels[item.provider];
    const button = uiButton("", this.tools.insert.bind(this.tools, item), label);
    button.removeAttribute("title");
    button.className = "insert-emote";
    button.append(pickerImage(item));
    cell.append(button);
    if (this.tools.emotes.settings.favoriteEmotes) {
      const self = this;
      const star = uiButton("★", function() { self.toggleFavorite(item, channel, star); }, "Избранное · " + item.name);
      star.className = "star";
      star.setAttribute("aria-pressed", String(this.isFavorite(item, channel)));
      cell.append(star);
    }
    const show = this.queuePreview.bind(this, cell, item, channel);
    cell.addEventListener("mouseenter", show);
    cell.addEventListener("mouseleave", this.hidePreview.bind(this));
    button.addEventListener("focus", show);
    button.addEventListener("blur", this.hidePreview.bind(this));
    return cell;
  }

  hidePreview() {
    clearTimeout(this.timer);
    if (this.preview.matches(":popover-open")) this.preview.hidePopover();
  }

  queuePreview(cell, item, channel) {
    this.hidePreview();
    const self = this;
    this.timer = setTimeout(function() {
      if (!cell.isConnected || self.browser.hidden) return;
      const preview = self.preview;
      const provider = BoostyChat.labels[item.provider];
      const origin = channel === undefined ? provider : provider + " · " + (channel || "Глобальные");
      preview.replaceChildren(pickerImage(item, true), BoostyChat.element("strong", item.name), BoostyChat.element("small", origin));
      const resolved = self.tools.emotes.catalog.get(item.name);
      if (resolved && resolved.src !== item.src) {
        const set = self.tools.emotes.sets.find(function(group) { return group.entries.includes(resolved); });
        const providerName = BoostyChat.labels[resolved.provider];
        const source = set ? providerName + " · " + (set.channel || "Глобальные") : providerName;
        preview.append(BoostyChat.element("small", "В чате: " + source));
      }
      preview.showPopover();
      const bounds = cell.getBoundingClientRect();
      const left = bounds.left + (bounds.width - preview.offsetWidth) / 2;
      const top = bounds.top - preview.offsetHeight - 6;
      preview.style.left = Math.max(4, Math.min(left, innerWidth - preview.offsetWidth - 4)) + "px";
      preview.style.top = Math.max(4, top > 0 ? top : Math.min(bounds.bottom + 6, innerHeight - preview.offsetHeight - 4)) + "px";
    }, 190);
  }
}
