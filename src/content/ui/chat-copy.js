"use strict";

const boostyMessageText = '[class*="ChatMessage-scss--module_text_"]';
const twitchMessageText = '.seventv-message-body, .seventv-chat-message-body, [data-a-target="chat-line-message-body"], [data-test-selector="chat-line-message-body"]';
const twitchMessageRow = '.seventv-message, .seventv-chat-message, .chat-line__message, [data-a-target="chat-line-message"]';
const twitchFragment = '.text-fragment, [data-a-target="chat-message-text"], [data-a-target="emote-name"], .seventv-emote-box, .link-fragment, .mention-fragment';

function chatText(node) {
  if (node.nodeType === Node.TEXT_NODE) return node.data;
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  // Use the original codes, including repeated and zero-width modifiers.
  if (renderedText.has(node)) return renderedText.get(node);
  if (node.matches(".bc-native-layers, .bp-copy, [hidden], script, style, svg, time, [role=tooltip], .chat-author__display-name, .seventv-message-author, .chat-line__timestamp")) return "";
  if (node.localName === "br") return "\n";
  if (node.localName === "img") {
    if (node.dataset.type === "smile" && node.dataset.id) return ":" + node.dataset.id + ":";
    return node.alt || node.dataset.emoteName || node.closest("[data-emote-name]")?.dataset.emoteName || "";
  }
  let text = "";
  for (const child of node.childNodes) text += chatText(child);
  return text;
}

function copyPlainText(text) {
  // A Twitch iframe can lack Clipboard API access. Preserve the active editor selection.
  function onCopy(event) {
    if (!event.clipboardData) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    event.clipboardData.setData("text/plain", text);
    copied = true;
  }
  let copied = false;
  window.addEventListener("copy", onCopy, true);
  try {
    if (document.execCommand("copy") && copied) return true;
  } finally {
    window.removeEventListener("copy", onCopy, true);
  }
  return false;
}

class ChatCopy {
  constructor(twitch) {
    this.twitch = twitch;
    this.root = null;
    this.label = chrome.i18n.getMessage("copy_message") || "Скопировать сообщение";
    this.button = uiButton("", this.copy.bind(this), this.label);
    this.button.className = "bp-copy";
    this.button.addEventListener("mousedown", function(event) {
      if (document.hasFocus()) event.preventDefault();
    });
    this.button.addEventListener("pointerdown", function(event) { event.stopPropagation(); });
    this.leave = this.hide.bind(this);
  }

  attach(root) {
    if (this.root === root) return;
    this.hide();
    this.events?.abort();
    this.root = root;
    if (!root) return;
    this.events = new AbortController();
    const options = {signal:this.events.signal, capture:true};
    root.addEventListener("pointerover", this.show.bind(this), options);
    root.addEventListener("focusin", this.show.bind(this), options);
    root.addEventListener("focusout", this.blur.bind(this), options);
  }

  content(row) {
    const selector = this.twitch ? twitchMessageText : boostyMessageText;
    const body = row.matches(selector) ? row : row.querySelector(selector);
    if (body) return chatText(body);
    if (!this.twitch) return "";
    if (row.matches(twitchFragment)) return chatText(row);
    const parts = [];
    for (const part of row.querySelectorAll(twitchFragment)) {
      if (!part.parentElement.closest(twitchFragment)) parts.push(chatText(part));
    }
    return parts.join("");
  }

  show(event) {
    const target = event.target;
    if (target === this.button || !target.closest) return;
    const row = this.twitch
      ? target.closest(twitchMessageRow) || target.closest(twitchMessageText) || target.closest(twitchFragment)
      : target.closest('[class*="ChatMessage-scss--module_root_"],[class*="ChatMessage-scss--module_block_"]') || target.closest(boostyMessageText);
    if (row === this.row && this.button.isConnected) return;
    this.hide();
    if (!row || !this.root.contains(row)) return;
    if (this.twitch) {
      if (row.matches(twitchMessageRow) && !row.querySelector(twitchMessageText + "," + twitchFragment)) return;
    } else if (!row.matches(boostyMessageText) && !row.querySelector(boostyMessageText)) return;
    this.row = row;
    if (getComputedStyle(row).position === "static") row.dataset.bpCopyAnchor = "";
    row.append(this.button);
    row.addEventListener("pointerleave", this.leave);
  }

  blur(event) {
    if (this.row && !this.row.contains(event.relatedTarget) && !this.row.matches(":hover")) this.hide();
  }

  hide() {
    if (!this.row) return;
    this.row.removeEventListener("pointerleave", this.leave);
    this.button.remove();
    delete this.row.dataset.bpCopyAnchor;
    this.row = null;
    clearTimeout(this.timer);
    this.feedback("", this.label);
  }

  feedback(state, label) {
    this.button.dataset.state = state;
    this.button.title = label;
    this.button.setAttribute("aria-label", label);
  }

  async copy(event) {
    event.stopPropagation();
    const row = this.row;
    if (!row?.isConnected || !this.root?.contains(row) || !row.contains(this.button)) return;
    const text = this.content(row).replace(/\u00a0/g, " ").trim();
    if (!text) return;
    let success = false;
    try {
      success = copyPlainText(text);
      if (!success && !this.twitch && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        success = true;
      }
    } catch {
      success = false;
    }
    if (this.row !== row) return;
    const label = success ? chrome.i18n.getMessage("message_copied") || "Скопировано" :
      chrome.i18n.getMessage("copy_failed") || "Не удалось скопировать";
    this.feedback(success ? "done" : "failed", label);
    clearTimeout(this.timer);
    this.timer = setTimeout(this.feedback.bind(this, "", this.label), 1350);
  }
}
