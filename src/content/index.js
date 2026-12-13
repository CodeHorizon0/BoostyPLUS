"use strict";

(function startBoostyPlus() {
  const enhancements = [
    "#topMenu", "#gallery", ".pswp__top-bar", '[class*="TopMenu-scss--module_left_"]',
    '[class*="StreamPage-scss--module_block_"]'
  ].join(",");
  let options;
  let revision = 0;
  let scheduled = false;

  function processPage() {
    scheduled = false;
    const body = document.body;
    if (!options || !body || !PageSession.active()) return;
    injectFullLayout({fullLayout: options.widescreen, fullLayoutWidth: options.layoutWidth}, body);
    document.documentElement.toggleAttribute("data-bp-fixes", options.uiFixes);
    const theater = options.theater && /\/streams\/video_stream\/?$/.test(location.pathname);
    if (body.classList.contains("bp-stream") !== theater) {
      body.classList.toggle("bp-stream", theater);
      Diagnostics.write(theater ? "theater.enabled" : "theater.disabled");
    }
    const header = document.getElementById("topMenu");
    HeaderLayout.configure(header, options.uiFixes || theater);

    releaseGalleries(options.gallery);
    const gallery = options.gallery && document.getElementById("gallery");
    if (gallery) enhanceGallery(gallery);
    const menu = header?.querySelector('[class*="TopMenu-scss--module_left_"]');
    if (menu) injectExtensionIconInTopMenu(menu);
  }

  function schedulePageProcessing() {
    if (scheduled) return;
    scheduled = true;
    if (typeof globalThis.requestIdleCallback === "function") {
      globalThis.requestIdleCallback(processPage, {timeout: 300});
    } else {
      globalThis.setTimeout(processPage, 60);
    }
  }

  function processBodyMutations(records) {
    if (scheduled) return;
    for (const record of records) {
      if (Array.from(record.removedNodes).some(function(node) { return node.id === "bp-changelog"; })) {
        schedulePageProcessing();
        return;
      }
      for (const node of [...record.addedNodes, ...record.removedNodes]) {
        if (node.nodeType === Node.ELEMENT_NODE && (node.matches(enhancements) || node.querySelector(enhancements))) {
          schedulePageProcessing();
          return;
        }
      }
    }
  }

  const loadOptions = PageSession.task(async function loadLayout() {
    const token = ++revision;
    const latest = await BoostyChat.settings();
    if (token !== revision) return;
    options = latest;
    MessageAttachments.configure(options.pasteAttachments, options.pasteCommentImages);
    processPage();
  });

  async function main() {
    const [initial] = await Promise.all([BoostyChat.settings(), Diagnostics.ready, AuthorChannels.load()]);
    if (!PageSession.active()) return;
    PageSession.cleanup(function() {
      revision++;
      options = null;
      MessageAttachments.configure(false, false);
      HeaderLayout.configure(null, false);
      releaseGalleries(false);
      document.getElementById("bp-changelog")?.remove();
      document.documentElement.removeAttribute("data-bp-fixes");
      document.body?.classList.remove("bp-stream");
    });
    startMediaRegistry();
    AuthorLinks.watchProfile(initial.autodetect);
    startBoostyStream();
    activatePageEmotes();
    BoostyPlus.patch("page.layout", function(patch) {
      patch.observe(document.body, {childList:true, subtree:true}, processBodyMutations);
      patch.on(navigation, "currententrychange", schedulePageProcessing);
    });
    chrome.storage.onChanged.addListener(function(changes, area) {
      if (area === "local" && hasPreferenceChanges(changes)) loadOptions();
    });
    options = initial;
    MessageAttachments.configure(options.pasteAttachments, options.pasteCommentImages);
    processPage();
    Diagnostics.write("extension.ready");
  }

  main().catch(function() { Diagnostics.write("startup.failed"); });
})();
