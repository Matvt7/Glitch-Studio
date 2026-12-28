# Contributing to Glitch Studio

Contributions are welcome: new effects, bug fixes, documentation and small interface improvements. Glitch Studio is released under the [MIT License](LICENSE); by contributing you agree that your work is published under the same license.

## Before you start

Requirements: Node.js 18 or newer.

```bash
npm ci
npm run dev       # http://localhost:3000
npm run build     # type-check, then production build
```

There is no automated test suite. A change is ready when `npm run build` passes and you have tried it in the browser.

## How an effect works

Effects are plain CPU functions that run in the Web Worker `src/engine/pipeline.worker.ts`. Each effect reads an RGBA source buffer and writes an RGBA destination buffer of the same size:

```ts
type EffectFn = (
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  w: number,
  h: number,
  p: Params,
  ctx: { rand: () => number; seed: number },
) => void;
```

The full rule list is in [`src/engine/effects/_contract.md`](src/engine/effects/_contract.md). The important points:

- `src` is read-only. Write every pixel of `dst` (4 bytes per pixel, RGBA) before you return.
- Use only `ctx.rand()` for randomness. Never use `Math.random()`, dates or global mutable state. The same `ctx.seed` must give the same output.
- Read parameters with `num(p, key)`, `bool(p, key)` and `str(p, key)`. The keys, ranges and defaults live in `src/engine/registry.ts`.
- Keep alpha unless the effect is meant to add pixels. Every channel stays in 0..255; use `clamp255`.
- If the effect has an amount or mix parameter, blend between the source and the effect:
  `out = src + (effect - src) * amount`.
- Defaults must show a clear effect. Maximum values must stay aggressive without crashing or flattening the image to one color.
- No DOM, no canvas, no React. Import only from `../pixels` and `../types`. Do not add npm packages.
- Speed matters. Precompute tables, palettes and row offsets outside the pixel loop. Do not allocate arrays per pixel. Handle widths and heights of 1 or 2 safely.

Helpers available in `src/engine/pixels.ts`: `clamp`, `clamp255`, `lerp`, `smoothstep`, `luma`, `hash2`, `mulberry32`, `valueNoise2`, `fbm2`, `sampleBilinear`, `hexToRgb`, `rgbToHex`, `rgbToHsv`, `hsvToRgb`, `makePalette`, `buildPaletteLut`, `paletteAt`, `mixPixel`, `num`, `bool`, `str`.

## Add an effect, step by step

### 1. Write the effect function

Open the file for its category in `src/engine/effects/` and add an entry to the exported map:

| File | Exported map | Typical content |
| --- | --- | --- |
| `color.ts` | `colorEffects` | Tone, hues, palettes, duotone |
| `rgb.ts` | `rgbEffects` | Channel splits, block offsets, channel swaps |
| `distortA.ts` | `distortAEffects` | Waves, stretch, tears, mirror, blur |
| `distortB.ts` | `distortBEffects` | Blocks, pixelate, swirl, ripple, displacement |
| `corrupt.ts` | `corruptEffects` | Pixel sort, datamosh, noise, compression |
| `texture.ts` | `textureEffects` | Scanlines, CRT, grain, halftone, xerox |
| `ink.ts` | `inkEffects` | Ink and paper, ink burst, ink drips |
| `extra.ts` | `extraEffects` | Extra glitch effects |
| `extreme.ts` | `extremeEffects` | Extreme glitch, dither, false color, system text |

The map key must match the `id` you use in the registry. If you create a new file, export its map and merge it into `effectFns` in `src/engine/effects/index.ts`:

```ts
import { myEffects } from './myFile';

export const effectFns: Record<string, EffectFn> = {
  // ...existing maps
  ...myEffects,
};
```

Example: a split-tone effect added to `colorEffects` in `src/engine/effects/color.ts`:

```ts
splitTone(src, dst, w, h, p) {
  const amount = clamp(num(p, 'amount', 0.5), 0, 1);
  const hue = num(p, 'hue', 200);
  const tint = hsvToRgb(hue, 0.75, 1);
  const n = w * h * 4;
  for (let o = 0; o < n; o += 4) {
    const l = luma(src[o], src[o + 1], src[o + 2]) / 255;
    const k = amount * l;
    dst[o] = clamp255(src[o] + (tint[0] - src[o]) * k);
    dst[o + 1] = clamp255(src[o + 1] + (tint[1] - src[o + 1]) * k);
    dst[o + 2] = clamp255(src[o + 2] + (tint[2] - src[o + 2]) * k);
    dst[o + 3] = src[o + 3];
  }
}
```

Make sure the helpers you use are imported at the top of the file.

### 2. Register the effect and its parameters

In `src/engine/registry.ts`, add an entry to `EFFECT_DEFS`. Use the helpers `R` (range), `T` (toggle), `S` (select) and `C` (color):

