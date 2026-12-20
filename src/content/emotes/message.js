"use strict";

function makeEmoteImage(emote, enlarged = false) {
  const img = document.createElement("img");
  img.alt = emote.name;
  img.title = emote.name + " · " + BoostyChat.labels[emote.provider];
  img.loading = "lazy";
  img.decoding = "async";
  img.referrerPolicy = "no-referrer";
  const preview = enlarged && emote.previewSrc;
  if (preview || emote.fallbackSrc) {
    img.addEventListener("error", function retry() {
      if (img.src === preview && emote.fallbackSrc) {
        img.src = emote.src;
        return;
      }
      img.removeEventListener("error", retry);
      img.src = emote.fallbackSrc || emote.src;
    });
  }
  img.src = preview || emote.src;
  return img;
}

const renderedImages = new WeakMap();
const renderedText = new WeakMap();

function messageImage(item) {
  const image = makeEmoteImage(item);
  image.removeAttribute("title");
  renderedImages.set(image, item);
  return image;
}

const ffzEffectNames = ["Hidden","FlipX","FlipY","GrowX","Slide","Appear","Leave","Rotate","Rotate90","Greyscale","Sepia","Rainbow","HyperRed","Shake","Cursed","Jam","Bounce","NoSpace"];

function applyFfzEffects(image, flags) {
  if (!flags) return;
  image.classList.add("ffzEffect");
  for (let bit = 1; bit < ffzEffectNames.length; bit++) {
    if (flags & (1 << bit)) image.classList.add("ffz" + ffzEffectNames[bit]);
  }
}

function renderEmoteText(text, catalog, nativeLayers = null) {
  const parts = text.split(/(\s+)/u);
  if (!parts.some(catalog.has.bind(catalog))) return null;
  const span = BoostyChat.element("span");
  span.dataset.bcRender = "";
  renderedText.set(span, text);
  let stack = nativeLayers;
  const overlays = new Set();
  let space = "";
  for (const part of parts) {
    if (!part.trim()) {
      space += part;
      continue;
    }
    const item = catalog.get(part);
    if (item?.overlay && stack && (stack !== nativeLayers || item.provider === "7tv")) {
      if (item.provider === "7tv") {
        if (overlays.has(item.name)) {
          space = "";
          continue;
        }
        overlays.add(item.name);
      }
      if (item.flags) applyFfzEffects(stack.firstElementChild, item.flags);
      if (item.flags & 1) { space = ""; continue; }
      const image = messageImage(item);
      image.className = "bc-overlay";
      stack.append(image);
    } else {
      if (space) span.append(space);
      overlays.clear();
      stack = null;
      if (item) {
        stack = BoostyChat.element("span");
        stack.className = "bc-emote";
        stack.append(messageImage(item));
        span.append(stack);
      } else span.append(part);
    }
    space = "";
  }
  if (space) span.append(space);
  return span;
}
