"use strict";

// Only the page world can access the Editor.js instances owned by Boosty.
(function protectMessageEditors() {
  const installed = Symbol.for("boosty-plus.message-editor-queue");
  if (document[installed]) return;
  document[installed] = true;
  const editors = new WeakSet();
  const holderSelector = '[class*="Publisher-scss--module_editor_"],[class*="Attachments-scss--module_attachments_"]';
  const wrapper = ".codex-editor";

  function serialize(editor, holder) {
    if (editor.configuration?.holder !== holder || typeof editor.render !== "function") return;
    let pending = null;

    // Editor.js snapshots blocks before clearing them asynchronously.
    function queue(target, key) {
      const method = target?.[key];
      if (typeof method !== "function") return;
      target[key] = function(...args) {
        function run() {
          if (editor.configuration?.holder !== holder || !holder.isConnected) return;
          return method.apply(target, args);
        }
        const result = pending ? pending.then(run, run) : Promise.resolve(run());
        pending = result;
        return result;
      };
    }

    queue(editor, "render");
    queue(editor, "clear");
    queue(editor.readOnly, "toggle");
  }

  function protect(editor, holder) {
    if (!editor || editors.has(editor) || !(editor.isReady instanceof Promise)) return;
    if (editor.configuration?.holder === holder) {
      editors.add(editor);
      serialize(editor, holder);
      return;
    }

    // Install before Boosty's first queued isReady callbacks can both call render.
    const initialize = editor.exportAPI;
    if (typeof initialize !== "function" || editor.constructor?.version !== "2.31.4") return;
    editors.add(editor);
    editor.exportAPI = function(core) {
      const result = initialize.call(this, core);
      serialize(this, holder);
      return result;
    };
  }

  function inspect(root) {
    const holder = root.parentElement;
    if (!holder?.matches(holderSelector) || !holder.closest('[class*="MessageBasePublisher-scss--module_root_"]')) return;

    // Both message components keep the holder ref immediately before the editor ref.
    const key = Object.keys(holder).find(function(name) { return name.startsWith("__reactFiber$"); });
    if (!key) return;
    let fiber = holder[key];
    for (let depth = 0; fiber && depth < 16; depth++, fiber = fiber.return) {
      let hook = fiber.memoizedState;
      for (let index = 0; hook && index < 80; index++, hook = hook.next) {
        if (hook.memoizedState?.current !== holder) continue;
        protect(hook.next?.memoizedState?.current, holder);
        return;
      }
    }
  }

  const observer = new MutationObserver(function(records) {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE || !node.isConnected) continue;
        if (node.matches(wrapper)) inspect(node);
        else if (node.childElementCount) {
          for (const root of node.querySelectorAll(wrapper)) inspect(root);
        }
      }
    }
  });

  function route() {
    observer.disconnect();
    if (!/^\/(?:app\/)?messages(?:\/|$)/.test(location.pathname)) return;
    observer.observe(document, {subtree:true, childList:true});
    for (const root of document.querySelectorAll(wrapper)) inspect(root);
  }

  navigation.addEventListener("currententrychange", route);
  route();
})();
