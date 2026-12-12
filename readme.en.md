# Boosty PLUS

[Русский](readme.md) · [Source](https://github.com/CodeHorizon0/BoostyPLUS) · [Releases](https://github.com/CodeHorizon0/BoostyPLUS/releases) · [MIT](LICENSE)

Boosty extension for Chromium 120+. Version 1.9.1. No build step required.

## Features

| Area | Features |
|---|---|
| Live streams | Switch between Boosty and Twitch without reloading the player. Use the creator’s social links or set the channel manually. |
| Emotes | Boosty, Twitch, 7TV, BTTV and FFZ. Search, favorites, overlays and up to 8 extra channels. |
| Messages | Emotes appear in message history. Open the smiley menu and choose "Канал" to link a channel. |
| Pages | Seven location switches for emotes. Wide pages, compact chat and slim scrollbars. |
| Media | Theater mode, picture-in-picture, preferred quality and resume playback. Rotate and flip photos. |
| Browser | Boosty exchange rates, update notifications and sync for settings and playback positions. |

## Shortcuts

- **Ctrl+V** - Files in DMs, images in comments.
- **Tab** - Complete an emote code.
- **Shift** + click smiley - Open the native Boosty picker.

## Install

1. Extract the archive to a permanent directory.
2. Enable developer mode at `chrome://extensions` or `edge://extensions`.
3. Choose **Load unpacked** and select the directory containing `manifest.json`.
4. Reload existing Boosty tabs. The toolbar icon opens Chat, Emotes, Player, Rates and Settings. The PLUS button in the Boosty header opens an introduction to the extension in a new tab.

For an unpacked update, replace the files at the original path and reload the extension. Previous channel mappings retain their keys when the extension ID stays the same. The store edition has separate storage. Running two copies may duplicate controls.

## Emotes in message history

Enable **Emotes → Direct messages** and the provider you need. To link a channel to one conversation, click the smiley and select **Канал**. To use the same set everywhere, open the gear in the picker and add the Twitch login.

For example, `pwgoodWoke` needs a set containing that exact code. Codes are case-sensitive. Adding a set updates existing messages automatically. Unknown codes stay as text.

With auto-detection enabled and no linked channel, the extension also checks the last three stream sets cached in this browser session. It skips conflicting images for the same code. Message text stays in the browser.

<details>
<summary>Chats, picker and attachments</summary>

### Chats and emotes

On `/<creator>/streams/video_stream` and `/<creator>/streams/only-chat`, select **Boosty** or **Twitch**. The player and Boosty draft stay in place. Switching back closes the Twitch widget and discards its unsent draft.

**Канал** sets the Twitch login or profile URL for the current Boosty creator, or disables Twitch for that creator. Automatic detection checks the creator card’s social links first. Duplicate links to one Twitch channel are accepted. A stream without a card can reuse the channel seen on that creator’s profile during the current browser session. The creator or stream description is the fallback. If one source lists several distinct channels, choose one manually. Manual mappings and the per-creator Twitch opt-out take precedence.

- Native emotes, 36 bundled Boosty smiley definitions, public global and channel sets from Twitch, 7TV, BetterTTV and FrankerFaceZ, zero-width overlays and FFZ visual modifiers.
- The picker loads nearby rows automatically as you scroll. Use the sidebar to jump directly to any set.
- Hover over a Boosty PLUS emote to preview the image and its layers. In Twitch, 7TV overlays also work on native emotes in adjacent message fragments. Repeated layers appear once. Thumbnails and messages use 2× images when available. Previews use the next available size, 3× or 4×. Single-size emotes use the same image throughout.
- The picker stays open after insertion and keeps the search, tab and scroll position. Press Escape or click outside to close it.
- Open **Эмоуты** above either chat. Use the source tabs, the star for favorites or the smiley for Boosty and Unicode emoji categories. Search by code or set name. Hover to preview an emote and click its star to save it.
- Select the gear in the lower right to manage **Наборы каналов**. Enter up to 8 Twitch logins or links separated by commas and click **Сохранить**. To remove a channel, click × next to the login and save. These extra sets are shared across chats, comments and conversations. **Канал** controls the primary channel and Twitch widget address.
- Click a heading to collapse a set or a thumbnail on the right to jump to it. The picker preserves duplicate codes across sets. Text rendering prefers the primary channel, then additional channels in list order, then global emotes. The preview flags conflicting variants.
- Type `:Kap`, or type `Kap` and press Tab. Use the arrow keys to select a suggestion, Tab to insert it and Escape to dismiss it.
- The Emotes tab has separate switches for Boosty chat, embedded Twitch chat, direct messages, comments, posts and feed, creator profiles and the post editor. Providers apply to all enabled locations. On upgrade, non-stream locations inherit the previous shared setting.
- Direct messages include existing history and older messages loaded while scrolling. Codes must exactly match an available emote, including case. Turning a location off restores the original text. Add channel sets using the gear in the picker. Feed posts use each creator's channel mapping.
- In direct messages and comments, click the smiley next to Send to open the picker. Use "Канал" at the bottom to link a Twitch channel to the conversation or post author. Select "Смайлы Boosty" or Shift-click the smiley to open the native menu.
- Custom emotes travel as text and require a compatible renderer on the recipient's side. Twitch manages subscriber permissions and personal inventory in its native widget.

### Paste attachments with Ctrl+V

Copy an image or file, focus the editor and press Ctrl+V. Check attachments before sending. The Chat tab has two independent switches, both on by default.

- **Images in comments** works in comments, replies and edits with an enabled paperclip. Boosty accepts one image at a time. The extension waits for each preview before adding the next image and stops when Boosty disables the paperclip.
- **Files in direct messages** selects the matching paperclip menu item. Mixed types use the generic file option.

The extension only takes files from user paste events. It requests no clipboard permissions, stores no files and never submits a comment or message. Boosty handles uploads and format validation. Plain text and stream chats retain their usual paste behavior.

In the console, `attachments.selected` indicates file selection and `attachments.preview` indicates a new attachment block in the draft. Neither event confirms server upload completion.

</details>

## Diagnostics and data

Open **F12 → Console** on the Boosty tab and filter by `[Boosty PLUS]`. Info is the default level. It shows chat attachment and switching, Twitch mapping mode, catalog loads with emote counts, favorites, video quality, PiP transitions, settings changes and operation failures. For example, `settings.saved.widescreen 1` means wide layout is enabled. Debug adds cache hits, picker use, emote insertion and gallery actions. Enable **Verbose** in DevTools to see them. Warnings retains startup notices and Off silences all events. An explicitly saved level is kept across updates. Events exclude messages, URLs, logins and emote codes. The extension stores no separate log.

Desktop update notifications are optional and request browser permission when enabled. The update badge works by default.

Settings, mappings, favorites and playback positions use local storage. Browser sync is opt-in for general preferences and positions. Mappings, additional channel lists, favorites and diagnostics stay local. Public Twitch logins identify the requested channel catalogs. New bookmark identifiers are hashed. When enabling sync, existing synced settings take priority and the most recent bookmark wins.

Public API requests use HTTPS without cookies. Rates use the Boosty API, catalogs use tEmotes and FFZ, and images load from provider CDNs. Channel requests contain the public Twitch login. The Twitch widget opens when selected. The extension requires no browser history or cookie permission.

<details>
<summary>Developer reference</summary>

### Internal API

Content scripts share `BoostyPlus` from `src/content/patches.js` in the extension's isolated world. List new modules after it in `manifest.json`. The API is private to extension scripts. Declare styles as static templates without substitutions. Use numeric CSS variables prefixed with `--bp-` for dynamic values.

```js
const chatTheme = BoostyPlus.css`
  [data-bc-chat] { font-size: var(--bp-chat-size, 14px); }
`;

const dispose = BoostyPlus.patch("chat.font", function(patch) {
  patch.styles(chatTheme);
  patch.variable(document.documentElement, "--bp-chat-size", 15, "px");
});
```

`BoostyPlus.patch(id, setup, root)` runs a synchronous setup once per ID and root. The root defaults to `document` and can also be a `ShadowRoot`. Keep the returned function and call `dispose()` on teardown or navigation. If setup throws, the API rolls back registered changes.

- `patch.on(target, event, handler, options)` attaches a listener for the lifetime of the patch.
- `patch.observe(node, options, handler)` attaches a MutationObserver.
- `patch.cleanup(fn)` registers a cleanup callback. Setup may also return a cleanup function. Callbacks run in reverse order.
- Use `patch.signal` to cancel related work. Revert changes made outside the API in your own cleanup callback.

See the Backspace and Delete guard in `boosty/delete-guard.js`, picker styles in `ui/chat-tools.js` and clipboard handling in `boosty/message-attachments.js`. Paths are relative to `src/content`.

### Code

| Directory | Responsibility |
|---|---|
| `src/content/index.js`, `domHelpers.js`, `gallery.js`, `playerChanges.js` | Boosty PLUS startup, layout, gallery and player. Startup also activates chat integrations. |
| `src/content/player`, `src/utils` | Player discovery, open shadow roots, media identity and playback bookmarks. |
| `src/content/boosty`, `src/content/twitch` | Page adapters, channel mapping, chat switching and embed support. |
| `src/content/emotes`, `src/content/ui` | Catalogs, tokens, modifiers, completion, editor insertion and picker. |
| `src/background`, `src/shared` | Message routing, remote APIs, sync, diagnostics and settings schema. |
| `src/popup`, `src/about` | Settings, exchange rates and the About page. |

Content script order is defined in `manifest.json`. The service worker loads its modules with `importScripts`. Edit the source, reload the unpacked extension, then refresh the page. No runtime packages or build step are needed.

</details>

## Code sources

| Project | Contribution |
|---|---|
| [More Boosty Remastered](https://github.com/IvanSavoskin/more-boosty-remastered) · [c6096c6](https://github.com/IvanSavoskin/more-boosty-remastered/tree/c6096c6) | Base fork. Boosty layout, player and gallery controls, playback positions, currency conversion and preferences. The content downloader is excluded. |
| [boosty-emotes](https://github.com/StimulCross/boosty-emotes) · [77fceb6](https://github.com/StimulCross/boosty-emotes/tree/77fceb6) | Boosty selectors, native smiley catalog, code parsing, overlays and FFZ modifier styles. |

[SevenTV/Extension](https://github.com/SevenTV/Extension) served as a reference for Twitch markup and overlays. Boosty PLUS implements compatibility independently. Public sets work without a separate 7TV installation.
