"use strict";

const HeaderLayout = (function() {
  const selectors = [
    "",
    "> div:first-child",
    "> div:nth-child(2)",
    '[data-test-id="TOOLTIP:ROOT"]:has([class*="NotificationsButton-scss--module_button_"]) > [tabindex]',
    '[data-test-id="TOOLTIP:ROOT"]:has([data-test-id="COMMON_MINIPROFILE:ROOT"]) > [tabindex]',
    '[data-test-id="COMMON_MINIPROFILE:ROOT"] > [class*="Avatar-scss--module_root_"]',
    '[data-test-id="TOPMENU:Logo"]',
    '[class*="TopMenu-scss--module_subscriptionsContainer_"]',
    '[class*="TopMenuRightAuthorized-scss--module_root_"]',
    '[class*="Notifications-scss--module_wrapper_"]',
    '[class*="NotificationsButton-scss--module_button_"]',
    '[class*="MessagesLink-scss--module_root_"]',
    '[data-test-id="COMMON_TOPMENU_TOPMENURIGHTAUTHORIZED:BECOME_AUTHOR"]',
    '[data-test-id="COMMON_MINIPROFILE:ROOT"]',
    '[class*="TopMenu-scss--module_subscriptionsCaption_"]',
    '[class*="NotificationsButton-scss--module_caption_"]',
    '[data-test-id="COMMON_MINIPROFILE:NAME"]'
  ];
  const properties = [
    "padding-top", "padding-bottom", "padding-left", "padding-right",
    "margin-top", "margin-bottom", "row-gap", "column-gap",
    "border-top-width", "border-bottom-width", "line-height", "align-items", "align-self", "vertical-align",
    "transform", "translate"
  ];
  const sheet = new CSSStyleSheet();
  let menu = null;
  let shell = null;
  const measured = new Set();
  let width = 0;
  let frame = 0;
  let waitingForLayout = false;
  let measureOnly = false;
  const theaterSize = new ResizeObserver(function() {
    if (measureOnly && menu) updateHeight();
  });

  function updateHeight() {
    document.documentElement.style.setProperty("--bp-header-height", menu.getBoundingClientRect().height + "px");
  }

  const visibility = new ResizeObserver(function() {
    if (waitingForLayout && menu?.offsetHeight) schedule();
  });

  function clear() {
    sheet.replaceSync("");
    measured.clear();
    shell?.removeAttribute("data-bp-header-anchor");
    document.documentElement.removeAttribute("data-bp-header");
    document.documentElement.style.removeProperty("--bp-header-height");
  }

  function captureParts() {
    const rules = [];
    for (const selector of selectors) {
      if (measured.has(selector)) continue;
      const part = selector ? menu.querySelector(":scope " + selector) : menu;
      if (!part?.getClientRects().length) continue;
      const native = getComputedStyle(part);
      const declarations = properties.map(function(property) {
        return property + ":" + native.getPropertyValue(property) + " !important";
      });
      if (part !== menu && native.position === "relative") {
        for (const property of ["top", "bottom", "left", "right"]) {
          declarations.push(property + ":" + native.getPropertyValue(property) + " !important");
        }
      }
      if (part === menu) {
        const height = part.getBoundingClientRect().height + "px";
        declarations.push("box-sizing:border-box !important");
        for (const property of ["height", "min-height", "max-height"]) {
          declarations.push(property + ":" + height + " !important");
        }
      }
      declarations.push("transition-property:color,background-color,opacity !important");
      rules.push("#topMenu " + selector + "{" + declarations.join(";") + "}");
      measured.add(selector);
    }
    // A replacement control with the same role automatically inherits its rule.
    for (const rule of rules) sheet.insertRule(rule, sheet.cssRules.length);
  }

  function measure() {
    frame = 0;
    clear();
    if (!menu?.isConnected) return;
    width = document.documentElement.clientWidth;
    const height = menu.getBoundingClientRect().height;
    waitingForLayout = height === 0;
    if (waitingForLayout) return;
    const anchorPosition = getComputedStyle(shell).position;
    const shellHeight = shell.getBoundingClientRect().height;
    captureParts();
    if (shell !== menu && shellHeight > 0 && Math.abs(shellHeight - height) < 2) {
      sheet.insertRule("[data-bp-header-anchor]{box-sizing:border-box !important;height:" + shellHeight + "px !important}");
    }
    shell.dataset.bpHeaderAnchor = anchorPosition === "fixed" ? "fixed" : "sticky";
    document.documentElement.dataset.bpHeader = "";
    document.documentElement.style.setProperty("--bp-header-height", height + "px");
  }

  function schedule() {
    if (menu && !frame) frame = requestAnimationFrame(measure);
  }

  function resized() {
    if (document.documentElement.clientWidth !== width) schedule();
  }

  const children = new MutationObserver(function() {
    if (!waitingForLayout && !frame && measured.size < selectors.length) captureParts();
  });

  function configure(next, enabled, theater = false) {
    next = enabled || theater ? next : null;
    const sizeOnly = Boolean(next && !enabled);
    const nextShell = next?.closest('header, [role="banner"], [class*="Header-scss--module_root_"]') || next;
    if (menu === next && shell === nextShell && sizeOnly === measureOnly) return;
    theaterSize.disconnect();
    measureOnly = sizeOnly;
    cancelAnimationFrame(frame);
    frame = 0;
    children.disconnect();
    visibility.disconnect();
    window.removeEventListener("resize", resized);
    clear();
    menu = next;
    shell = nextShell;
    if (menu && !measureOnly) {
      if (!document.adoptedStyleSheets.includes(sheet)) document.adoptedStyleSheets.push(sheet);
      measure();
      visibility.observe(menu);
      children.observe(menu, {childList: true, subtree: true});
      window.addEventListener("resize", resized, {passive: true});
      Diagnostics.write("header.pinned");
    } else {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(function(item) { return item !== sheet; });
      if (measureOnly) {
        updateHeight();
        theaterSize.observe(menu);
      }
      Diagnostics.write("header.released");
    }
  }

  return {configure};
})();
