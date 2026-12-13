"use strict";

function showPinnedChannels(picker) {
  const box = picker.channelBox;
  picker.hidePreview();
  picker.browser.hidden = true;
  box.hidden = false;

  const header = pickerNode("div", "channel-header");
  const back = uiButton("‹", picker.back.bind(picker), "Назад к эмоутам");
  header.append(back, BoostyChat.element("strong", "Наборы каналов"));
  const body = pickerNode("div", "channel-body");
  const hint = pickerNode("p", "channel-note", "Эмоуты этих каналов доступны в чатах, комментариях и личных сообщениях.");

  const label = BoostyChat.element("label", "Логин или ссылка Twitch");
  const input = BoostyChat.element("input");
  label.htmlFor = input.id = "channel-login";
  input.placeholder = "pwgood, moddychat";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.maxLength = 1000;
  const add = uiButton("Добавить", submit);
  add.className = "channel-add";
  const controls = pickerNode("div", "channel-controls");
  controls.append(input, add);
  const error = pickerNode("div", "channel-error");
  error.setAttribute("role", "status");

  const title = pickerNode("div", "channel-title", "Подключённые каналы");
  const count = BoostyChat.element("span");
  count.setAttribute("aria-live", "polite");
  title.append(count);
  const list = pickerNode("ul", "channel-list");
  let busy = false;
  let previous;

  function render(names) {
    const key = names.join(",");
    if (previous === key) return;
    previous = key;
    count.textContent = names.length + " / " + BoostyChat.channelLimit;
    list.replaceChildren();
    for (const name of names) {
      const row = BoostyChat.element("li");
      const remove = uiButton("×", function() { update([], name); }, "Убрать " + name);
      row.append(BoostyChat.element("span", name), remove);
      list.append(row);
    }
  }

  async function update(additions, removal) {
    if (busy) return;
    busy = true;
    input.readOnly = true;
    add.disabled = true;
    error.textContent = "";
    try {
      const stored = await chrome.storage.local.get("emoteChannels");
      const names = new Set(BoostyChat.pinnedChannels(stored.emoteChannels));
      if (removal) {
        names.delete(removal);
      } else {
        const size = names.size;
        for (const login of additions) names.add(login);
        if (names.size === size) {
          error.textContent = "Эти каналы уже добавлены.";
          return;
        }
        if (names.size > BoostyChat.channelLimit) {
          error.textContent = "Можно подключить до " + BoostyChat.channelLimit + " каналов.";
          return;
        }
      }
      const updated = Array.from(names);
      await chrome.storage.local.set({emoteChannels:updated});
      Diagnostics.write("emotes.channelsSaved", updated.length);
      if (!box.contains(input)) return;
      render(updated);
      if (!removal) input.value = "";
      input.focus({preventScroll:true});
    } catch {
      error.textContent = "Не удалось изменить наборы. Попробуйте ещё раз.";
      Diagnostics.write("channel.saveFailed");
    } finally {
      busy = false;
      input.readOnly = false;
      add.disabled = !input.value.trim();
    }
  }

  function submit() {
    if (busy || add.disabled) return;
    const additions = input.value.split(/[,;\s]+/u).filter(Boolean).map(BoostyChat.channel);
    if (!additions.length || additions.includes("")) {
      error.textContent = "Проверьте логины или ссылки Twitch.";
      input.focus();
      return;
    }
    update(additions);
  }

  add.disabled = true;
  input.addEventListener("input", function() {
    error.textContent = "";
    add.disabled = busy || !input.value.trim();
  });
  input.addEventListener("keydown", function(event) {
    if (event.isTrusted && event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      submit();
    }
  });
  picker.syncChannels = render;
  render(picker.tools.emotes.settings.emoteChannels);
  body.append(hint, label, controls, error, title, list);
  box.replaceChildren(header, body);
  input.focus({preventScroll:true});
}
