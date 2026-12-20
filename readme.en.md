# Boosty PLUS

[Download ZIP](https://github.com/CodeHorizon0/BoostyPLUS/releases/latest) · [Русский](readme.md)

An extension for Chrome and Edge. Click the **Boosty PLUS** icon in your browser to open settings. The **PLUS** button on Boosty opens the help page.

## Features

- **Twitch chat on Boosty.** Switch between chats while the stream keeps playing.
- **Copy messages.** Hover over a live Boosty or Twitch chat message and click the copy icon to copy its text and emote codes without the username or timestamp.
- **Boosty, Twitch, 7TV, BTTV and FFZ emotes.** Choose where emote names turn into images. Streams, messages, comments, posts and profiles have separate switches.
- **Quick entry.** Browse the picker, star your favorites or type part of a name and press Tab.
- **Attachments.** Press Ctrl+V to paste files into direct messages or images into comments. You decide when to send them.
- **Player.** Select video quality, use theater mode or picture-in-picture and resume where you left off.
- **Layout and photos.** Adjust feed width, compact chat and scrollbars. Rotate or flip photos in the gallery.

The **Rates** tab shows Boosty's exchange rates in rubles.

## Install and update

1. Extract the ZIP to a folder you plan to keep.
2. Open `chrome://extensions` or `edge://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.

When **NEW** appears on the icon, open the release link. Replace the files in the same folder and click the reload icon on the extensions page. Keep the extension installed to retain your settings. Under **Settings**, you can check manually or turn off automatic checks every 12 hours.

## Link a Twitch channel

Visit the creator's Boosty profile once. The extension remembers the Twitch channel listed in their social links or bio. Click **Канал** above the chat to choose a channel manually or **Без Twitch** to disable Twitch for this creator.

Use the gear in the picker to add up to eight channels across chats. You can also choose a channel for a specific conversation.

## Privacy

Message text is processed in your browser. The extension sends public Twitch usernames to tEmotes and FFZ to load emotes. Channel links and favorites stay on your device. Syncing settings and playback positions is optional.

## Credits

- [More Boosty Remastered](https://github.com/IvanSavoskin/more-boosty-remastered) provided the base extension, settings, layout, player, gallery and exchange rates. The downloader is excluded.
- [boosty-emotes](https://github.com/StimulCross/boosty-emotes) provided the Boosty catalog, emote recognition and overlays.
- [SevenTV/Extension](https://github.com/SevenTV/Extension) served as a reference for Twitch chat integration.

[Source code](https://github.com/CodeHorizon0/BoostyPLUS) · [MIT license](LICENSE)