```ts
{
  id: 'splitTone',
  name: 'Split Tone',
  category: 'COLOR',
  hint: 'Tints bright pixels toward one hue.',
  weight: 1,
  params: [
    R('amount', 'Amount', 0, 1, 0.01, 0.5),
    R('hue', 'Hue', 0, 360, 1, 200, 'full'),
  ],
},
```

- `category` is one of `RGB`, `CORRUPT`, `DISTORT`, `COLOR`, `TEXTURE`. It sets the group in the Effects panel and the category filter.
- `name` and `hint` are shown in the interface. Write them in English and keep the hint to one short sentence.
- `weight` controls how often the randomizer picks the effect (default `1`).
- Each parameter key must match the key passed to `num`, `bool` or `str` in the effect function.
- The `rand` argument of `R` is optional: `'bias'` (default, mostly low and mid values), `'low'` (mostly low), `'int'` (integer-like spread) or `'full'` (whole range).

If you introduce parameter names that are not in `PARAM_HELP`, add a short plain-language explanation in `src/components/ParamControl.tsx`. Shared names such as `amount`, `mix` or `hue` are already covered.

### 3. Optional: protect the randomizer from bad extremes

If the effect flattens the image at extreme values, add a guard range for it in `SAFE_RANGES` in `src/engine/randomizer.ts`, keyed by effect `id` and parameter key:

```ts
splitTone: { hue: [0, 360] },
```

### 4. Optional: add a preset

Presets live in `src/engine/presets.ts`. A preset is a list of layers built from registered effect ids and parameter values:

```ts
{
  id: 'my-preset',
  name: 'My Preset',
  family: 'color',
  layers: [layer('Base', [fx('splitTone', { amount: 0.7, hue: 190 })])],
},
```

`family` is one of `corrupt`, `ink`, `screen`, `print`, `color`, `melt` or `cut`. Only use effect ids and parameter values that exist in the registry.

## Test your effect

### Automated smoke test

Write a throwaway script outside the repository (for example `/tmp/test-effects.ts`). It imports every effect and registry entry, runs each effect at default and maximum values on a small buffer, and checks that nothing throws, that `src` is unchanged and that the output stays valid:

```ts
import { effectFns } from '/absolute/path/to/glitch-studio/src/engine/effects/index';
import { EFFECT_DEFS, defaultParams } from '/absolute/path/to/glitch-studio/src/engine/registry';
import { mulberry32 } from '/absolute/path/to/glitch-studio/src/engine/pixels';
import type { Params } from '/absolute/path/to/glitch-studio/src/engine/types';

function maxParams(def: (typeof EFFECT_DEFS)[number]): Params {
  const p = defaultParams(def);
  for (const pd of def.params) {
    if (pd.type === 'range') p[pd.key] = pd.max;
    else if (pd.type === 'toggle') p[pd.key] = true;
    else if (pd.type === 'select') p[pd.key] = pd.options[pd.options.length - 1];
  }
  return p;
}

for (const [w, h] of [[96, 64], [2, 2]]) {
  const src = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < src.length; i += 4) {
    const x = (i / 4) % w;
    const y = Math.floor(i / 4 / w);
    src[i] = Math.round((x * 255) / Math.max(1, w - 1));
    src[i + 1] = Math.round((y * 255) / Math.max(1, h - 1));
    src[i + 2] = 128;
    src[i + 3] = 255;
  }

  for (const def of EFFECT_DEFS) {
    const fn = effectFns[def.id];
    if (!fn) throw new Error(`No effect function for "${def.id}"`);
    for (const p of [defaultParams(def), maxParams(def)]) {
      const before = src.slice();
      const dst = new Uint8ClampedArray(src.length);
      fn(src, dst, w, h, p, { rand: mulberry32(7), seed: 7 });
      if (!src.every((v, i) => v === before[i])) throw new Error(`${def.id} changed src`);
      if (!dst.some((v) => v !== 0)) throw new Error(`${def.id} wrote nothing`);
    }
  }
}

console.log('All effects passed at', 'default and max values');
```

Run it from the project root with the local esbuild (installed with Vite):

```bash
npx esbuild /tmp/test-effects.ts --bundle --format=cjs --platform=node --outfile=/tmp/test-effects.cjs && node /tmp/test-effects.cjs
```

A strong new effect should change the image at default values. Compare a few outputs visually if the effect is subtle.

### Check in the app

1. Run `npm run dev` and open <http://localhost:3000>.
2. Find your effect in the Effects tab, add it, and move every slider to both ends.
3. Press **Randomize** several times, then undo. Your effect should appear in some stacks and never freeze the preview.
4. Try a PNG and a JPEG export.
5. Run `npm run build` and make sure it passes.

## Pull requests

- Keep one pull request focused on one topic.
- Describe what you changed and how you tested it.
- Do not commit `node_modules/`, `dist/`, screenshots not used by the docs, or editor files.
- Match the existing code style: TypeScript strict mode, no new dependencies, comments only where the algorithm or a pitfall needs them.
- Interface text is in English.
