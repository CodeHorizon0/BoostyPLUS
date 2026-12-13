"use strict";

const playerControlsSheet = BoostyPlus.css`
  :host {
    display: inline-flex; flex: 0 0 auto; align-items: center;
    position: relative; z-index: 2; padding: 0; vertical-align: middle;
    background: transparent !important; box-shadow: none !important; color: #fff;
    font: 600 12px/16px "Segoe UI", system-ui, sans-serif;
  }
  button {
    appearance: none; box-sizing: border-box; min-width: 24px; height: 28px;
    display: inline-grid; place-items: center; margin: 0; padding: 0 5px 2px; border: 0; border-radius: 4px; background: transparent;
    color: inherit; font: inherit; cursor: pointer;
  }
  .pip { color: #fff; text-shadow: 0 1px 3px #000; }
  .pip:hover { color: #ffbf9b; }
  button:focus-visible { outline: 2px solid #ffbc98; outline-offset: -2px; }
`;
