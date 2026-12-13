"use strict";

const Releases = {
  repository: "CodeHorizon0/BoostyPLUS",

  version(tag) {
    if (typeof tag !== "string" || !/^v?(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){1,3}$/i.test(tag)) return null;
    const version = tag.replace(/^v/i, "");
    for (const part of version.split(".")) {
      if (Number(part) > 65535) return null;
    }
    return version;
  },

  available(tag) {
    const version = this.version(tag);
    if (!version) return null;
    const remote = version.split(".").map(Number);
    const local = chrome.runtime.getManifest().version.split(".").map(Number);
    for (let i = 0; i < 4; i++) {
      const diff = (remote[i] || 0) - (local[i] || 0);
      if (diff < 0) return null;
      if (diff > 0) {
        return {version, url: "https://github.com/" + this.repository + "/releases/tag/" + tag};
      }
    }
    return null;
  }
};
