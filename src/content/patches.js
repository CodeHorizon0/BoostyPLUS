"use strict";

// Content scripts share this binding only inside the extension's isolated world.
const BoostyPlus = (function() {
  const mounts = new WeakMap();
  const sheets = new WeakMap();
  const references = new WeakMap();

  function css(parts, ...values) {
    if (!Array.isArray(parts?.raw) || !Object.isFrozen(parts) || parts.length !== 1 || values.length) {
      throw new TypeError("Use a static CSS template without substitutions");
    }
    const source = parts[0];
    if (typeof source !== "string" || /@import|\b(?:url|image-set)\s*\(/i.test(source)) {
      throw new TypeError("External CSS resources are not supported");
    }
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(source);
    const token = Object.freeze({});
    sheets.set(token, sheet);
    return token;
  }

  function patch(id, setup, root = document) {
    if (root !== document && !(root instanceof ShadowRoot && root.ownerDocument === document)) {
      throw new TypeError("Invalid patch root");
    }
    if (typeof id !== "string" || !/^[a-z][a-z0-9.-]{0,63}$/.test(id) || typeof setup !== "function") {
      throw new TypeError("Expected a patch id and setup function");
    }
    if (!mounts.has(root)) mounts.set(root, new Map());
    const registry = mounts.get(root);
    if (registry.has(id)) return registry.get(id);

    const events = new AbortController();
    const undo = [];
    function active() {
      if (events.signal.aborted) throw new Error("Patch already disposed");
    }
    function dispose() {
      if (events.signal.aborted) return;
      registry.delete(id);
      events.abort();
      while (undo.length) {
        try { undo.pop()(); }
        catch { Diagnostics.write("patch.cleanupFailed"); }
      }
    }

    function cleanup(fn) {
      active();
      if (typeof fn !== "function") throw new TypeError("Expected cleanup function");
      undo.push(fn);
    }

    function styles(...tokens) {
      active();
      for (const token of tokens) {
        const sheet = sheets.get(token);
        if (!sheet) throw new TypeError("Expected BoostyPlus.css template");
        if (!references.has(root)) references.set(root, new Map());
        const counts = references.get(root);
        if (!counts.has(sheet)) root.adoptedStyleSheets.push(sheet);
        counts.set(sheet, (counts.get(sheet) || 0) + 1);
        cleanup(function() {
          const count = counts.get(sheet) - 1;
          if (count) {
            counts.set(sheet, count);
            return;
          }
          counts.delete(sheet);
          const index = root.adoptedStyleSheets.indexOf(sheet);
          if (index >= 0) root.adoptedStyleSheets.splice(index, 1);
        });
      }
    }

    function on(target, type, fn, options = {}) {
      active();
      if (typeof fn !== "function") throw new TypeError("Expected event handler");
      const config = typeof options === "boolean" ? {capture:options} : options;
      target.addEventListener(type, fn, {...config, signal:events.signal});
    }

    function observe(target, options, fn) {
      active();
      const observer = new MutationObserver(fn);
      observer.observe(target, options);
      cleanup(function() { observer.disconnect(); });
    }

    function variable(element, name, number, unit = "") {
      active();
      if (!/^--bp-[a-z0-9-]+$/.test(name) || !Number.isFinite(number) ||
          !["", "px", "%", "em", "rem", "ms"].includes(unit)) throw new TypeError("Invalid CSS variable");
      const style = element.style;
      const previous = style.getPropertyValue(name);
      const priority = style.getPropertyPriority(name);
      const value = String(number) + unit;
      style.setProperty(name, value);
      cleanup(function() {
        if (style.getPropertyValue(name) !== value || style.getPropertyPriority(name)) return;
        if (previous) style.setProperty(name, previous, priority);
        else style.removeProperty(name);
      });
    }

    registry.set(id, dispose);
    try {
      const result = setup(Object.freeze({styles, on, observe, variable, cleanup, signal:events.signal}));
      if (result !== undefined) cleanup(result);
    } catch (error) {
      dispose();
      throw error;
    }
    return dispose;
  }

  PageSession.cleanup(function() {
    const registry = mounts.get(document);
    if (registry) for (const dispose of registry.values()) dispose();
  });
  return Object.freeze({css, patch});
})();
