# Glitch Studio

**Experimental image corruption in your browser.** No upload, no account, no server.

Glitch Studio is a local-first glitch editor. It pushes images toward harsh digital damage: pixel sorting, datamosh, broken channels, torn rows, ink bursts, halftones and more. Effects are stacked on layers, combined by seed, and rendered on export at full resolution.

**Live demo:** <https://glitch-studio-snmf2o.freebuff.site>

![Glitch Studio editor with the Apollo 11 demo image](docs/screenshots/editor.png)

## What it does

- **82 effects in 5 families:** RGB distortion, digital corruption, geometric distortion, color and texture. Every effect has exposed, editable parameters.
- **Layers:** stack as many layers as you need. Each layer has its own effect stack, opacity, blend mode (normal, multiply, screen, add, overlay, difference, exclusion, lighten, darken), offset, scale, rotation and per-channel RGB shift.
- **Presets:** 41 curated looks built from layers, in 7 families (Corrupt, Ink, Screen, Print, Color, Melt, Cut). Apply a preset in *replace* mode or add it on top of the current stack. Save your own presets in the browser.
- **Randomizer:** three modes — *Controlled*, *Chaotic* and *Absolute corruption* — with an intensity slider. Each generated stack gets a seed. Pin effects you want to keep, type a seed back in, and generate the same stack again from the same starting point and settings. Undo restores the previous one.
- **Editing tools:** undo/redo (50 steps), per-effect on/off, pin, duplicate, reorder, reset and single-effect re-roll; effect search; drag and drop import; *Compare* split view; *Hold original*; bypass; zoom, Fit and 1:1; Low / Medium / High preview quality.
- **Export:** PNG or JPEG at 0.5×, 1×, 1.5×, 2× or a custom width, up to 3200 px on the long side. All effects are rendered again from the original source at the chosen size.
- **Runs locally:** the image is decoded and processed inside the browser with a Web Worker and Canvas 2D. The app itself has no backend, no analytics code and no cookies. The only external request is the IBM Plex font files from Google Fonts. Custom presets and generator settings are kept in `localStorage` and never sent anywhere.

## Interface

The app is one screen with four areas:

| Area | Role |
| --- | --- |
| **Top bar** | Import, undo / redo, reset, bypass, Randomize (with generator settings), Export |
| **Left panel** | Three tabs: *Effects* (searchable library), *Presets* (filter by family, save your own), *Layers* (list, visibility, add, duplicate, reorder, blend, opacity, transform) |
| **Stage** | Before/after canvas, preview quality, Compare split, Hold original, zoom, Fit / 1:1 |
| **Inspector** (right) | Effect stack of the active layer and the parameters of the selected effect |

A status bar at the bottom shows effect count, active layer count, the document seed and shortcuts.

![Presets panel](docs/screenshots/presets.png)

On small screens the panels become drawers, opened from a bottom navigation bar (Effects, Presets, Layers, Inspector).

<img src="docs/screenshots/mobile.png" alt="Glitch Studio on a phone screen" width="320">

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `R` | Randomize (new stack) |
| `B` | Bypass all effects |
| `I` | Import an image |
| `E` | Open export |
| `Ctrl+Z` / `Cmd+Z` | Undo |
| `Ctrl+Shift+Z` / `Cmd+Shift+Z` / `Ctrl+Y` | Redo |
| `Esc` | Close pop-ups and panels |

Shortcuts are ignored while you type in an input.

## Use it online

Open the live demo: <https://glitch-studio-snmf2o.freebuff.site>

The demo image (Apollo 11, NASA) loads automatically with the *Cobalt Ruin* preset. Drop your own PNG, JPG or WebP on the stage at any time.

## Run locally

Requirements: **Node.js 18 or newer** (tested with Node 24 and npm 11) and a current desktop or mobile browser.

```bash
npm ci          # or: npm install
npm run dev
```

Open <http://localhost:3000>. `npm run dev` serves on port 3000 on all interfaces (`--host 0.0.0.0`). Stop the server with `Ctrl+C`.

The app does not work from a `file://` URL. It needs a local HTTP server, as above.

## Build

```bash
npm run build     # type-check (tsc --noEmit) then build with Vite into dist/
npm run preview   # serve the production build on http://localhost:3000
npm run typecheck # type-check only
```

The Vite config uses a relative base (`base: './'`), and `demo.jpg` is loaded from `import.meta.env.BASE_URL`. The built `dist/` folder therefore works from any sub-path, such as `https://<user>.github.io/<repo>/`, without extra configuration.

There is no automated test suite. The automated check is `npm run build`; behavior is verified manually in the browser.

## Put it on GitHub Pages

The repository includes a workflow, `.github/workflows/deploy.yml`, that builds the app and publishes `dist/` to GitHub Pages on every push to `main`.

1. Create an empty public repository on GitHub (for example `glitch-studio`). Do not add a README, license or `.gitignore` from the GitHub template.
2. From the project folder, commit the source and push it:

   ```bash
   git add .
   git commit -m "Initial public release"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<repo>.git
   git push -u origin main
   ```

3. In the repository on GitHub, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.
4. Open the **Actions** tab. The *Deploy to GitHub Pages* workflow starts on the push. If it does not, open it and click **Run workflow**.
5. When both jobs (build and deploy) are green, the site is at `https://<your-username>.github.io/<repo>/`. The address also appears in the workflow output and under **Settings → Pages**.

Notes:

- The workflow uses Node 20 and `npm ci` (it needs `package-lock.json`, which is in the repository).
- To update the site, push to `main`; the workflow rebuilds and republishes.
- Without GitHub Actions, `npm run build` produces a self-contained `dist/` folder that you can upload to any static host, root or sub-folder.

## Supported browsers

