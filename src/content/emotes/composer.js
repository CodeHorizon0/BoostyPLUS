"use strict";

function insertNativeSmile(editor, item, range, selection) {
  const image = makeEmoteImage(item);
  image.dataset.type = "smile";
  image.dataset.provider = "boosty";
  image.dataset.tooltip = "true";
  image.dataset.id = item.name.slice(1, -1);
  image.alt = image.dataset.id;
  image.translate = false;
  range.deleteContents();
  range.insertNode(image);
  const space = document.createTextNode("\u00a0");
  image.after(space);
  range.setStartAfter(space);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  editor.dispatchEvent(new InputEvent("input", {bubbles: true, inputType: "insertText"}));
}

function insertEmote(editor, item, savedRange, isTwitch) {
  if (!editor || editor.disabled || editor.readOnly) return false;
  editor.focus({preventScroll:true});
  if (editor instanceof HTMLTextAreaElement || editor instanceof HTMLInputElement) {
    const start = editor.selectionStart ?? editor.value.length;
    const end = editor.selectionEnd ?? start;
    const before = start && !/\s/.test(editor.value[start - 1]) ? " " : "";
    editor.setRangeText(before + item.name + " ", start, end, "end");
    editor.dispatchEvent(new InputEvent("input", {bubbles: true, inputType: "insertText", data: item.name}));
    return true;
  }
  const selection = window.getSelection();
  if (!selection || !editor.isContentEditable) return false;
  let range = savedRange;
  if (!range || !editor.contains(range.commonAncestorContainer)) {
    range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
  }
  selection.removeAllRanges();
  selection.addRange(range);
  if (!isTwitch && item.provider === "boosty") {
    insertNativeSmile(editor, item, range, selection);
    return true;
  }
  const prefix = range.cloneRange();
  prefix.selectNodeContents(editor);
  prefix.setEnd(range.startContainer, range.startOffset);
  const before = /\S$/u.test(prefix.toString()) ? " " : "";
  // Native editing keeps the host editor's undo stack and input handling.
  return document.execCommand("insertText", false, before + item.name + " ");
}
