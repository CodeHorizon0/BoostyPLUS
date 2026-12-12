"use strict";

const pickerStyle = BoostyPlus.css`
  .emote-panel:not([hidden]) {
    display: flex; flex-direction: column; padding: 0; height: 428px; container-type: inline-size;
    background: #19191d; color: #f3f3f6; border-color: #424247; border-radius: 12px;
    box-shadow: 0 8px 24px #0006; overflow: hidden;
    font: 13px/1.35 "Segoe UI", system-ui, sans-serif;
  }
  .emote-panel:not([popover]) { left: auto; right: 3px; width: min(374px, 100% - 6px); }
  .emote-browser { display: flex; min-height: 0; flex: 1; flex-direction: column; }
  .source-tabs {
    display: flex; gap: 3px; padding: 6px; flex: none; background: #232328;
    overflow-x: auto; scrollbar-width: none;
  }
  .source-tabs button {
    flex: 1 0 auto; padding: 0 5px; height: 30px; border-radius: 6px;
    font-weight: 650; font-size: 12px; color: #bdbdc6; line-height: 1;
  }
  .source-tabs [data-source="favorites"], .source-tabs [data-source="smiles"] {
    font: 18px/1 "Segoe UI Symbol", system-ui, sans-serif;
  }
  .source-tabs [data-source="favorites"] { color: #ebbd67; }
  .source-tabs [data-source="7tv"] { font-style: italic; font-weight: 850; }
  .source-tabs button:hover, .set-rail button:hover, .message-actions button:hover { background: #35353c; color: white; }
  .source-tabs button[aria-pressed=true] { background: #543628; color: #ffb789; box-shadow: inset 0 -2px #f07b43; }
  .emote-search {
    flex: none; width: calc(100% - 14px); margin: 6px 7px; height: 32px;
    padding: 0 10px 0 31px; border-radius: 7px; background-color: #111114;
    background-image: radial-gradient(circle at 14px 14px, transparent 4px, #aaaab2 4.5px 5.5px, transparent 6px),
      linear-gradient(45deg, transparent 38%, #aaaab2 39% 61%, transparent 62%);
    background-size: 27px 30px, 6px 6px; background-position: left center, 18px 18px;
    background-repeat: no-repeat; border: 1px solid #36363c;
  }
  .emote-search::placeholder { color: #96969f; }
  .emote-search:focus-visible { outline: none; border-color: #b37957; }
  .picker-results { display: grid; grid-template-columns: minmax(0, 1fr) 39px; min-height: 0; flex: 1; border-top: 1px solid #303036; }
  .set-list, .shortcuts, .pinned-channels { overflow-y: auto; overscroll-behavior: contain; overflow-anchor: none; }
  .set-list {
    --tile-min: 38px; --tile-height: 40px; --tile-gap: 4px; --grid-padding: 6px;
    min-height: 0; scrollbar-gutter: stable; contain: layout paint style;
  }
  .emote-set summary {
    display: flex; align-items: center; gap: 6px; position: sticky; top: 0; z-index: 1;
    cursor: pointer; list-style: none; padding: 5px 10px 5px 7px;
    background: #202025; color: #f1f1f3; font-weight: 600; min-height: 32px;
  }
  .emote-set summary:hover { background: #29292f; }
  .emote-set summary::after {
    content: ""; width: 6px; height: 6px; border: solid #b2b2bd; border-width: 0 1.5px 1.5px 0;
    transform: rotate(-45deg); margin: 0 2px 0 3px;
  }
  .emote-set[open] summary::after { transform: rotate(45deg); margin-bottom: 4px; }
  .set-title { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .count { margin-left: auto; color: #adadb9; font-size: 11px; font-weight: 500; font-variant-numeric: tabular-nums; }
  .set-icon { width: 21px; height: 21px; display: grid; place-items: center; font-size: 19px; line-height: 1; flex: none; }
  .set-icon img { width: 21px; height: 21px; object-fit: contain; }
  .set-rail { min-height: 0; display: flex; flex-direction: column; align-items: stretch; background: #202025; border-left: 1px solid #34343b; }
  .shortcuts { min-height: 0; flex: 1; scrollbar-width: none; padding: 4px 0; }
  .set-rail button { padding: 0; width: 100%; height: 36px; border-radius: 0; color: #d7d7de; }
  .set-rail button[data-current] { background: #3a3434; box-shadow: inset -3px 0 #f07b43; }
  .set-rail .manage-sets { font-size: 19px; flex: none; border-top: 1px solid #39393e; }
  .emote-grid { padding: var(--grid-padding); }
  .emote-batch {
    display: grid; grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
    grid-auto-rows: var(--tile-height); gap: var(--tile-gap);
    block-size: calc(var(--rows) * (var(--tile-height) + var(--tile-gap)) - var(--tile-gap));
    contain: layout paint style; content-visibility: auto;
  }
  .emote-batch + .emote-batch { margin-top: var(--tile-gap); }
  .emote-cell { position: relative; min-width: 0; }
  .insert-emote {
    width: 100%; height: 100%; padding: 2px; border-radius: 6px; background: #242429;
    color: #fff; font-size: 25px; line-height: 1;
  }
  .insert-emote img { display: block; width: 100%; height: 35px; object-fit: contain; }
  .emote-cell:hover .insert-emote, .insert-emote:focus-visible { background: #393940; box-shadow: inset 0 0 0 1px #777780; }
  .emote-cell .star {
    position: absolute; right: 0; bottom: 0; width: 17px; min-height: 17px; height: 17px; padding: 0;
    color: #cccbd1; font-size: 12px; background: #19191d; border-radius: 5px;
  }
  .emote-cell .star[aria-pressed=true], .emote-cell .star:hover { color: #ffcb62; background: #392f1f; }
  @media (hover: hover) {
    .emote-cell:not(:hover):not(:focus-within) .star[aria-pressed=false] { visibility: hidden; }
  }
  .item-preview:popover-open {
    position: fixed; inset: auto; margin: 0; pointer-events: none; display: grid; gap: 4px; justify-items: center;
    max-width: min(174px, 88vw); padding: 11px 12px; text-align: center; overflow-wrap: anywhere;
    border-radius: 9px; color: #fafafa; font: 13px/1.3 "Segoe UI", system-ui, sans-serif;
    background: #242429; border: 1px solid #494950; box-shadow: 0 5px 20px #0008;
  }
  .item-preview img { width: 90px; height: 74px; object-fit: contain; }
  .item-preview .unicode { font-size: 48px; }
  .item-preview small { color: #c2c2cb; font-size: 11px; }
  .emote-panel .empty { color: #b6b6bf; padding: 30px 12px; text-align: center; }
  .emote-panel .hint:empty { display: none; }
  .emote-panel .hint:not(:empty) { margin: 0; padding: 6px 10px; }
  .emote-panel .message-actions { margin: 0; padding: 4px 8px; border-color: #37373d; background: #202025; }
  .message-actions button { color: #cacace; font-size: 12px; }
  .pinned-channels { padding: 12px; flex: 1; }
  .channel-header, .channel-list { display: flex; align-items: center; gap: 6px; }
  .channel-header button { font-size: 24px; line-height: 1; }
  .channel-list { flex-wrap: wrap; margin-bottom: 14px; }
  .channel-list button { background: #38383e; }
  .channel-list button:hover { color: #ffbaa4; }
  .pinned-channels p { color: #bcbcc3; }
  .pinned-channels input { background: #111114; }
  .pinned-channels .save { background: #ed7440; color: #18181b; font-weight: 650; width: 100%; height: 32px; }
  .pinned-channels .save:hover { background: #ff925e; }
  @container (max-width: 300px) {
    .source-tabs { gap: 1px; padding: 4px; }
    .source-tabs button { padding: 0 3px; font-size: 11px; }
  }
`;