Use a recent version of Chrome, Edge, Firefox or Safari, on desktop or mobile. The app needs ES modules, module Web Workers, `createImageBitmap`, Canvas 2D, `ImageData`, `ResizeObserver` and the `100dvh` CSS unit. In practice that means roughly:

- Chrome / Edge 108 or newer
- Firefox 114 or newer
- Safari 15.4 or newer (macOS and iOS)

The layout is responsive and has touch-friendly panels. Development and browser checks were done in Chromium (Chrome). Firefox and Safari were not tested; report a bug if something breaks there. An old browser shows an empty page or an error in the console instead of a graceful fallback.

## Project status and known limitations

Glitch Studio is a finished, usable 1.0 hobby project, not a maintained product. It is published as-is under the MIT license. Honest limits:

- **No automated tests.** Only the TypeScript check and the production build run in CI.
- **No project save or share.** Closing or reloading the tab loses the current stack and the imported image. Only custom presets and generator settings are saved in `localStorage`; there is no project file, no undo history across reloads, no share link.
- **Whole-image effects only.** No masks, brushes, cropping or local zones: an effect always applies to the full layer.
- **Fixed size caps.** Imported images are scaled down once to at most 3000 px on their longest side. Export is capped at 3200 px per side (width × height after scaling).
- **Static output only.** No animation, video export, batch processing or multi-variation contact sheet.
- **Input formats.** PNG, JPG and WebP are the supported inputs. The loader also accepts GIF, AVIF and BMP if the browser can decode them; animated files use their first frame.
- **JPEG export flattens transparency** onto a fixed dark background (`#050409`). PNG export keeps transparency. JPEG quality is adjustable from 0.35 to 1.
- **Seed scope.** A seed is repeatable for the same starting stack, generator mode and intensity. Pinned effects stay when you randomize. Randomize is not a global lookup: the result also depends on the current document and pins.
- **CPU rendering.** Everything runs on the CPU in a Web Worker. Heavy stacks can take a moment in preview, and several seconds for a large export. Preview quality sets the preview long side to 480, 780 or 1200 px.
- **One external request at runtime.** IBM Plex Sans and IBM Plex Mono come from Google Fonts. Without a network connection the interface falls back to system fonts; image editing still works.
- **No offline install.** It is a normal web page, not a PWA. Nothing is cached for offline use beyond the browser's normal cache.
- **English only.** The interface and messages are in English.
- **Mobile zoom** uses the on-screen buttons only; pinch-to-zoom and pan are not implemented.
- **Hosting logs.** The live demo above is served by a third-party static host. Like any web server, that host can keep standard access logs. The app code in this repository does not send usage data.

## Repository layout

```
index.html                     page shell, fonts, meta
vite.config.ts                 Vite config (relative base, React plugin, worker as ES module)
src/
  App.tsx                      app state, actions, shortcuts
  components/                  TopBar, Stage, LeftPanel, RightPanel, ExportDialog, controls, icons
  hooks/useHistory.ts          undo / redo stack
  engine/
    types.ts                   layer, document, effect and worker types
    registry.ts                effect definitions and parameters
    presets.ts                 41 curated presets
    randomizer.ts              generator modes, seeding and pin rules
    pipeline.worker.ts         Web Worker: resize, effects, blending
    effects/                   effect implementations (see _contract.md)
    image.ts                   image decoding and input limits
    useGlitchEngine.ts         worker bridge for preview and export
  styles.css                   full UI stylesheet
public/demo.jpg                default demo image (NASA, public domain)
public/logo.svg                Glitch Studio logo mark (top bar)
public/favicon.svg             browser tab icon
docs/screenshots/              README screenshots
CONTRIBUTING.md                how to add an effect
.github/workflows/deploy.yml   GitHub Pages deployment
```

To add an effect, follow [CONTRIBUTING.md](CONTRIBUTING.md). The short version: write the pixel function in `src/engine/effects/` following [`_contract.md`](src/engine/effects/_contract.md), export it from the file's effect map, and add its definition and parameters in `src/engine/registry.ts`.

## Credits and licenses

Glitch Studio is released under the [MIT License](LICENSE). Copyright (c) 2026 Mat.

| Item | Author / source | License | Notes |
| --- | --- | --- | --- |
| Application code | Mat | MIT | See `LICENSE`. |
| `public/demo.jpg` | NASA, Apollo 11, photo AS11-40-5903 (*Buzz Aldrin on the Moon*) | Public domain (U.S. government work) | Shipped with the app as the default demo image. |
| IBM Plex Sans, IBM Plex Mono | IBM Corp., via Google Fonts | SIL Open Font License 1.1 | Loaded at runtime from Google Fonts; font files are not in this repository. |
| Interface icons | Hand-drawn SVG paths in `src/components/Icons.tsx` | Same as the project (MIT) | No icon pack or stock asset is used. |
| Logo and favicon | Mat (`public/logo.svg`, `public/favicon.svg`) | Same as the project (MIT) | Shown in the top bar and the browser tab. |
| React, React DOM | Meta Platforms, Inc. and contributors | MIT | Runtime dependencies, bundled into `dist/`. |
| Vite, @vitejs/plugin-react, esbuild, Rollup | Their respective contributors | MIT | Build-time dependencies. |
| TypeScript | Microsoft Corporation | Apache-2.0 | Build-time dependency. |
| `@types/react`, `@types/react-dom` | DefinitelyTyped contributors | MIT | Build-time dependencies. |

Transitive dependencies in `package-lock.json` use only permissive licenses: MIT, ISC, BSD-3-Clause, Apache-2.0, and CC-BY-4.0 for the `caniuse-lite` browser data (build-time only, not bundled). No GPL, LGPL or AGPL dependency is present, so there is no license conflict with MIT distribution.

If you replace the demo image or add assets, check their license before publishing.
