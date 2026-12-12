"use strict";

class MessageTools extends ChatTools {
  constructor(getEditor, anchor, pickerEnabled) {
    super(false, getEditor, anchor);
    this.host.className = "bc-message-tools";
    this.bar.hidden = true;
    this.panel.popover = "manual";
    this.events = new AbortController();
    const options = {capture:true, signal:this.events.signal};
    window.addEventListener("resize", this.close.bind(this), options);
    if (!pickerEnabled) {
      anchor.addEventListener("pointerdown", this.close.bind(this), options);
      return;
    }
    anchor.addEventListener("pointerdown", this.capture.bind(this), options);
    anchor.addEventListener("click", this.onSmile.bind(this), options);
  }

  onSmile(event) {
    if (!event.isTrusted) return;
    if (event.shiftKey || this.anchor.dataset.active === "true") {
      this.close();
      return;
    }
    if (!this.getEditor() || this.anchor.closest('[data-disabled="true"]')) return;
    event.preventDefault();
    event.stopPropagation();
    this.openPicker();
  }

  open(kind, trigger) {
    if (!this.anchor.isConnected || !super.open(kind, trigger)) return false;
    const bounds = this.anchor.getBoundingClientRect();
    const width = Math.min(344, window.innerWidth - 16);
    const left = Math.max(8, Math.min(bounds.right - width, window.innerWidth - width - 8));
    const up = this.host.hasAttribute("data-opens-up");
    Object.assign(this.panel.style, {
      width: width + "px",
      left: left + "px",
      top: up ? "auto" : bounds.bottom + 5 + "px",
      bottom: up ? window.innerHeight - bounds.top + 5 + "px" : "auto"
    });
    this.panel.showPopover();
    return true;
  }

  openPicker() {
    super.openPicker();
    if (this.kind !== "picker") return;
    const actions = BoostyChat.element("div");
    actions.className = "row message-actions";
    const native = uiButton("Смайлы Boosty", this.openNative.bind(this));
    actions.append(native, this.mapping);
    this.panel.append(actions);
  }

  openNative() {
    this.close();
    // The programmatic click goes directly to Boosty's handler.
    this.anchor.click();
  }

  close() {
    if (this.panel.matches(":popover-open")) this.panel.hidePopover();
    super.close();
  }

  destroy() {
    this.events.abort();
    super.destroy();
  }
}
