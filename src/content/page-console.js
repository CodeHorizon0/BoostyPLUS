"use strict";

Diagnostics.sink = function(event, count) {
  const level = Diagnostics.events[event];
  if (count === null) console[level]("[Boosty PLUS]", event);
  else console[level]("[Boosty PLUS]", event, count);
};

chrome.runtime.onMessage.addListener(function(message, sender) {
  if (sender.id === chrome.runtime.id && message?.type === "console.event") {
    Diagnostics.write(message.event, message.count);
  }
});
