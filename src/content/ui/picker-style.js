"use strict";

const pickerStyle = BoostyPlus.css`
  .emote-panel:not([hidden]) {
    display: flex; flex-direction: column; padding: 0; height: 428px; container-type: inline-size;
    background: #19191d; color: #f3f3f6; border-color: #424247; border-radius: 12px;
    box-shadow: 0 8px 24px #0006; overflow: hidden;
    font: 13px/18px "Segoe UI", system-ui, sans-serif;
  }
  .emote-panel:not([popover]) { left: auto; right: 3px; width: min(374px, 100% - 6px); }
  .emote-browser { display: flex; min-height: 0; flex: 1; flex-direction: column; }
  .source-tabs {
    display: flex; gap: 3px; padding: 6px; flex: none; background: #232328;
    overflow-x: auto; scrollbar-width: none;
  }
  .source-tabs button {
    flex: 1 0 auto; padding: 0 5px 2px; height: 30px; border-radius: 6px;
    font-weight: 650; font-size: 12px; color: #bdbdc6; line-height: 16px;
  }
  .source-tabs [data-source="favorites"], .source-tabs [data-source="smiles"] {
    padding-block: 0; font: 18px/1 "Segoe UI Symbol", system-ui, sans-serif;
  }
  .source-tabs [data-source="favorites"] { color: #ebbd67; }
  .source-tabs [data-source="7tv"] { font-style: italic; font-weight: 850; }
  .source-tabs button:hover, .set-rail button:hover, .emote-search-row button:hover { background: #35353c; color: white; }
  .source-tabs button[aria-pressed=true] { background: #543628; color: #ffb789; box-shadow: inset 0 -2px #f07b43; }
  .emote-search-row { display: flex; align-items: center; gap: 6px; padding: 6px 7px; }
  .emote-search-row button { height: 32px; border-radius: 7px; background: #2a2a30; color: #dedee4; font-weight: 600; }
  .emote-search {
    min-width: 0; flex: 1; height: 32px;
    padding-inline: 31px 10px; border-radius: 7px; background-color: #111114;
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
    --tile-min: 38px; --tile-gap: 4px; --grid-padding: 6px;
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
  .set-title, .count { line-height: 16px; padding-bottom: 2px; }
  .set-title { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .count { margin-left: auto; color: #adadb9; font-size: 11px; font-weight: 500; font-variant-numeric: tabular-nums; }
  .set-icon { width: 21px; height: 21px; display: grid; place-items: center; font-size: 19px; line-height: 1; flex: none; }
  .set-icon img { width: 21px; height: 21px; object-fit: contain; }
  .set-rail { min-height: 0; display: flex; flex-direction: column; align-items: stretch; background: #202025; border-left: 1px solid #34343b; }
  .shortcuts { min-height: 0; flex: 1; scrollbar-width: none; padding: 4px 0; }
  .set-rail button { padding: 0; width: 100%; height: 36px; border-radius: 0; color: #d7d7de; }
  .set-rail button[data-current] { background: #3a3434; box-shadow: inset -3px 0 #f07b43; }
  .set-rail .manage-sets { font-size: 19px; line-height: 1; flex: none; border-top: 1px solid #39393e; }
  .emote-grid { container-type: inline-size; padding: var(--grid-padding); }
  .emote-batch {
    --tile-size: calc((100cqw + var(--tile-gap)) / var(--columns) - var(--tile-gap));
    display: grid; grid-template-columns: repeat(var(--columns), var(--tile-size));
    grid-auto-rows: var(--tile-size); gap: var(--tile-gap);
    block-size: calc(var(--rows) * (var(--tile-size) + var(--tile-gap)) - var(--tile-gap));
    contain: layout paint style; content-visibility: auto;
  }
  .emote-batch + .emote-batch { margin-top: var(--tile-gap); }
  .emote-cell { position: relative; min-width: 0; min-height: 0; width: 100%; aspect-ratio: 1 / 1; }
  .insert-emote {
    width: 100%; height: 100%; padding: 2px; border-radius: 6px; background: #242429;
    color: #fff; font-size: 25px; line-height: 1;
  }
  .insert-emote img { display: block; width: 100%; height: 100%; object-fit: contain; }
  .emote-cell:hover .insert-emote, .insert-emote:focus-visible { background: #393940; box-shadow: inset 0 0 0 1px #777780; }
  .emote-cell .star {
    position: absolute; right: 0; bottom: 0; width: 17px; min-height: 17px; height: 17px; padding: 0;
    color: #cccbd1; font-size: 12px; line-height: 1; background: #19191d; border-radius: 5px;
  }
  .emote-cell .star[aria-pressed=true], .emote-cell .star:hover { color: #ffcb62; background: #392f1f; }
  @media (hover: hover) {
    .emote-cell:not(:hover):not(:focus-within) .star[aria-pressed=false] { visibility: hidden; }
  }
  .item-preview:popover-open {
    position: fixed; inset: auto; margin: 0; pointer-events: none; display: grid; gap: 4px; justify-items: center;
    max-width: min(174px, 88vw); padding: 11px 12px; text-align: center; overflow-wrap: anywhere;
    border-radius: 9px; color: #fafafa; font: 13px/18px "Segoe UI", system-ui, sans-serif;
    background: #242429; border: 1px solid #494950; box-shadow: 0 5px 20px #0008;
  }
  .item-preview img { width: 90px; height: 74px; object-fit: contain; }
  .item-preview .unicode { font-size: 48px; }
  .item-preview small { color: #c2c2cb; font-size: 11px; }
  .emote-panel .empty { color: #b6b6bf; padding: 30px 12px; text-align: center; }
  .emote-panel .hint:empty { display: none; }
  .emote-panel .hint:not(:empty) { margin: 0; padding: 6px 10px; }
  .emote-panel:has(.pinned-channels:not([hidden])) { height: auto; }
  .pinned-channels { min-height: 0; }
  .channel-header {
    display: flex; align-items: center; gap: 6px; padding: 6px;
    background: #232328; border-bottom: 1px solid #36363c;
  }
  .channel-header button { width: 30px; height: 30px; padding: 0 0 3px; font-size: 24px; line-height: 1; }
  .channel-header strong { padding-bottom: 2px; font-size: 14px; font-weight: 650; }
  .channel-body { padding: 12px 14px 14px; }
  .channel-note { margin: 0 0 14px; color: #bdbdc6; line-height: 19px; }
  .channel-body label, .channel-title { font-weight: 600; margin: 0 0 6px; }
  .channel-controls { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 7px; }
  .channel-controls input, .channel-add { height: 34px; border-radius: 7px; }
  .channel-controls input { min-width: 0; background: #111114; border-color: #414148; }
  .channel-controls input::placeholder { color: #9999a4; }
  .channel-controls input:focus-visible { outline: none; border-color: #f48b52; }
  .channel-add { padding: 0 12px 2px; font-weight: 650; color: #1a1210; background: #f47b40; }
  .channel-add:hover { background: #ff955d; }
  .channel-add:disabled { background: #503326; color: #ffb990; cursor: default; }
  .channel-error:not(:empty) { margin-top: 6px; color: #ffb39e; font-size: 12px; }
  .channel-title { display: flex; justify-content: space-between; gap: 6px; margin-top: 16px; }
  .channel-title span { flex: none; font-weight: 400; color: #bdbdc6; font-variant-numeric: tabular-nums; }
  .channel-list { list-style: none; margin: 0; padding: 0; border-radius: 8px; background: #25252b; }
  .channel-list:empty, .channel-title:has(+ .channel-list:empty) { display: none; }
  .channel-list li { display: flex; align-items: center; gap: 6px; padding: 4px 5px 4px 10px; }
  .channel-list li + li { border-top: 1px solid #37373e; }
  .channel-list span { padding-bottom: 2px; overflow-wrap: anywhere; }
  .channel-list button { flex: none; margin-left: auto; width: 28px; height: 28px; padding: 0; font-size: 18px; line-height: 1; color: #bdbdc6; }
  .channel-list button:hover { color: #ffbaa4; background: #50332f; }
  @container (max-width: 275px) {
    .channel-controls { grid-template-columns: minmax(0, 1fr); }
    .channel-body { padding: 10px; }
  }
  @container (max-width: 300px) {
    .source-tabs { gap: 1px; padding: 4px; }
    .source-tabs button { padding-inline: 3px; font-size: 11px; }
  }
`;
