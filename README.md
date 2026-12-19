<picture>
  <source media="(prefers-color-scheme: dark) and (max-width: 600px)" srcset="docs/assets/banner-compact-dark.svg">
  <source media="(max-width: 600px)" srcset="docs/assets/banner-compact-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.svg">
  <img src="docs/assets/banner-light.svg" alt="aqt-aura. less to scroll past. hide distractions on YouTube with a browser extension." width="100%">
</picture>

Choose what stays visible on YouTube. Hide the sidebar and comments, blur thumbnails or filter your Home and Subscriptions feeds. You can also set daily time limits from the extension popup.

## Development

The extension uses WXT, React and TypeScript.

```sh
bun install
bun run dev
```

For Firefox, use `bun run dev:firefox`. Build with `bun run build` or `bun run build:firefox`.

## Roadmap

Plans include distraction controls for more sites and refinements to the popup.

## Credits

The YouTube controls are based on TubeMod.
