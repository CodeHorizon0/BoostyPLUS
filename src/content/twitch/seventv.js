"use strict";

// Twitch and 7TV split native emotes and the following text into separate tokens.
function twitchOverlayBase(node, catalog) {
  const first = /^\s*(\S+)/u.exec(node.data);
  const item = first && catalog.get(first[1]);
  if (!item?.overlay || item.provider !== "7tv") return null;

  const token = node.parentElement;
  let previous = node.previousSibling;
  if (!previous && token.matches(".text-fragment, .text-token, [data-a-target='chat-message-text']")) {
    previous = token.previousSibling;
  }
  while (previous?.nodeType === Node.TEXT_NODE && !previous.data.trim()) previous = previous.previousSibling;
  if (previous?.nodeType !== Node.ELEMENT_NODE) return null;

  const selector = ".seventv-emote-box, [data-a-target='emote-name'], .chat-line__message--emote-button, .chat-image__container";
  const base = previous.matches(selector) ? previous : previous.querySelector(":scope > :is(" + selector + "):only-child");
  if (base && !previous.textContent.trim() && base.querySelector("img")) return base;
  const rendered = previous.matches("[data-bc-render]") ? previous : previous.lastElementChild;
  if (!rendered?.matches("[data-bc-render]") || rendered.nextSibling?.textContent.trim()) return null;
  return rendered.lastChild?.classList?.contains("bc-emote") ? rendered.lastChild : null;
}
