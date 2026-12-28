# Effect implementation contract

Each category file exports a map of effect id -> effect function, for example:

```ts
import { num, str, luma } from '../pixels';
import type { EffectFn } from '../types';

export const corruptEffects: Record<string, EffectFn> = {
  noise(src, dst, w, h, p, ctx) {
    const amount = num(p, 'amount', 0.3);
    // ...write every pixel of dst before returning
  },
};
```

## Rules

1. Signature: `(src: Uint8ClampedArray, dst: Uint8ClampedArray, w, h, p, ctx) => void`.
2. `src` is read-only. `dst` must be written for EVERY pixel (RGBA, 4 bytes each).
3. Use only `ctx.rand()` for randomness. Never `Math.random`, `Date`, or global state.
   `ctx.seed` is a stable number for this effect + document seed.
4. Read params with `num(p, key)`, `bool(p, key)`, `str(p, key)`. Param keys, ranges and
   defaults are defined in `src/engine/registry.ts`. Do not invent new keys.
5. Keep alpha (`src[o+3]`) unless the effect intentionally adds pixels; do not make the
   whole image transparent.
6. Every pixel value must stay finite and in 0..255. Use clamping helpers.
7. Amount / mix params must actually blend between the source and the effect:
   `out = src + (effect - src) * amount`.
8. Default params must already produce a clearly visible effect. Max params must be
   aggressive but must not crash or produce a single flat color everywhere.
9. Performance matters. Precompute LUTs / palettes / rows outside the pixel loop.
   Do not allocate arrays per pixel. Avoid sorting huge arrays; sort short runs only.
10. Handle `w` or `h` of 1..2 safely (loop bounds, divisions).
11. No imports from React or other effect files. Imports from `../pixels` and
    `../types` only. No new npm packages.
12. Effects run in a Web Worker. No DOM access, no canvas.

## Useful helpers in `src/engine/pixels.ts`

`clamp`, `clamp255`, `lerp`, `smoothstep`, `luma`, `hash2`, `mulberry32`, `valueNoise2`,
`fbm2`, `sampleBilinear(src, w, h, x, y, out, offset, transparentOutside?)`,
`hexToRgb`, `rgbToHsv`, `hsvToRgb`, `makePalette(seed, style, count)`,
`buildPaletteLut(palette)`, `paletteAt`, `mixPixel`, `num`, `bool`, `str`.

## Test before reporting

To check a new effect, write a throwaway script outside the repository that imports
your file, creates a 96x64 RGBA test buffer with a gradient + shapes, runs every effect
at default and maximum params, and asserts the output length and that no exceptions
happen. Bundle it with Vite's esbuild, for example:

```
npx esbuild /tmp/test-color.ts --bundle --format=cjs --platform=node --outfile=/tmp/test-color.cjs && node /tmp/test-color.cjs
```
