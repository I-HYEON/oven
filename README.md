# oven

A focus timer that bakes bread while you stay on the tab.

Pick a bread, press **Bake**, and keep the tab open. Switching away opens the oven door: the heat escapes, and if you stay away too long, the bread collapses. Finished loaves go on your shelf.

## Features

- Four breads as timer presets: cookie (15 min), croissant (25 min), baguette (50 min), campagne (90 min)
- Oven door rules with three strictness levels
- A daily shelf of everything you baked
- Two visual tones: **Line** and **Modern**
- English, Japanese, Korean, and Simplified Chinese
- No account, no server: all data stays in your browser (localStorage), with JSON backup export and import

## Run locally

No build step. Serve the folder with any static server:

```sh
python -m http.server 5173
```

Then open <http://localhost:5173/>. The style lab is at `/lab/`.

## Development

```sh
npm install      # TypeScript, used only for type checking
npm test         # node:test unit tests
npm run typecheck
npm run check    # both
```

Plain HTML, CSS, and ES modules, with procedurally generated SVG art. See `src/` for the structure:

- `src/app/`: state and update rules (`dispatch` is the only way to change state)
- `src/bake/`: bread generator and bake session state machine
- `src/render/`: oven layout and the Line and Modern themes
- `src/ui/`: oven view, panel, sheets
- `src/i18n/`: translations

## Deploy

Any static host works. This repo is published with GitHub Pages from the `main` branch root.

## Install as an app (PWA)

oven can be added to the home screen and opens offline after the first visit (`manifest.webmanifest`, `sw.js`).
The service worker caches the shell and follows imports from `src/main.js`, so new modules need no file list.
Bump `CACHE` in `sw.js` when you want every installed copy to drop its old cache at once.
On localhost the service worker is off so edits show up right away; add `?sw` to the URL to try it.
