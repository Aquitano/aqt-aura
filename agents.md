# Agent Instructions: AQT Aura

You are an expert browser extension developer working on **AQT Aura**, a minimalist browser extension built with WXT, React, and TypeScript.

## Principles & Rules

- **Minimalism**: Focus on "reclaiming digital space" by removing distractions.
- **Performance**: YouTube is a heavy site; ensure DOM manipulations are efficient.
- **WXT Patterns**: Use WXT's built-in APIs for storage, messaging, and entrypoints.
- **KISS**: Keep logic simple and modular. Avoid over-engineering.
- **Type Safety**: Maintain strict TypeScript types. Use interfaces for configuration objects.

## Where Things Go

Code used by one entrypoint lives in that entrypoint's folder. `utils/` holds what several share, mostly storage items that the popup edits and a content script reads.

- **YouTube hide rule**: one entry in `ELEMENTS` in `utils/youtube.ts`. The stylesheet, popup row and search follow from it. Never rename an `id`: it is the key in the user's stored settings.
- **YouTube behavior**: an entry in `ELEMENTS` for the toggle, a function in `entrypoints/youtube.content/behaviors.ts` (or a file beside it once it keeps state), and a call in `index.ts`. Call it from `maintain` if YouTube can undo it, which runs every second and must stay cheap, or from `onNavigate` if once per page is enough.
- **Site script**: a folder `entrypoints/<site>.content/` with an `index.ts`. WXT picks it up by name.
- **Popup setting**: a storage item in `utils/`, a line in `useSettings` and an entry, both in `entrypoints/popup/entries.ts`. For a screen, the entry names a component from `components/`.

## Common Commands

- `bun run dev`: Start development mode.
- `bun run build`: Create a production build in `.output`. Use this to test.
- `bun run release`: Run all checks, raise the version and replace the extension Thomas uses in Brave (`~/Apps/aqt-aura`). Only run it when he asks for a release.
- `bun run lint`: Run ESLint.
- `bun run format`: Run Prettier.
