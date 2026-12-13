# Boosty PLUS

[Download](https://github.com/CodeHorizon0/BoostyPLUS/releases) · [Installation](#installation) · [Русский](readme.md)

**Boosty PLUS** lets you read Twitch chat while watching a Boosty stream, use your favorite emotes in messages and customize video playback. Choose which features to use in the extension menu.

## What changes on Boosty

- **Live chat.** Use the **Boosty** and **Twitch** buttons above the chat to switch between them while the stream keeps playing.
- **Creator channels.** The extension looks for a Twitch link in each creator's profile and remembers it. You can also choose a channel yourself.
- **Emotes.** Find Boosty, Twitch, 7TV, BTTV and FFZ emotes in one menu. Search by name, star your favorites and add sets from up to eight more channels.
- **Message history.** Recognized emote names turn into images, even in older messages. Choose where to show them, for example in chats and comments but not in posts.
- **Attachments.** Press **Ctrl + V** to paste a file into a private message or an image into a comment. Check the preview before sending.
- **Video.** Choose the video quality, watch in a floating window or resume where you left off. Turn on playback memory in the **Player** tab.
- **Layout and photos.** Widen the feed, switch to compact chat or try theater mode. Rotate and flip photos in the gallery.
- **Exchange rates.** Open **Rates** to see how much each currency is worth in rubles, based on Boosty data.

## Installation

Use Chrome, Edge or another desktop browser based on Chromium 120 or later.

1. Download the ZIP from [Releases](https://github.com/CodeHorizon0/BoostyPLUS/releases). Extract it to a folder you plan to keep.
2. Enter `chrome://extensions` in the address bar in Chrome or `edge://extensions` in Edge.
3. Turn on **Developer mode** and click **Load unpacked**.
4. Select the folder containing `manifest.json`. If an older Boosty tab shows a reload button, save your draft before clicking it.

Click **Boosty PLUS** in your browser's extensions menu to change settings. The **PLUS** button on Boosty opens a quick guide.

## Updates

Boosty PLUS checks [GitHub Releases](https://github.com/CodeHorizon0/BoostyPLUS/releases) on installation and every 12 hours while the browser is running. A **NEW** badge appears when a newer version is available. To check manually, open **Settings → GitHub releases → Check now**. You can also disable automatic checks, hide the badge or enable desktop notifications.

1. Click the new version number with the arrow and download the ZIP from the release page.
2. Extract the files into the same folder and replace the old files. Keep `manifest.json` in the same location.
3. Click the reload icon on the Boosty PLUS card on the extensions page, without uninstalling the extension. Refresh any Boosty tab still running the older version once.

The extension only checks for updates. You choose when to download and install them.

<details>
<summary>Which releases does the extension detect?</summary>

The checker reads the public release marked **Latest** in **CodeHorizon0/BoostyPLUS**. The tag, for example `v1.9.8` or `1.9.8`, should match the version inside the ZIP and be higher than the installed version. The release title and ZIP name do not affect detection. Drafts and prereleases are ignored.

</details>

## Common questions

<details>
<summary>How do I choose a Twitch channel for a creator?</summary>

Open the creator's Boosty profile once. The extension checks social links first, then the bio. If it finds one Twitch channel, it remembers it for that creator's streams, posts, comments and feed entries. This works across tabs and browser restarts.

In direct messages, the extension identifies the creator by a profile link or a known Boosty user ID. If an earlier version missed a channel, revisit the profile after updating.

If it can't find the link, click **Канал** above the chat, select **Указать вручную**, enter the Twitch username or URL and click **Сохранить**. Choose **Без Twitch** to hide Twitch for that creator. Manual choices take priority over automatic detection.

Switching back to Boosty closes Twitch chat and discards any unsent Twitch draft.

</details>

<details>
<summary>How do I add emotes? Why do some still appear as text?</summary>

- Click **Эмоуты** above a live chat or the smiley next to the send button in messages and comments.
- For all chats, click the gear in the emote menu, enter a Twitch username and click **Добавить**. For one conversation, click **Канал** next to the search box.
- Uninstalling the extension can erase channel choices. Add the channel again via the gear to refresh the messages already on screen.
- If you still see text, check the spelling, capitalization and available sets. In the **Emotes** tab, enable both the source and the place where you want emotes to appear.
- Extra emotes are sent as text. Other people see images if they have support for those emotes and the matching set.

Press **Tab** to complete an emote name. **Shift + click** the smiley to open the original Boosty menu.

</details>

<details>
<summary>What data does the extension use?</summary>

Update checks request release information from api.github.com without sending usernames, preferences or messages. The automatic check setting stays on this device.

Message text is processed in your browser. The extension sends public Twitch usernames to tEmotes and FFZ to load emote sets. Twitch chat opens when you switch to it.

Your browser stores settings, channel choices, favorites and playback positions. You can sync settings and playback positions across devices. Channels and favorites stay on your device. Automatic matches include the Boosty profile name, Twitch login, source, date and the creator's user ID if available.

For conversations with no identified creator or selected channel, the extension remembers up to three recent Twitch channels from Boosty streams on your device. It uses their public usernames to reload emote sets after a restart. Disable Twitch channel detection in the **Chat** tab to turn this off.

After installation or an update, the extension can reconnect to already open Boosty tabs. It never forces a page reload.

When you paste an attachment, Boosty handles the upload. The extension does not request ongoing clipboard access.

</details>

## Credits

- [More Boosty Remastered](https://github.com/IvanSavoskin/more-boosty-remastered) is the base project for the settings, page layout, player, gallery and exchange rates. The content downloader is excluded.
- [boosty-emotes](https://github.com/StimulCross/boosty-emotes) provided the Boosty smiley catalogue, emote recognition and overlays.
- [SevenTV/Extension](https://github.com/SevenTV/Extension) served as a reference for Twitch chat. Public sets work without a separate 7TV installation.

[Source code](https://github.com/CodeHorizon0/BoostyPLUS) · [MIT license](LICENSE)
