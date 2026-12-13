"use strict";

const uiStyle = BoostyPlus.css`
  :host { all: initial; display: block; position: relative; z-index: 4; width: 100%; color-scheme: dark; font: 13px/18px "Segoe UI", system-ui, sans-serif; color: #f3f1ef; }
  :host([hidden]) { display: none !important; }
  :host(.bc-message-tools) { position: absolute !important; width: 0 !important; height: 0 !important; margin: 0 !important; padding: 0 !important; }
  *, *::before, *::after { box-sizing: border-box; }
  .bar, .row { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  .bar { min-height: 34px; border-bottom: 1px solid #47454a; background: #232226; padding: 4px 6px; }
  :host(.bc-twitch-picker) .bar { display: none; }
  .right { margin-inline-start: auto; }
  /* Целая высота строки и оптическое центрирование подписей. */
  button, a, input, select { font: inherit; line-height: 16px; margin: 0; }
  button, a { display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: 5px; background: transparent; color: #e5e1df; padding: 4px 7px 6px; cursor: pointer; min-height: 26px; }
  button:hover, a:hover { background: #454146; }
  button[aria-pressed=true] { background: #51403a; color: #ffd1b6; }
  :focus-visible { outline: 2px solid #efa97d; outline-offset: -2px; }
  [hidden] { display: none !important; }
  .panel { overflow-y: auto; position: absolute; top: 100%; inset-inline: 3px; z-index: 5; border: 1px solid #555158; border-radius: 8px; background: #26252a; padding: 10px; box-shadow: 0 6px 18px #0005; }
  :host([data-opens-up]) .panel { top: auto; bottom: 100%; }
  .panel[popover] { position: fixed; margin: 0; color: inherit; font: inherit; }
  input, select { height: 32px; padding: 0 8px 2px; width: 100%; border: 1px solid #686169; border-radius: 5px; background: #1d1c20; color: #f4efeb; }
  input::placeholder { font: inherit; }
  label { display: grid; gap: 4px; margin-bottom: 8px; }
  .panel { overscroll-behavior: contain; }
  @media (forced-colors: none) {
    .panel, .set-list, .shortcuts, .pinned-channels { scrollbar-width: thin; scrollbar-color: #817a77 transparent; }
    ::-webkit-scrollbar { width: 7px; height: 7px; }
    ::-webkit-scrollbar-thumb { background: #817a77; border-radius: 6px; }
  }
  .hint { margin: 4px 0; color: #e0bfae; font-size: 12px; line-height: 16px; }
  .save { background: #51403a; color: #ffd1b6; }
`;
