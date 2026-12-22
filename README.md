<picture>
  <source media="(prefers-color-scheme: dark) and (max-width: 600px)" srcset="docs/assets/banner-compact-dark.svg">
  <source media="(max-width: 600px)" srcset="docs/assets/banner-compact-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.svg">
  <img src="docs/assets/banner-light.svg" alt="aqt-aura. less to scroll past. hide distractions on YouTube with a browser extension." width="100%">
</picture>

Choose what stays visible on YouTube. Hide the sidebar and comments, blur thumbnails or filter your Home and Subscriptions feeds. You can also set daily time limits from the extension popup.

## Features

- **YouTube**: Hide more than 80 distracting elements (feed sections, Shorts, sidebar entries, comments, player buttons), blur thumbnails, lowercase titles, redirect Shorts to the normal player, and set a default playback speed with an in-player speed control. Music videos and livestreams stay at 1x.
- **Skip segments and dislikes**: Skip sponsors, self-promotion, reminders, intros and outros with data from SponsorBlock, mark them on the timeline, and show estimated dislikes from Return YouTube Dislike. Both are off until you turn them on. SponsorBlock only receives a short hash prefix that many videos share; Return YouTube Dislike receives the video id.
- **Time Limits**: Daily minute budgets per domain (subdomains included). Time counts while a site has the focus or plays sound. Once a budget is used up, its tabs are replaced by a block page until the next day. Raising or removing a limit takes effect the next day.
- **Book Search**: Search links for Z-Library, Anna's Archive, and Project Gutenberg on Goodreads, Hardcover, and StoryGraph book pages.
- **Blinkist Library**: Save summaries from the Blinkist reader, read them offline in the popup, and export the library as JSON.
- **Prime Video**: Removes the dark backdrop that covers the video while the player controls are visible.

## How it works

- YouTube tweaks are applied as one generated stylesheet, so hidden elements never flash on screen. The few rules CSS cannot express fall back to XPath.
- The background service worker records usage on a 30-second alarm that only runs while a site with a time limit is in use, so the worker can sleep the rest of the time. It also sends tabs of used-up sites to the block page, so limited sites run no extra script. Everything is kept in extension storage.
- Settings live in typed WXT storage items next to the feature that owns them; `utils/legacy-storage.ts` migrates data from earlier builds.

## Development

The extension uses WXT, React and TypeScript.

```sh
bun install
bun run dev          # Chrome
bun run dev:firefox
bun run test
bun run compile      # type check
bun run lint
bun run build
```

For a Firefox build, use `bun run build:firefox`.

## Roadmap

Plans include distraction controls for more sites and refinements to the popup.

## Credits

The YouTube controls are based on TubeMod.

Segment data comes from [SponsorBlock](https://sponsor.ajay.app/), used under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Dislike estimates come from [Return YouTube Dislike](https://returnyoutubedislike.com/).
