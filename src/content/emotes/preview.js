"use strict";

(function enableEmotePreview() {
  let active;
  let timer;
  let preview;

  function close() {
    if (!active) return;
    clearTimeout(timer);
    preview?.remove();
    preview = null;
    active = null;
  }

  function show() {
    if (!active?.isConnected || !active.matches(":hover")) return close();
    const stack = BoostyChat.element("span");
    stack.className = "bc-emote";
    const names = [];
    for (const image of active.querySelectorAll("img")) {
      const item = renderedImages.get(image);
      if (!item) continue;
      const copy = makeEmoteImage(item, true);
      copy.className = image.className;
      stack.append(copy);
      names.push(item.name + " · " + BoostyChat.labels[item.provider]);
    }
    if (!names.length) return close();
    preview = BoostyChat.element("span");
    preview.className = "bc-emote-preview";
    preview.popover = "manual";
    preview.append(stack, BoostyChat.element("span", names.join(" + ")));
    active.append(preview);
    preview.showPopover();
    const rect = active.getBoundingClientRect();
    const x = rect.left + (rect.width - preview.offsetWidth) / 2;
    const above = rect.top - preview.offsetHeight - 6;
    preview.style.left = Math.max(4, Math.min(x, innerWidth - preview.offsetWidth - 4)) + "px";
    const below = Math.min(rect.bottom + 6, innerHeight - preview.offsetHeight - 4);
    preview.style.top = Math.max(4, above >= 4 ? above : below) + "px";
  }

  PageSession.listen(document, "pointerover", function(event) {
    if (event.pointerType !== "mouse" || !renderedImages.has(event.target)) return;
    const stack = event.target.closest(".bc-emote");
    if (!stack || stack === active) return;
    close();
    active = stack;
    timer = setTimeout(show, 220);
  });
  PageSession.listen(document, "pointerout", function(event) {
    if (active && !active.contains(event.relatedTarget)) close();
  });
  PageSession.listen(document, "scroll", close, {capture:true, passive:true});
  PageSession.listen(window, "resize", close);
  PageSession.listen(window, "blur", close);
  PageSession.cleanup(close);
})();
