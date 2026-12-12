"use strict";

const GALLERY_BUTTON_GROUP_ID = "bp-gallery-button-group";
const TOOLBAR_SELECTOR = ".pswp__top-bar";
const CLOSE_BUTTON_SELECTOR = ".pswp__button--close";
const CURRENT_IMAGE_SELECTOR = ".pswp__item--current img.pswp__img";
const IMAGE_SELECTOR = ".pswp__item[aria-hidden=false] img.pswp__img";
const VK_VIDEO_PLAYER_SHADOW_CONTAINER_SELECTOR = ".pswp__item[aria-hidden=false] vk-video-player .shadow-root-container";
const trackedGalleries = new Map();
const imageStates = new WeakMap();
const imageObservers = new Map();
const pendingStyleUpdates = new WeakSet();
const DEFAULT_STATE = Object.freeze({
    rotation: 0,
    flipX: 1,
    flipY: 1
});
const BUTTONS = [
    {
        icon: rotateLeft,
        title: "Повернуть влево",
        onClick: function(image) {
            rotateImage(image, -90);
        }
    },
    {
        icon: rotateRight,
        title: "Повернуть вправо",
        onClick: function(image) {
            rotateImage(image, 90);
        }
    },
    {
        icon: flipHorizontal,
        title: "Отразить по горизонтали",
        onClick: function(image) {
            flipImage(image, "horizontal");
        }
    },
    {
        icon: flipVertical,
        title: "Отразить по вертикали",
        onClick: function(image) {
            flipImage(image, "vertical");
        }
    }
];

function hasCustomTransform(state) {
    return state.rotation % 360 !== 0 || state.flipX !== 1 || state.flipY !== 1;
}

function normalizeRotation(value) {
    const normalized = value % 360;
    if (normalized === 0) {
        return 0;
    }
    return normalized < 0 ? normalized + 360 : normalized;
}

function applyImageTransform(image, state) {
    const baseTransform = image.dataset.mbBaseTransform ?? image.style.transform ?? "";
    const transforms = [];
    if (state.rotation % 360 !== 0) {
        transforms.push(`rotate(${state.rotation}deg)`);
    }
    if (state.flipX !== 1) {
        transforms.push(`scaleX(${state.flipX})`);
    }
    if (state.flipY !== 1) {
        transforms.push(`scaleY(${state.flipY})`);
    }
    pendingStyleUpdates.add(image);
    image.style.transform = transforms.length === 0 ? baseTransform.trim() : `${baseTransform} ${transforms.join(" ")}`.trim();
}

function ensureImageObserver(image) {
    if (imageObservers.has(image)) {
        return;
    }
    const observer = new MutationObserver(function() {
        if (pendingStyleUpdates.has(image)) {
            pendingStyleUpdates.delete(image);
            return;
        }
        image.dataset.mbBaseTransform = image.style.transform || "";
        const state = imageStates.get(image);
        if (state && hasCustomTransform(state)) {
            applyImageTransform(image, state);
        }
    });
    observer.observe(image, {
        attributes: true,
        attributeFilter: [
            "style"
        ]
    });
    imageObservers.set(image, observer);
}

function resetImageState(image) {
    imageStates.set(image, {
        ...DEFAULT_STATE
    });
    image.dataset.mbBaseTransform = image.style.transform || "";
    pendingStyleUpdates.add(image);
    image.style.transform = image.dataset.mbBaseTransform ?? "";
}

function prepareImage(image) {
    if (image.dataset.mbGalleryReady === "true") {
        return;
    }
    image.addEventListener("load", onGalleryImageLoad);
    resetImageState(image);
    ensureImageObserver(image);
    image.dataset.mbGalleryReady = "true";
}

function updateImageState(image, updater) {
    const currentState = {
        ...imageStates.get(image) ?? DEFAULT_STATE
    };
    updater(currentState);
    currentState.rotation = normalizeRotation(currentState.rotation);
    imageStates.set(image, currentState);
    if (image.dataset.mbBaseTransform === undefined) {
        image.dataset.mbBaseTransform = image.style.transform || "";
    }
    applyImageTransform(image, currentState);
}

