"use strict";

const MIN_FULL_LAYOUT_WIDTH = 65;
const MAX_FULL_LAYOUT_WIDTH = 95;

let layoutBody;
let layoutWidth;
let releaseLayout;

function injectFullLayout(options, body) {
  const width = options.fullLayout ? Math.min(MAX_FULL_LAYOUT_WIDTH,
    Math.max(MIN_FULL_LAYOUT_WIDTH, options.fullLayoutWidth ?? MAX_FULL_LAYOUT_WIDTH)) : null;
  if (layoutBody === body && layoutWidth === width) return;
  releaseLayout?.();
  layoutBody = body;
  layoutWidth = width;
  releaseLayout = null;
  if (width === null) return;
  releaseLayout = BoostyPlus.patch("page.width", function(patch) {
    patch.variable(body, "--bp-full-layout-width", width, "%");
    if (body.classList.contains("bp-active")) return;
    body.classList.add("bp-active");
    return function() { body.classList.remove("bp-active"); };
  });
}

function injectExtensionIconInTopMenu(menu) {
  if (menu.querySelector("#bp-changelog")) return;
  const button = uiButton("PLUS", function() {
    chrome.runtime.sendMessage({type:"openAbout"});
  }, chrome.i18n.getMessage("about_title") || "О расширении Boosty PLUS");
  button.id = "bp-changelog";
  menu.append(button);
}
