"use strict";

function isMessagesPage() {
  return BoostyChat.messages(location.pathname);
}

function activatePageEmotes() {
  const post = '[data-test-id="COMMON_POST:ROOT"],[class*="Post-scss--module_root_"]';
  const dialogueContent = '[class*="DialogueMessageWrapper-scss--module_content_"]';
  const dialogueRow = ':is([id^="message:"], [class*="DialogueMessageWrapper-scss--module_message_"])';
  const markup = ':is([class*="BlockRenderer-scss--module_markup_"], [class*="BlockRenderer-scss--module_markupBlock_"])';
  const dialogueText = dialogueContent + "," + dialogueRow + " " + markup + ":not(" + dialogueContent + " *)";
  const dialogueHeader = '[class*="DialogueChatMate-scss--module_root_"],[class*="DialogueHeader"],[class*="DialogHeader"]';
  const authorArea = '[class*="AboutAuthor"],' + dialogueHeader;
  const chat = '[class*="Chat-scss--module_root_"]';
  const commentRoot = '[class*="CommentView-scss--module_root_"]';
  const profile = ['[class*="AboutAuthor-scss--module_content"]',
    '[class*="SubscriptionLevelsItem-scss--module_description_"]',
    '[class*="TargetItemCommon-scss--module_description_"]'].join(",");
  const messageForm = '[class*="MessageBasePublisher-scss--module_root_"]';
  const commentForm = '[data-test-id="COMMON_POST_COMMENTPUBLISHER:ROOT"], [class*="CommentPublisher-scss--module_root_"], [class*="EditedComment-scss--module_root_"], [class*="CommentPublisher-scss--module_middleMain_"]';
  const commonForm = '[data-test-id="COMMON_PUBLISHER:ROOT"]';
  const smileButton = 'button[class*="SmileButton-scss--module_root_"]';
  const auxiliary = '[class*="Attachments-scss--module_"], .ce-toolbar, .ce-inline-toolbar, .codex-editor-overlay';
  const editorForm = '[class*="BlogPostForm-scss--module_editor_"],[class*="MiniRichEditor-scss--module_editor_"]';
  const publisher = commonForm + ',[class*="Publisher-scss--module_root_"],[class*="EditedComment-scss--module_root_"],' + editorForm;
  const sections = [
    {key:"streamEmotes", root:chat, text:'[class*="ChatMessage-scss--module_text_"]'},
    {key:"postEmotes", root:post, text:'[class*="Post-scss--module_content_"]'},
    {key:"commentEmotes", root:commentRoot, text:'[class*="CommentView-scss--module_content_"]'},
    {key:"profileEmotes", root:profile, text:profile}
  ];
  let region;
  let messages;
  const textRegions = sections.map(function(section) { return section.text; }).join(",");
  let direct;
  const authorLink = '[class*="PostHeaderWithAuthor-scss--module_authorName_"]';
  const postLink = 'a[data-test-id="COMMON_CREATEDAT:ROOT"][href*="/posts/"],' +
    'a[class*="CreatedAt-scss--module_headerLink_"][href*="/posts/"]';
  const editorSelector = 'textarea,[contenteditable="true"]';
  const views = new Map();
  let prefs;
  let revision = 0;
  let scheduled = 0;
  const observer = new MutationObserver(onMutation);

  function pageOwner() {
    return BoostyChat.author(location.pathname);
  }

  function fromLink(element) {
    if (!element) return "";
    const anchor = element.closest("a[href]");
    for (const link of anchor ? [anchor] : element.querySelectorAll("a[href]")) {
      let url;
      try { url = new URL(link.href); } catch { continue; }
      if (url.origin !== location.origin) continue;
      const owner = BoostyChat.profileOwner(url.pathname);
      if (owner) return owner;
    }
    return "";
  }

  function contactOwner(header) {
    const user = new URLSearchParams(location.search).get("userId");
    const id = /^\d{1,20}$/.test(user || "") ? user : AuthorLinks.userId(header);
    return AuthorChannels.byUserId(id) || fromLink(header);
  }

  function ownerOf(root) {
    if (isMessagesPage()) {
      const query = new URLSearchParams(location.search);
      const id = query.get("dialogId");
      if (/^\d{1,20}$/.test(id || "")) return "dialog/" + id;
      const user = query.get("userId");
      if (/^\d{1,20}$/.test(user || "")) return "user/" + user;
      return contactOwner(document.querySelector(dialogueHeader));
    }
    const container = root.closest(post) || root;
    const header = container.querySelector(postLink);
    if (header) {
      const link = new URL(header.href);
      if (link.origin === location.origin && /^\/[^/]+\/posts\/[^/]+/.test(link.pathname)) {
        return BoostyChat.author(link.pathname);
      }
    }
    return fromLink(container.querySelector(authorLink)) || pageOwner();
  }

  function savedChannel(owner) {
    return owner && prefs.autodetect ? AuthorChannels.saved(owner) : "";
  }

  function detectChannel(owner) {
    if (direct) {
      const header = document.querySelector(dialogueHeader);
      const contact = contactOwner(header);
      const choice = AuthorChannels.binding(contact);
      if (choice) return BoostyChat.channel(choice);
      if (!prefs.autodetect) return "";
      const saved = savedChannel(contact);
      if (saved) return saved;
      const links = header?.querySelectorAll('a[href*="twitch.tv/"]') || [];
      const names = new Set();
      for (const link of links) {
        const name = BoostyChat.channel(link.href);
        if (name) names.add(name);
      }
      return names.size === 1 ? names.values().next().value : "";
    }
    if (!prefs.autodetect) return "";
    return savedChannel(owner) || (owner === pageOwner() ? AuthorLinks.detect(owner) : "");
  }

  function editorEnabled(form) {
    if (direct) return Boolean(form.closest(messageForm)) || !form.closest(commentForm + "," + editorForm + "," + chat);
    if (form.closest(commentForm)) return prefs.commentEmotes;
    if (form.closest(chat)) return prefs.streamEmotes;
    return prefs.editorEmotes;
  }

  function collectEditors(root) {
    const forms = new Map();
    // A publisher may contain several text blocks and a separate attachment editor.
    for (const editor of root.querySelectorAll(editorSelector)) {
      if (editor.closest(auxiliary)) continue;
      const form = editor.closest(commonForm) || editor.closest(publisher);
      if (!form || !root.contains(form) || form.dataset.disabled === "true" || !editorEnabled(form)) continue;
      if (!forms.has(form)) forms.set(form, new Set());
      forms.get(form).add(editor);
    }
    return forms;
  }

  function prepareEditors(view, owner) {
    const forms = prefs.picker || prefs.autocomplete ? collectEditors(view.root) : new Map();
    for (const [form, tools] of view.tools) {
      if (!forms.has(form) || view.owner !== owner || view.pickerEnabled !== prefs.picker) {
        tools.destroy();
        view.tools.delete(form);
      }
    }
    view.owner = owner;
    view.pickerEnabled = prefs.picker;
    for (const [form, editors] of forms) {
      const comment = form.closest(commentForm);
      const nativePicker = comment || form.closest(messageForm) || isMessagesPage();
      const smile = nativePicker ? form.querySelector(smileButton) : null;
      // Keep the inline comment layout intact while Boosty mounts the smile button.
      const anchor = smile || (comment ? form : null);
      let tools = view.tools.get(form);
      if (tools && tools.anchor !== anchor) {
        tools.destroy();
        tools = null;
      }
      if (!tools) {
        function getEditor() {
          if (tools.editors.has(document.activeElement)) tools.lastEditor = document.activeElement;
          if (tools.lastEditor?.isConnected && form.contains(tools.lastEditor) && tools.editors.has(tools.lastEditor)) return tools.lastEditor;
          for (const editor of tools.editors) {
            if (editor.isConnected && form.contains(editor)) return editor;
          }
          return null;
        }
        tools = anchor ? new MessageTools(getEditor, anchor, prefs.picker && Boolean(smile)) : new ChatTools(false, getEditor);
        tools.mapping = uiButton("Канал", function() {
          if (!owner || ownerOf(view.root) !== owner) return;
          showChannelSettings(tools, owner, AuthorChannels.binding(owner), function() { return detectChannel(owner); }, function() { tools.close(); });
        }, "Привязка Twitch-канала");
        if (!anchor) {
          tools.host.classList.add("bc-page-picker");
          tools.bar.append(tools.mapping);
        }
        tools.emotes = view.emotes;
        view.tools.set(form, tools);
      }
      if (tools.lastEditor && !editors.has(tools.lastEditor)) {
        tools.close();
        tools.lastEditor = null;
        tools.range = null;
      }
      tools.editors = editors;
      tools.refreshMapping?.();
      tools.picker.hidden = !prefs.picker;
      tools.mapping.hidden = !prefs.picker || !owner;
      tools.host.hidden = !prefs.picker && tools.kind !== "completion";
      if (comment) {
        form.querySelector(":scope > .bc-toolbar.bc-page-picker")?.remove();
        if (!tools.host.isConnected) document.body.append(tools.host);
      } else if (tools.host.parentNode !== form) form.prepend(tools.host);
    }
  }

  function remove(view) {
    view.emotes.destroy();
    for (const tools of view.tools.values()) tools.destroy();
    views.delete(view.root);
  }

  function reconcile() {
    scheduled = 0;
    const roots = new Set();
    // The conversation and its editor are siblings. Share their channel and catalog.
    if (direct) roots.add(document.body);
    for (const candidate of direct ? [] : document.querySelectorAll(region)) {
      if (candidate.matches(publisher) && !editorEnabled(candidate)) continue;
      let root = candidate;
      let parent = root.parentElement?.closest(region);
      while (parent) { root = parent; parent = root.parentElement?.closest(region); }
      roots.add(root);
    }
    for (const view of views.values()) if (!roots.has(view.root)) remove(view);
    const detected = detectChannel(pageOwner());
    for (const root of roots) {
      let view = views.get(root);
      if (!view) {
        view = {root, tools:new Map()};
        view.emotes = new EmoteChat(root, messages, function() {
          for (const tools of view.tools.values()) tools.menu?.refresh();
        });
        if (!direct) view.emotes.textRegions = textRegions;
        views.set(root, view);
        Diagnostics.write("pages.attach");
      }
      const owner = ownerOf(root);
      const binding = AuthorChannels.binding(owner);
      const automatic = direct || owner === pageOwner() ? detected : savedChannel(owner);
      const channel = binding === "-" ? "" : BoostyChat.channel(binding) || automatic;
      const useRecent = direct && prefs.autodetect && !binding && !channel &&
        !contactOwner(document.querySelector(dialogueHeader));
      view.emotes.configure(channel, direct ? {...prefs, history:true, useRecent, owner} : prefs);
      prepareEditors(view, owner);
    }
  }

  function schedule() {
    if (!scheduled) scheduled = requestAnimationFrame(reconcile);
  }

  function onMutation(records) {
    if (scheduled) return;
    if (!direct && prefs.autodetect && AuthorLinks.changed(records)) { schedule(); return; }
    const structural = [region, editorSelector, authorLink, postLink, smileButton, dialogueHeader].join(",");
    for (const record of records) {
      if (record.attributeName === "contenteditable" || record.attributeName === "data-disabled" ||
          record.type === "attributes" && record.target.matches(smileButton + "," + postLink + "," + authorLink)) {
        schedule(); return;
      }
      if (record.target.closest?.(dialogueHeader) || (record.target.closest?.(authorArea) && record.type === "attributes")) {
        schedule(); return;
      }
      for (const node of [...record.addedNodes, ...record.removedNodes]) {
        if (node.nodeType === 1 && (node.matches(structural) || node.querySelector(structural) ||
            node.matches("a") && record.target.closest?.(authorArea))) {
          schedule(); return;
        }
      }
    }
  }

  function selectSections() {
    direct = isMessagesPage();
    if (direct) {
      region = messageForm + "," + commonForm;
      messages = dialogueText;
      return;
    }
    const roots = [];
    const targets = [];
    for (const section of sections) {
      if (prefs[section.key]) {
        roots.push(section.root);
        targets.push(section.text);
      }
    }
    if (prefs.commentEmotes) roots.push(commentForm);
    if (prefs.editorEmotes) roots.push(publisher);
    region = roots.join(",");
    messages = targets.join(",");
  }

  const load = PageSession.task(async function loadPage() {
    const token = ++revision;
    const settings = await BoostyChat.settings({channels:true});
    if (token !== revision) return;
    prefs = settings;
    observer.disconnect();
    cancelAnimationFrame(scheduled);
    scheduled = 0;
    const enabled = ["boosty", ...BoostyChat.providers].some(function(provider) { return prefs[provider]; });
    const oldSelector = messages;
    selectSections();
    const active = enabled && !BoostyChat.stream(location.pathname) && BoostyChat.pageEmotesEnabled(prefs, location.pathname);
    if (!active || messages !== oldSelector) {
      for (const view of views.values()) remove(view);
    }
    if (!active) return;
    observer.observe(document.body, {subtree:true, childList:true, attributes:true, attributeFilter:["href", "class", "contenteditable", "data-disabled", "src", "data-user-id"]});
    reconcile();
  });

  PageSession.cleanup(function() {
    revision++;
    observer.disconnect();
    cancelAnimationFrame(scheduled);
    for (const view of views.values()) remove(view);
  });

  AuthorChannels.subscribe(function() {
    if (prefs && views.size) schedule();
  });
  chrome.storage.onChanged.addListener(function(changes, area) {
    if (area !== "local") return;
    if (direct && changes.recentStreamChannels) {
      for (const view of views.values()) {
        const emotes = view.emotes;
        if (emotes.settings?.useRecent) emotes.configure(emotes.channel, emotes.settings, true);
      }
    }
    if (changes.emoteChannels || hasPreferenceChanges(changes)) load();
  });
  PageSession.listen(navigation, "currententrychange", load);
  load();
}
