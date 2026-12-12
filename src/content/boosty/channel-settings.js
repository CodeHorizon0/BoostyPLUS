"use strict";

function showChannelSettings(tools, owner, binding, detect, onSave) {
  if (!tools.open("mapping", tools.mapping)) return;
  const label = BoostyChat.element("label", "Twitch-канал для " + owner);
  const mode = BoostyChat.element("select");
  for (const [value, name] of [["auto", "Найти автоматически"], ["manual", "Указать вручную"], ["off", "Без Twitch"]]) {
    mode.add(new Option(name, value));
  }
  mode.value = binding === "-" ? "off" : binding ? "manual" : "auto";
  label.append(mode);
  const field = BoostyChat.element("label", "Логин или ссылка Twitch");
  const input = BoostyChat.element("input");
  input.autocomplete = "off";
  input.maxLength = 180;
  input.value = BoostyChat.channel(binding);
  field.append(input);
  const hint = BoostyChat.element("div");
  hint.className = "hint";
  hint.setAttribute("role", "status");
  function describe() {
    field.hidden = mode.value !== "manual";
    hint.textContent = "";
    if (mode.value === "auto") {
      const found = detect();
      hint.textContent = found ? "Найден канал " + found : "Однозначной ссылки нет. Можно указать логин вручную.";
    }
  }
  async function saveBinding() {
    const value = mode.value === "off" ? "-" : mode.value === "auto" ? "" : BoostyChat.channel(input.value);
    if (!value && mode.value === "manual") {
      hint.textContent = "Введите логин или ссылку на профиль twitch.tv.";
      input.focus();
      return;
    }
    save.disabled = true;
    try {
      const key = "channel:" + owner;
      if (value) await chrome.storage.local.set({[key]: value});
      else await chrome.storage.local.remove(key);
      Diagnostics.write("channel.saved");
      if (tools.panel.contains(save)) onSave(value);
    } catch {
      Diagnostics.write("channel.saveFailed");
      hint.textContent = "Не удалось сохранить привязку.";
    } finally { save.disabled = false; }
  }
  const save = uiButton("Сохранить", saveBinding);
  input.addEventListener("keydown", function(event) {
    if (event.isTrusted && event.key === "Enter" && !save.disabled) saveBinding();
  });
  save.className = "save";
  mode.addEventListener("change", describe);
  tools.panel.append(label, field, hint, save);
  describe();
  mode.focus();
}

