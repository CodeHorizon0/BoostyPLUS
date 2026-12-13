"use strict";

const EmoteCompletion = {
  owners: new Set(),
  active: null,

  owner(input) {
    for (const tools of this.owners) {
      const editor = tools.getEditor();
      if (editor && (editor === input || editor.contains(input))) return tools;
    }
    return null;
  },

  token(editor, requireColon) {
    let source, end, node;
    if (editor instanceof HTMLTextAreaElement || editor instanceof HTMLInputElement) {
      if (editor.selectionStart !== editor.selectionEnd) return null;
      source = editor.value;
      end = editor.selectionStart;
    } else {
      const selection = document.getSelection();
      if (!selection?.isCollapsed || !editor.contains(selection.anchorNode) || selection.anchorNode?.nodeType !== Node.TEXT_NODE) return null;
      node = selection.anchorNode;
      source = node.data;
      end = selection.anchorOffset;
    }
    const match = /(?:^|\s)(:?[^\s:]{1,80})$/u.exec(source.slice(0, end));
    if (!match || (requireColon && !match[1].startsWith(":"))) return null;
    return {start:end - match[1].length, end, node, query:match[1].replace(/^:/, "").toLowerCase()};
  },

  suggest(tools, editor, colonOnly) {
    if (!tools?.emotes?.settings?.autocomplete) return false;
    const token = this.token(editor, colonOnly);
    if (!token) return false;
    const items = [];
    for (const emote of tools.emotes.catalog.values()) {
      if (emote.name.replace(/^:/, "").toLowerCase().startsWith(token.query)) items.push(emote);
      if (items.length >= 8) break;
    }
    if (!items.length) return false;
    if (tools.kind !== "completion") {
      this.active?.close();
      tools.open("completion", tools.picker);
    }
    this.active = tools;
    tools.completion = {items, token, editor, index:0};
    tools.panel.replaceChildren();
    for (const [index, item] of items.entries()) {
      const button = uiButton(item.name, this.choose.bind(this, tools, index));
      button.setAttribute("aria-pressed", String(index === 0));
      tools.panel.append(button);
    }
    return true;
  },

  choose(tools, index) {
    const {token, editor, items} = tools.completion;
    if (!editor.isConnected || !tools.emotes.settings?.autocomplete ||
        tools.emotes.catalog.get(items[index].name) !== items[index]) {
      tools.close();
      return;
    }
    editor.focus();
    if (token.node) {
      if (!editor.contains(token.node) || token.end > token.node.length) { tools.close(); return; }
      const range = document.createRange();
      range.setStart(token.node, token.start);
      range.setEnd(token.node, token.end);
      tools.range = range;
    } else editor.setSelectionRange(token.start, token.end);
    tools.insert(items[index]);
  }
};

PageSession.listen(document, "input", function(event) {
  if (event.isComposing || !event.target.matches?.("textarea,input,[contenteditable=true],[contenteditable=plaintext-only]")) return;
  const tools = EmoteCompletion.owner(event.target);
  if (!tools || !EmoteCompletion.suggest(tools, event.target, true)) EmoteCompletion.active?.close();
});
PageSession.listen(document, "keydown", function(event) {
  if (event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
  const editor = event.target;
  let tools = EmoteCompletion.active;
  if (!tools && event.key === "Tab") {
    tools = EmoteCompletion.owner(editor);
    if (!tools || !EmoteCompletion.suggest(tools, editor, false)) return;
  }
  if (!tools || tools.completion.editor !== editor) return;
  const selection = tools.completion;
  if (["Tab", "ArrowDown", "ArrowUp", "Escape"].includes(event.key)) {
    event.preventDefault();
    event.stopPropagation();
  }
  if (event.key === "Tab") EmoteCompletion.choose(tools, selection.index);
  else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    const length = selection.items.length;
    selection.index = (selection.index + (event.key === "ArrowUp" ? -1 : 1) + length) % length;
    for (const [index, button] of Array.from(tools.panel.children).entries()) button.setAttribute("aria-pressed", String(index === selection.index));
  } else if (event.key === "Escape" || ["Home","End","ArrowLeft","ArrowRight","Enter"].includes(event.key)) tools.close();
}, {capture:true});
