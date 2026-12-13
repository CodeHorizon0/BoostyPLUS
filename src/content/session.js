"use strict";

// Content scripts can outlive their extension context in an open tab.
const PageSession = (function() {
  const lifetime = new AbortController();
  const signal = lifetime.signal;

  function active() {
    if (signal.aborted) return false;
    try {
      if (chrome.runtime?.id) return true;
    } catch {
      // The runtime can disappear between two API calls.
    }
    lifetime.abort();
    return false;
  }

  function disconnected(error) {
    if (/extension context invalidated/i.test(error?.message ?? error)) lifetime.abort();
    return !active();
  }

  function cleanup(fn) {
    if (signal.aborted) fn();
    else signal.addEventListener("abort", fn, {once:true});
  }

  function listen(target, event, fn, options = {}) {
    target.addEventListener(event, fn, {...options, signal});
  }

  function task(fn) {
    return async function(...args) {
      if (!active()) return;
      try {
        return await fn(...args);
      } catch (error) {
        if (!disconnected(error)) Diagnostics.write("page.taskFailed");
      }
    };
  }

  async function message(payload) {
    if (!active()) return null;
    try {
      return await chrome.runtime.sendMessage(payload);
    } catch (error) {
      if (!disconnected(error)) Diagnostics.write("page.requestFailed");
      return null;
    }
  }

  function verify() {
    if (!active()) return;
    try { chrome.runtime.getManifest(); }
    catch (error) { disconnected(error); }
  }

  // The event only requests a local validity check. It cannot stop a live instance.
  listen(document, "boosty-plus:verify", verify);
  listen(window, "pageshow", verify);
  listen(window, "focus", verify);
  listen(navigation, "currententrychange", verify);
  return Object.freeze({active, cleanup, listen, message, task, disconnected});
})();
