"use strict";

BoostyPlus.patch("editor.delete", function(patch) {
  patch.on(window, "keydown", guardEmptyParagraph, {capture:true});

  function guardEmptyParagraph(event) {
    if (event.defaultPrevented || event.isComposing || (event.key !== "Backspace" && event.key !== "Delete")) return;
    const editor = event.target.closest?.('.ce-paragraph[contenteditable="true"]');
    if (!editor || !editor.closest(".codex-editor__redactor")) return;
    const selection = document.getSelection();
    if (!selection?.isCollapsed || !editor.contains(selection.anchorNode)) return;

    // Boosty calls removeChild even when a smile-only paragraph has no child at the caret.
    const anchor = selection.anchorNode;
    const index = selection.focusOffset - (event.key === "Backspace" ? 1 : 0);
    if (editor.textContent.replace(/[\u200b\ufeff]/g, "")) return;
    if (editor.querySelector(":not(br)")) {
      if (anchor.childNodes[index] || event.altKey || event.metaKey ||
          editor.querySelector(':not(img[data-type="smile"])')) return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  }
});
