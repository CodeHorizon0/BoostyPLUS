"use strict";

function uiButton(label, fn, title = label) {
  const b = BoostyChat.element("button", label);
  b.title = title;
  b.setAttribute("aria-label", title);
  b.addEventListener("click", function(event) {
    if (event.isTrusted) fn(event);
  });
  return b;
}