function rotateImage(image, delta) {
    updateImageState(image, function(state) {
        state.rotation += delta;
    });
    Diagnostics.write("gallery.rotated");
}

function flipImage(image, axis) {
    updateImageState(image, function(state) {
        if (axis === "horizontal") {
            state.flipX = state.flipX === 1 ? -1 : 1;
            return;
        }
        state.flipY = state.flipY === 1 ? -1 : 1;
    });
    Diagnostics.write("gallery.flipped");
}

function getCurrentImage(gallery) {
    return gallery.querySelector(CURRENT_IMAGE_SELECTOR) ?? gallery.querySelector(IMAGE_SELECTOR) ?? gallery.querySelector(VK_VIDEO_PLAYER_SHADOW_CONTAINER_SELECTOR)?.shadowRoot?.querySelector(".container:not(.hidden)") ?? gallery.querySelector(VK_VIDEO_PLAYER_SHADOW_CONTAINER_SELECTOR)?.shadowRoot?.querySelector("video") ?? null;
}

function handleButtonClick(gallery, handler) {
    const currentImage = getCurrentImage(gallery);
    if (!currentImage) {
        return;
    }
    prepareImage(currentImage);
    handler(currentImage);
}

function injectTransformButtons(gallery) {
    const toolbar = gallery.querySelector(TOOLBAR_SELECTOR);
    if (toolbar) {
        if (toolbar.dataset.mbButtonsReady === "true") {
            return;
        }
        const closeButton = toolbar.querySelector(CLOSE_BUTTON_SELECTOR);
        const group = document.createElement("div");
        group.id = GALLERY_BUTTON_GROUP_ID;
        group.classList.add("bp-pswp-button-group");
        for (const config of BUTTONS) {
            const button = document.createElement("button");
            button.type = "button";
            button.classList.add("pswp__button", "bp-pswp-button");
            button.title = config.title;
            button.setAttribute("aria-label", config.title);
            const svg = new DOMParser().parseFromString(config.icon.trim(), "image/svg+xml").documentElement;
            button.append(document.importNode(svg, true));
            button.addEventListener("click", function(event) {
                event.stopPropagation();
                event.preventDefault();
                handleButtonClick(gallery, config.onClick);
            });
            group.append(button);
        }
        if (closeButton) closeButton.before(group);
        else toolbar.append(group);
        toolbar.dataset.mbButtonsReady = "true";
    }
}

function observeGalleryImages(gallery) {
    const syncImages = function() {
        injectTransformButtons(gallery);
        const images = gallery.querySelectorAll(IMAGE_SELECTOR);
        for (const image of images) {
            prepareImage(image);
        }
    };
    const observer = new MutationObserver(syncImages);
    observer.observe(gallery, {
        childList: true,
        subtree: true
    });
    syncImages();
    return observer;
}

function enhanceGallery(gallery) {
    if (trackedGalleries.has(gallery)) {
        return;
    }
    trackedGalleries.set(gallery, observeGalleryImages(gallery));
}

function onGalleryImageLoad(event) {
    const image = event.currentTarget;
    image.style.transform = image.dataset.mbBaseTransform || "";
    resetImageState(image);
}

function releaseGalleries(enabled) {
    for (const [gallery, observer] of trackedGalleries) {
        if (enabled && gallery.isConnected) continue;
        observer.disconnect();
        gallery.querySelector("#" + GALLERY_BUTTON_GROUP_ID)?.remove();
        const toolbar = gallery.querySelector(TOOLBAR_SELECTOR);
        if (toolbar) delete toolbar.dataset.mbButtonsReady;
        trackedGalleries.delete(gallery);
    }
    for (const [image, observer] of imageObservers) {
        if (enabled && image.isConnected) continue;
        observer.disconnect();
        image.removeEventListener("load", onGalleryImageLoad);
        image.style.transform = image.dataset.mbBaseTransform || "";
        delete image.dataset.mbGalleryReady;
        delete image.dataset.mbBaseTransform;
        imageObservers.delete(image);
        imageStates.delete(image);
    }
}
