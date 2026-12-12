"use strict";

function showPinnedChannels(picker) {
  const box = picker.channelBox;
  box.hidden = false;
  picker.browser.hidden = true;
  picker.hidePreview();
  const header = BoostyChat.element("div");
  header.className = "channel-header";
  const back = uiButton("‹", picker.back.bind(picker), "Назад к эмоутам");
  header.append(back, BoostyChat.element("strong", "Наборы каналов"));
  const hint = BoostyChat.element("p", "Дополнительные наборы доступны во всех чатах, комментариях и переписке.");
  const list = BoostyChat.element("div");
  list.className = "channel-list";
  const label = BoostyChat.element("label", "Логин или ссылка Twitch");
  const input = BoostyChat.element("input");
  input.placeholder = "pwgood, moddychat";
  input.autocomplete = "off";
  input.maxLength = 1000;
  label.append(input);
  const error = BoostyChat.element("div");
  error.setAttribute("role", "status");
  error.className = "hint";
  const names = new Set(picker.tools.emotes.settings.emoteChannels);
  const save = uiButton("Сохранить", submit);
  save.className = "save";

  function renderNames() {
    list.replaceChildren();
    for (const name of names) {
      const chip = uiButton(name + "  ×", function() {
        names.delete(name);
        renderNames();
        error.textContent = "";
      }, "Убрать " + name);
      list.append(chip);
    }
  }

  async function submit() {
    if (save.disabled) return;
    const updated = new Set(names);
    for (const value of input.value.split(/[,;\s]+/u).filter(Boolean)) {
      const channel = BoostyChat.channel(value);
      if (!channel) {
        error.textContent = "Проверьте логины или ссылки Twitch.";
        input.focus();
        return;
      }
      updated.add(channel);
    }
    if (updated.size > BoostyChat.channelLimit) {
      error.textContent = "Максимум каналов: " + BoostyChat.channelLimit;
      return;
    }
    save.disabled = true;
    try {
      await chrome.storage.local.set({emoteChannels:Array.from(updated)});
      Diagnostics.write("emotes.channelsSaved", updated.size);
      if (box.contains(save)) picker.back();
    } catch {
      error.textContent = "Не удалось сохранить наборы.";
      Diagnostics.write("channel.saveFailed");
    } finally { save.disabled = false; }
  }

  input.addEventListener("keydown", function(event) {
    if (event.isTrusted && event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      submit();
    }
  });
  renderNames();
  box.replaceChildren(header, hint, list, label, error, save);
  input.focus();
}
