"use strict";

class ChatTools {
  constructor(isTwitch, getEditor, anchor = null) {
    this.isTwitch = isTwitch;
    this.anchor = anchor;
    EmoteCompletion.owners.add(this);
    this.getEditor = getEditor;
    this.host = BoostyChat.element("div");
    this.host.className = "bc-toolbar" + (isTwitch ? " bc-twitch-picker" : "");
    this.shadow = this.host.attachShadow({mode: "open"});
    this.releaseStyles = BoostyPlus.patch("chat.toolbar", function(patch) {
      patch.styles(uiStyle);
      if (!isTwitch) patch.styles(pickerStyle);
    }, this.shadow);
    this.bar = BoostyChat.element("div");
    this.bar.className = "bar";
    this.panel = BoostyChat.element("div");
    this.panel.className = "panel";
    this.panel.hidden = true;
    this.shadow.append(this.bar, this.panel);
    this.picker = uiButton("Эмоуты", this.openPicker.bind(this));
    this.picker.className = "right";
    this.picker.setAttribute("aria-expanded", "false");
    this.bar.append(this.picker);
    this.host.addEventListener("keydown", this.onKey.bind(this));
    this.outside = this.onOutside.bind(this);
    this.host.addEventListener("pointerdown", this.capture.bind(this), true);
  }

  capture() {
    const editor = this.getEditor();
    const selection = window.getSelection();
    if (editor && selection?.rangeCount && editor.contains(selection.anchorNode) && editor.contains(selection.focusNode)) {
      this.range = selection.getRangeAt(0).cloneRange();
    }
  }

  onOutside(event) {
    const path = event.composedPath();
    if (!path.includes(this.host) && !path.includes(this.anchor)) this.close();
  }

  onKey(event) {
    if (event.key === "Escape" && this.kind) {
      if (this.menu && !this.menu.channelBox.hidden) {
        event.stopPropagation();
        this.menu.back();
        return;
      }
      event.stopPropagation();
      const trigger = this.anchor || this.trigger;
      this.close();
      trigger?.focus();
    }
  }

  close() {
    if (EmoteCompletion.active === this) EmoteCompletion.active = null;
    this.menu?.destroy();
    this.menu = null;
    this.refreshMapping = null;
    this.completion = null;
    this.panel.hidden = true;
    this.panel.replaceChildren();
    this.trigger?.setAttribute("aria-expanded", "false");
    if (this.temporaryHost) { this.host.hidden = true; this.temporaryHost = false; }
    this.kind = "";
    this.trigger = null;
    document.removeEventListener("pointerdown", this.outside, true);
  }

  open(kind, trigger) {
    const same = this.kind === kind;
    this.close();
    if (same) return false;
    if (this.host.hidden && kind === "completion") {
      this.host.hidden = false;
      this.temporaryHost = true;
    }
    this.kind = kind;
    this.trigger = trigger;
    const bounds = (this.anchor || this.host).getBoundingClientRect();
    const chat = this.host.closest("[data-bc-chat]")?.getBoundingClientRect();
    const below = Math.min(window.innerHeight, chat?.bottom ?? window.innerHeight) - bounds.bottom;
    const above = bounds.top - Math.max(0, chat?.top ?? 0);
    const upwards = above > below;
    this.host.toggleAttribute("data-opens-up", upwards);
    this.panel.style.maxHeight = Math.max(48, Math.min(kind === "picker" ? 428 : 320, (upwards ? above : below) - 6)) + "px";
    this.panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    document.addEventListener("pointerdown", this.outside, true);
    return true;
  }

  openPicker() {
    if (!this.open("picker", this.picker)) return;
    this.menu = new EmotePicker(this);
    Diagnostics.write("emotes.pickerOpened");
  }

  async insert(item, event) {
    const button = event?.currentTarget;
    const menu = this.menu;
    const panel = this.kind;
    const remote = this.insertRemote;
    const inserted = remote ? await remote(item) : insertEmote(this.getEditor(), item, this.range, this.isTwitch);
    if (!this.host.isConnected || this.kind !== panel || this.menu !== menu || remote !== this.insertRemote) return;
    if (!inserted) {
      Diagnostics.write("emotes.insertFailed");
      if (this.menu) this.menu.hint.textContent = "Вставьте код в чат: " + item.name;
      return;
    }
    Diagnostics.write("emotes.inserted");
    this.range = null;
    if (panel !== "picker") {
      this.close();
      return;
    }
    menu.hint.textContent = this.emotes.status;
    if (!remote) this.capture();
    if (!this.shadow.activeElement) button?.focus({preventScroll:true});
  }

  destroy() {
    this.close();
    this.releaseStyles();
    EmoteCompletion.owners.delete(this);
    this.host.remove();
  }
}
