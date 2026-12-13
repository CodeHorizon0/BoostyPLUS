"use strict";

const MessageAttachments = (function() {
  const message = '[class*="MessageBasePublisher-scss--module_root_"]';
  const attachments = '[class*="Attachments-scss--module_containerAttachments_"]';
  const commentRoot = '[data-test-id="COMMON_POST_COMMENTPUBLISHER:ROOT"], [class*="CommentPublisher-scss--module_root_"], [class*="EditedComment-scss--module_root_"]';
  const commentClip = 'button[class*="AttachmentButton-scss--module_attachContainer_"]';
  const commentPreview = '[class*="CommentPublisher-scss--module_previewItem_"], [class*="EditedComment-scss--module_previewItem_"], [class*="PhotoPreviewItem-scss--module_root_"]';
  const dropdown = "COMMON_PUBLISHER_ATTACHMENTBUTTONWITHDROPDOWN:";
  const button = 'button[data-test-id="' + dropdown + 'DropdownButton"]';
  const menuSelector = '[data-test-id="' + dropdown + 'DropdownTooltipContent"]';
  const editable = '[contenteditable="true"], [contenteditable="plaintext-only"], textarea';
  const icons = ["picture", "play-circle-outlined", "file", "audio"];
  let enabled = false;
  let commentsEnabled = false;
  let notice;

  let detach;
  function configure(value, comments = false) {
    enabled = value;
    commentsEnabled = comments;
    if (enabled || commentsEnabled) {
      if (detach) return;
      detach = BoostyPlus.patch("messages.paste", function(patch) {
        patch.on(window, "paste", onPaste, {capture:true});
      });
    } else {
      detach?.();
      detach = null;
      notice?.remove();
    }
  }

  function showHint(code) {
    if (!PageSession.active()) return;
    Diagnostics.write(code);
    notice?.remove();
    const keys = {
      "attachments.unsupported": "paste_unsupported",
      "attachments.imagesOnly": "paste_images_only",
      "attachments.limit": "paste_comment_limit"
    };
    const key = keys[code] || "paste_unconfirmed";
    const text = chrome.i18n.getMessage(key) || "Проверьте вложения. Если файла нет, добавьте его через скрепку.";
    const hint = BoostyChat.element("div", text);
    hint.className = "bc-paste-hint";
    hint.setAttribute("role", "status");
    hint.popover = "manual";
    document.body.append(hint);
    hint.showPopover();
    notice = hint;
    setTimeout(function() { hint.remove(); }, 4200);
  }

  function fileKind(file) {
    const type = file.type.split("/")[0];
    if (type === "image" || /\.(png|jpe?g)$/i.test(file.name)) return "picture";
    if (type === "video" || /\.(mp4|mkv|mov|webm|avi)$/i.test(file.name)) return "play-circle-outlined";
    if (type === "audio" || /\.(mp3|wav|flac)$/i.test(file.name)) return "audio";
    return "file";
  }

  function menuItem(menu, kind) {
    const items = Array.from(menu.querySelectorAll('button[role="menuitem"]'));
    for (const item of items) {
      const use = item.querySelector("svg use");
      const href = use?.getAttribute("href") || use?.getAttribute("xlink:href") || "";
      if (href.includes("#icon-" + kind + "-")) return item;
    }
    // Boosty's full menu has a fixed order in all languages.
    if (items.length === icons.length) return items[icons.indexOf(kind)];
    return null;
  }

  function openMenu(form, clip) {
    const menu = form.querySelector(menuSelector);
    if (menu) return Promise.resolve(menu);
    return new Promise(function(resolve) {
      function finish(value) {
        clearTimeout(timeout);
        observer.disconnect();
        resolve(value);
      }
      const observer = new MutationObserver(function() {
        const current = form.querySelector(menuSelector);
        if (current) finish(current);
      });
      const timeout = setTimeout(function() { finish(null); }, 1500);
      observer.observe(form, {childList:true, subtree:true});
      clip.click();
    });
  }

  function takeFileInput(item, comment = false) {
    // Comments reuse an image input. Direct messages create a new input per click.
    const existing = comment ? null : new Set(document.querySelectorAll('body > input[type="file"]'));
    let input = null;
    function capture(event) {
      const node = event.target;
      if (event.isTrusted || input || !(node instanceof HTMLInputElement) ||
          node.type !== "file" || node.disabled || node.parentElement !== document.body) return;
      if (comment) {
        if (node.multiple || node.accept !== "image/*" || node.style.opacity !== "0" ||
            node.style.position !== "fixed" || !node.id) return;
      } else if (!node.multiple || node.style.display !== "none" || existing.has(node)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      input = node;
    }
    window.addEventListener("click", capture, true);
    try {
      item.click();
    } finally {
      window.removeEventListener("click", capture, true);
    }
    return input;
  }

  function acceptsFile(input, file) {
    // Match Boosty's extension and media wildcard checks.
    if (!input.accept) return true;
    const extension = "." + file.name.toLowerCase().split(".").pop();
    const media = file.type.toLowerCase().split("/")[0] + "/*";
    const types = input.accept.toLowerCase().replace(/\s+/g, "").split(",");
    return types.includes(extension) || types.includes(media);
  }

  function watchAttachments(container, page, comment = false) {
    const preview = comment ? commentPreview :
      'figure, img, video, audio, [class*="Block-scss--module_"], [class*="Attachments-scss--module_attachment_"]';
    return new Promise(function(resolve) {
      function finish(found) {
        observer.disconnect();
        clearTimeout(timeout);
        const current = (comment ? commentsEnabled : enabled) && container.isConnected && location.href === page;
        if (current && found) Diagnostics.write("attachments.preview");
        if (current && !found) showHint("attachments.unconfirmed");
        resolve(current && found);
      }
      const observer = new MutationObserver(function(records) {
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE && (node.matches(preview) || node.querySelector(preview))) {
              finish(true);
              return;
            }
          }
        }
      });
      const timeout = setTimeout(function() { finish(false); }, 15000);
      observer.observe(container, {childList:true, subtree:true});
    });
  }

  function disabled(form, clip) {
    return form.dataset.disabled === "true" || clip.matches(":disabled") || clip.getAttribute("aria-disabled") === "true";
  }

  async function attachImages(form, root, source, files) {
    const page = location.href;
    const images = files.filter(function(file) { return file.type.startsWith("image/"); });
    if (images.length < files.length) showHint("attachments.imagesOnly");

    // Boosty reads only files[0]. Wait for the preview and recheck the native limit.
    for (const file of images) {
      if (!commentsEnabled || !form.isConnected || !root.contains(form) ||
          location.href !== page || source !== document.activeElement) return;
      const clip = form.querySelector(commentClip);
      if (!clip || disabled(form, clip)) return showHint("attachments.limit");
      const icon = clip.querySelector('[class*="AttachmentButton-scss--module_iconAttach_"]');
      const input = takeFileInput(icon || clip, true);
      if (!input) return showHint("attachments.inputMissing");
      const data = new DataTransfer();
      data.items.add(file);
      input.files = data.files;
      if (input.files.length !== 1) return showHint("attachments.failed");
      const ready = watchAttachments(root, page, true);
      input.dispatchEvent(new Event("change", {bubbles:true}));
      Diagnostics.write("attachments.selected", 1);
      if (!await ready) return;
    }
  }

  async function attach(form, clip, container, data) {
    const page = location.href;
    const files = Array.from(data.files);
    const first = fileKind(files[0]);
    const kind = files.every(function(file) { return fileKind(file) === first; }) ? first : "file";
    const menu = await openMenu(form, clip);
    if (!enabled || location.href !== page || !clip.isConnected || !container.isConnected ||
        !form.contains(clip) || disabled(form, clip)) return;
    const item = menu && form.contains(menu) && menuItem(menu, kind);
    if (!item || item.disabled) return showHint("attachments.menuMissing");
    const input = takeFileInput(item);
    if (!input) return showHint("attachments.inputMissing");
    try {
      const accepted = files.filter(function(file) { return acceptsFile(input, file); });
      input.files = data.files;
      if (input.files.length !== files.length) throw new Error("File transfer failed");
      if (accepted.length) watchAttachments(container, page);
      // Boosty validates the files and removes its own input on change.
      input.dispatchEvent(new Event("change", {bubbles:true}));
      if (accepted.length < files.length) showHint("attachments.unsupported");
      if (accepted.length) Diagnostics.write("attachments.selected", accepted.length);
    } catch (error) {
      input.remove();
      throw error;
    }
  }

  function onPaste(event) {
    if (!event.isTrusted || event.defaultPrevented || !event.cancelable || !event.clipboardData?.files.length) return;
    const source = event.target.closest?.(editable);
    const form = source?.closest('[data-test-id="COMMON_PUBLISHER:ROOT"]');
    if (!form || source !== document.activeElement || source.closest(attachments) ||
        source.readOnly || source.disabled || form.dataset.disabled === "true") return;

    const comment = form.closest(commentRoot) || form.closest('[class*="CommentPublisher-scss--module_middleMain_"]');
    const dialog = !comment && enabled && isMessagesPage() && form.closest(message);
    const container = dialog && dialog.querySelector(attachments);
    if (comment ? !commentsEnabled : !container) return;
    const clip = form.querySelector(comment ? commentClip : button);
    if (!clip || disabled(form, clip)) return;

    // Only keep files supplied by this trusted paste. Leave normal text pastes alone.
    const files = Array.from(event.clipboardData.files);
    event.preventDefault();
    event.stopImmediatePropagation();
    notice?.remove();
    if (comment) {
      attachImages(form, comment, source, files).catch(function() { showHint("attachments.failed"); });
      return;
    }
    const data = new DataTransfer();
    for (const file of files) data.items.add(file);
    attach(form, clip, container, data).catch(function() { showHint("attachments.failed"); });
  }

  return {configure};
})();
