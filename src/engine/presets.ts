import type { Params, PresetDef, PresetFamily, PresetLayer } from './types';

const fx = (type: string, params: Params = {}) => ({ type, params });

export const PRESET_FAMILIES: { id: PresetFamily; label: string }[] = [
  { id: 'corrupt', label: 'Corrupt' },
  { id: 'ink', label: 'Ink' },
  { id: 'screen', label: 'Screen' },
  { id: 'print', label: 'Print' },
  { id: 'color', label: 'Color' },
  { id: 'melt', label: 'Melt' },
  { id: 'cut', label: 'Cut' },
];

export function presetFamilyLabel(family?: PresetFamily): string {
  return PRESET_FAMILIES.find((f) => f.id === family)?.label ?? 'Custom';
}

type LayerExtra = Omit<PresetLayer, 'effects' | 'name'>;

const layer = (name: string, effects: PresetLayer['effects'], extra: LayerExtra = {}): PresetLayer => ({
  name,
  ...extra,
  effects,
});

export const PRESETS: PresetDef[] = [
  {
    id: 'cobalt-ruin',
    name: 'Cobalt Ruin',
    family: 'corrupt',
    layers: [
      layer('Cobalt', [
        fx('duotone', { a: '#050b2e', b: '#ffd6f2', amount: 0.9, mode: 'luma' }),
        fx('contrast', { amount: 2.2, pivot: 0.46 }),
        fx('posterize', { levels: 5, dither: 0.3, mix: 1 }),
        fx('palette', { count: 4, style: 'ice', amount: 0.3, variation: 20 }),
        fx('selective', { hue: 300, range: 0.6, shift: 0, sat: 2, amount: 0.8 }),
        fx('neonBleed', { threshold: 0.55, radius: 24, amount: 0.6, hue: 320, spread: 0.7 }),
        fx('inkBurst', { count: 100, length: 140, spread: 50, angle: 45, thickness: 12, chaos: 0.5, centerX: 0.5, centerY: 0.5, palette: 'ice', opacity: 1 }),
        fx('fragments', { count: 12, dispersion: 35, chunk: 10, axis: 'both' }),
        fx('blockShift', { size: 32, amount: 22, density: 0.35, mode: 'shift', mix: 0.8 }),
        fx('pixelSort', { threshold: 0.5, mode: 'bright', length: 100, order: 'desc', axis: 'h', amount: 0.4 }),
        fx('chromatic', { amount: 10, centerX: 0.5, centerY: 0.45, falloff: 1.2, mix: 0.7 }),
        fx('scanlines', { spacing: 3, thickness: 1, opacity: 0.25, slant: 0.2 }),
        fx('noise', { amount: 0.18, size: 2, mono: true, mix: 1 }),
        fx('vignette', { amount: 0.35, radius: 0.75 }),
      ]),
      layer(
        'Blue wash',
        [
          fx('duotone', { a: '#000000', b: '#0a1a8a', amount: 0.9, mode: 'luma' }),
          fx('posterize', { levels: 4, dither: 0.3, mix: 1 }),
          fx('pixelate', { size: 4, mix: 0.3 }),
        ],
        { blend: 'multiply', opacity: 1 },
      ),
      layer(
        'Pink light',
        [
          fx('duotone', { a: '#000000', b: '#ff5ad9', amount: 0.9, mode: 'luma' }),
          fx('chromatic', { amount: 12, centerX: 0.5, centerY: 0.45, falloff: 1.2, mix: 1 }),
          fx('pixelate', { size: 5, mix: 0.3 }),
        ],
        { blend: 'screen', opacity: 0.3, rotation: 2, scale: 1.02 },
      ),
      layer(
        'White shards',
        [
          fx('inkBurst', { count: 60, length: 140, spread: 50, angle: 45, thickness: 12, chaos: 0.4, centerX: 0.5, centerY: 0.5, palette: 'mono', opacity: 1 }),
        ],
        { blend: 'screen', opacity: 0.15 },
      ),
    ],
  },
  {
    id: 'ripple-static',
    name: 'Ripple Static',
    family: 'corrupt',
    layers: [
      layer('Figure', [
        fx('saturation', { amount: 2.6 }),
        fx('contrast', { amount: 1.6, pivot: 0.5 }),
        fx('chromatic', { amount: 28, centerX: 0.5, centerY: 0.5, falloff: 1.4, mix: 1 }),
        fx('rgbSplit', { distance: 10, angle: 45, red: 1.2, green: 1, blue: 1.2, mix: 0.8 }),
        fx('pixelate', { size: 4, mix: 0.5 }),
        fx('blockShift', { size: 18, amount: 20, density: 0.35, mode: 'double', mix: 0.8 }),
        fx('colorBlocks', { count: 36, size: 8, palette: 'neon', alpha: 0.6, mode: 'add' }),
        fx('noise', { amount: 0.1, size: 2, mono: false, mix: 1 }),
        fx('scanlines', { spacing: 4, thickness: 1, opacity: 0.12, slant: 0.1 }),
      ]),
      layer(
        'Ripple',
        [
          fx('halftone', { size: 4, angle: 0, mode: 'line', mix: 0.6, boost: 1.1 }),
          fx('swirl', { amount: 2.2, radius: 1.2, centerX: 0.5, centerY: 0.5, mix: 1 }),
          fx('ripple', { amount: 14, frequency: 26, centerX: 0.5, centerY: 0.5, mix: 1 }),
          fx('chromatic', { amount: 20, centerX: 0.5, centerY: 0.5, falloff: 1.4, mix: 1 }),
          fx('rgbSplit', { distance: 12, angle: 0, red: 1.2, green: 1, blue: 1.2, mix: 1 }),
        ],
        { blend: 'overlay', opacity: 0.35 },
      ),
      layer(
        'Chroma ghost',
        [
          fx('swirl', { amount: -1.5, radius: 1.1, centerX: 0.5, centerY: 0.5, mix: 1 }),
          fx('chromatic', { amount: 20, centerX: 0.5, centerY: 0.5, falloff: 1.4, mix: 1 }),
          fx('rgbSplit', { distance: 16, angle: 0, red: 1.2, green: 1, blue: 1.2, mix: 1 }),
          fx('posterize', { levels: 6, dither: 0.3, mix: 0.6 }),
        ],
        { blend: 'difference', opacity: 0.18, rotation: 6, scale: 1.04 },
      ),
    ],
  },
  {
    id: 'night-signal',
    name: 'Night Signal',
    family: 'corrupt',
    layers: [
      layer('Night', [
        fx('saturation', { amount: 0.2 }),
        fx('contrast', { amount: 4.2, pivot: 0.25 }),
        fx('duotone', { a: '#000000', b: '#4da6ff', amount: 0.9, mode: 'luma' }),
        fx('posterize', { levels: 2, dither: 0.3, mix: 1 }),
        fx('threshold', { level: 0.55, softness: 0.08, dark: '#000000', light: '#7fd4ff', mix: 0.8 }),
        fx('pixelSort', { threshold: 0.45, mode: 'bright', length: 100, order: 'desc', axis: 'v', amount: 0.7 }),
        fx('blockShift', { size: 30, amount: 24, density: 0.5, mode: 'double', mix: 0.8 }),
        fx('rgbNoise', { size: 26, amount: 22, density: 0.4, mix: 0.8 }),
        fx('inkBurst', { count: 70, length: 80, spread: 360, thickness: 4, chaos: 0.9, centerX: 0.5, centerY: 0.45, palette: 'ice', opacity: 0.9 }),
        fx('colorBlocks', { count: 20, size: 8, palette: 'ice', alpha: 0.5, mode: 'add' }),
        fx('scanlines', { spacing: 3, thickness: 1, opacity: 0.5, slant: 0 }),
        fx('noise', { amount: 0.22, size: 2, mono: true, mix: 1 }),
        fx('vignette', { amount: 1, radius: 0.55 }),
      ]),
      layer(
        'Cyan ghost',
        [
          fx('duotone', { a: '#000000', b: '#00e5ff', amount: 0.9, mode: 'luma' }),
          fx('chromatic', { amount: 10, centerX: 0.5, centerY: 0.45, falloff: 1.2, mix: 1 }),
          fx('pixelate', { size: 4, mix: 0.4 }),
        ],
        { blend: 'screen', opacity: 0.2, rotation: -2, scale: 1.03 },
      ),
    ],
  },
  {
    id: 'red-xerox',
    name: 'Red Xerox',
    family: 'corrupt',
    layers: [
      layer('Red Xerox', [
        fx('saturation', { amount: 0.2 }),
        fx('contrast', { amount: 3.4, pivot: 0.45 }),
        fx('threshold', { level: 0.55, softness: 0.05, dark: '#080204', light: '#f6f1e8', mix: 1 }),
        fx('photocopy', { contrast: 2.8, speckle: 0.7, smear: 0.8, amount: 1 }),
        fx('xerox', { level: 0.5, grain: 1, misregister: 16, amount: 1 }),
        fx('crosshatch', { spacing: 2, angle: 40, opacity: 0.8, tone: 'dark' }),
        fx('scratches', { count: 80, length: 0.7, opacity: 0.8, angle: 90, tone: 'dark' }),
        fx('halftone', { size: 4, angle: 45, mode: 'dot', mix: 0.4, boost: 1.2 }),
        fx('selective', { hue: 0, range: 0.5, shift: 0, sat: 2, amount: 0.8 }),
        fx('neonBleed', { threshold: 0.5, radius: 20, amount: 0.4, hue: 0, spread: 0.6 }),
        fx('randomBlocks', { count: 12, size: 8, mode: 'color', hue: 330, mix: 0.6 }),
        fx('inkBurst', { count: 40, length: 60, spread: 360, thickness: 4, chaos: 0.9, centerX: 0.5, centerY: 0.5, palette: 'mono', opacity: 0.5 }),
        fx('scanlines', { spacing: 3, thickness: 1, opacity: 0.35, slant: 0 }),
        fx('noise', { amount: 0.1, size: 2, mono: true, mix: 1 }),
        fx('grain', { amount: 0.1, size: 2, mono: true, mix: 1 }),
      ]),
      layer(
        'Red plate',
        [
          fx('duotone', { a: '#120004', b: '#ff3b3b', amount: 0.8, mode: 'luma' }),
          fx('colorBlocks', { count: 10, size: 8, palette: 'acid', alpha: 0.5, mode: 'replace' }),
          fx('scanlines', { spacing: 4, thickness: 1, opacity: 0.2, slant: 0 }),
        ],
        { blend: 'multiply', opacity: 0.05, offsetX: 0.01, rotation: 1.5 },
      ),
    ],
  },
  {
    id: 'ink-burst',
    name: 'Ink Burst',
    family: 'ink',
    layers: [
      layer('Paper', [
        fx('inkPaper', { paper: 0.6, ink: 0.29, color: 0.9, dither: 0.3 }),
        fx('inkBurst', { count: 120, length: 72, spread: 300, angle: 170, thickness: 6, chaos: 0.85, centerX: 0.32, centerY: 0.46, palette: 'neon', opacity: 0.94 }),
        fx('inkBurst', { count: 70, length: 48, spread: 360, thickness: 4.5, chaos: 0.9, centerX: 0.62, centerY: 0.4, palette: 'mono', opacity: 0.75 }),
        fx('inkDrips', { count: 44, length: 50, width: 4.5, opacity: 0.8, direction: 'both' }),
        fx('scratches', { count: 36, length: 0.8, opacity: 0.4, angle: 90, tone: 'dark' }),
        fx('crosshatch', { spacing: 4, angle: 38, opacity: 0.2, tone: 'dark' }),
        fx('tear', { count: 6, thickness: 3, offset: 10, chaos: 0.7, axis: 'h', mix: 0.45 }),
        fx('grain', { amount: 0.12, size: 1, mono: true, mix: 1 }),
      ]),
      layer(
        'Color shards',
        [
          fx('inkPaper', { paper: 0.6, ink: 0.29, color: 1, dither: 0.3 }),
          fx('inkBurst', { count: 70, length: 70, spread: 360, thickness: 3.2, chaos: 0.9, centerX: 0.38, centerY: 0.44, palette: 'neon', opacity: 0.9 }),
        ],
        { blend: 'multiply', opacity: 0.35, rotation: 1.5, offsetX: -0.01, scale: 1.02 },
      ),
      layer(
        'Fringe',
        [
          fx('inkPaper', { paper: 0.6, ink: 0.29, color: 0.9, dither: 0.3 }),
          fx('rgbSplit', { distance: 8, angle: 20, red: 1.2, green: 0.9, blue: 1.2, mix: 0.8 }),
        ],
        { blend: 'multiply', opacity: 0.18, offsetX: 0.008, rotation: 0.5 },
      ),
    ],
  },
  {
    id: 'signal-veil',
    name: 'Signal Veil',
    family: 'ink',
    layers: [
      layer('Veil', [
        fx('inkPaper', { paper: 0.6, ink: 0.29, color: 0.88, dither: 0.3 }),
        fx('fragments', { count: 8, dispersion: 18, chunk: 4, axis: 'v' }),
        fx('tear', { count: 6, thickness: 3, offset: 12, chaos: 0.6, axis: 'v', mix: 0.6 }),
        fx('pixelSort', { threshold: 0.55, mode: 'bright', length: 100, order: 'desc', axis: 'v', amount: 0.25 }),
        fx('tear', { count: 6, thickness: 4, offset: 10, chaos: 0.6, axis: 'h', mix: 0.5 }),
        fx('inkPaper', { paper: 0.64, ink: 0.26, color: 0.9, dither: 0.28 }),
        fx('inkDrips', { count: 22, length: 50, width: 3.5, opacity: 0.75, direction: 'both' }),
        fx('grain', { amount: 0.12, size: 1, mono: true, mix: 1 }),
      ]),
      layer(
        'Second pass',
        [
          fx('inkPaper', { paper: 0.62, ink: 0.28, color: 0.9, dither: 0.3 }),
          fx('vStretch', { amount: 14, bands: 40, jitter: 0.95, mix: 0.7 }),
        ],
        { blend: 'multiply', opacity: 0.15, offsetX: 0.02, rotation: -1.5, scale: 0.98 },
      ),
      layer(
        'Fringe',
        [
          fx('inkPaper', { paper: 0.6, ink: 0.29, color: 0.9, dither: 0.3 }),
          fx('rgbSplit', { distance: 8, angle: 24, red: 1.2, green: 0.9, blue: 1.2, mix: 0.8 }),
        ],
        { blend: 'multiply', opacity: 0.16, offsetX: 0.008, rotation: 0.5 },
      ),
    ],
  },
  {
    id: 'red-thaw',
    name: 'Red Thaw',
    family: 'ink',
    layers: [
      layer('Drip sheet', [
        fx('inkPaper', { paper: 0.6, ink: 0.29, color: 0.95, dither: 0.3 }),
        fx('inkDrips', { count: 70, length: 80, width: 7, opacity: 0.85, direction: 'both' }),
        fx('inkBurst', { count: 70, length: 50, spread: 360, thickness: 1.6, chaos: 0.85, centerX: 0.5, centerY: 0.56, palette: 'acid', opacity: 0.8 }),
        fx('rectDisplace', { count: 12, size: 12, offset: 10, mix: 0.55 }),
        fx('tear', { count: 4, thickness: 3, offset: 8, chaos: 0.5, axis: 'v', mix: 0.45 }),
        fx('inkPaper', { paper: 0.62, ink: 0.27, color: 0.95, dither: 0.28 }),
        fx('scratches', { count: 30, length: 0.8, opacity: 0.35, angle: 90, tone: 'dark' }),
        fx('grain', { amount: 0.12, size: 1, mono: true, mix: 1 }),
      ]),
      layer(
        'Red plate',
        [
          fx('inkPaper', { paper: 0.6, ink: 0.29, color: 1, dither: 0.3 }),
          fx('inkDrips', { count: 30, length: 90, width: 8, opacity: 0.85, direction: 'both' }),
          fx('selective', { hue: 270, range: 0.5, shift: 95, sat: 1.4, amount: 0.5 }),
        ],
        { blend: 'multiply', opacity: 0.2, offsetX: 0.015, rotation: 1.5, scale: 0.99 },
      ),
    ],
  },
  {
    id: 'webcore',
    name: 'Broken Page',
    family: 'screen',
    layers: [
      layer('Web 1.0', [
        fx('contrast', { amount: 2.1, pivot: 0.52 }),
        fx('posterize', { levels: 4, dither: 0.65, mix: 1 }),
        fx('palette', { count: 3, style: 'ice', amount: 0.9, variation: 12 }),
        fx('pixelate', { size: 3, mix: 0.8 }),
        fx('rgbSplit', { distance: 3, angle: 90, red: 1, green: 1, blue: 1, mix: 0.8 }),
        fx('scanlines', { spacing: 3, thickness: 1, opacity: 0.22, slant: 0 }),
        fx('tear', { count: 8, thickness: 2, offset: 5, chaos: 0.35, axis: 'h', mix: 0.7 }),
      ]),
      layer(
        'Web 2.0',
        [
          fx('invert', { amount: 0.35, threshold: 0.62 }),
          fx('channelSwap', { perm: 'rbg', amount: 0.5 }),
        ],
        {
          blend: 'difference',
          opacity: 0.35,
          offsetX: 0.012,
          offsetY: -0.008,
          rgbShift: { r: 1, g: -1, b: 2 },
        },
      ),
    ],
  },
  {
    id: 'digital-decay',
    name: 'Data Rot',
    family: 'melt',
    layers: [
      layer('Decay', [
        fx('pixelSort', { threshold: 0.58, mode: 'bright', length: 92, order: 'desc', axis: 'h', amount: 1 }),
        fx('compression', { quality: 4, blockSize: '8', chroma: 0.8, amount: 0.9 }),
        fx('datamosh', { amount: 18, blockSize: 30, iterations: 3, smear: 0.7, axis: 'h' }),
        fx('colorBlocks', { count: 12, size: 6, palette: 'ice', alpha: 0.4, mode: 'add' }),
        fx('chromatic', { amount: 14, centerX: 0.45, centerY: 0.5, falloff: 1.3, mix: 1 }),
        fx('contrast', { amount: 1.45, pivot: 0.48 }),
        fx('grain', { amount: 0.35, size: 1, mono: true, mix: 1 }),
        fx('scanlines', { spacing: 4, thickness: 1, opacity: 0.3, slant: 0 }),
      ]),
    ],
  },
  {
    id: 'extreme-glitch',
    name: 'Hard Fail',
    family: 'cut',
    layers: [
      layer('Glitch', [
        fx('rgbSplit', { distance: 36, angle: 12, red: 1.15, green: 1, blue: 1.2, mix: 1 }),
        fx('channelRows', { amount: 64, rows: 50, chaos: 0.85, axis: 'h', mix: 1 }),
        fx('tear', { count: 30, thickness: 4, offset: 26, chaos: 0.8, axis: 'h', mix: 1 }),
        fx('blockShift', { size: 56, amount: 34, density: 0.45, mode: 'shift', mix: 1 }),
        fx('pixelSort', { threshold: 0.45, mode: 'bright', length: 100, order: 'asc', axis: 'h', amount: 1 }),
        fx('pixelate', { size: 5, mix: 0.5 }),
        fx('noise', { amount: 0.28, size: 2, mono: true, mix: 1 }),
        fx('invert', { amount: 0.22, threshold: 0.68 }),
      ]),
    ],
  },
  {
    id: 'cybergrunge',
    name: 'Photocopy Ghost',
    family: 'print',
    layers: [
      layer('Grunge', [
        fx('photocopy', { contrast: 2.5, speckle: 0.65, smear: 0.5, amount: 1 }),
        fx('xerox', { level: 0.52, grain: 0.65, misregister: 9, amount: 0.85 }),
        fx('contrast', { amount: 2.2, pivot: 0.5 }),
        fx('duotone', { a: '#070a05', b: '#c4ff3d', amount: 0.78, mode: 'luma' }),
        fx('selective', { hue: 352, range: 0.3, shift: 210, sat: 1.7, amount: 0.7 }),
        fx('crosshatch', { spacing: 6, angle: 48, opacity: 0.32, tone: 'dark' }),
        fx('grain', { amount: 0.35, size: 2, mono: true, mix: 1 }),
        fx('scratches', { count: 20, length: 0.7, opacity: 0.35, angle: 92, tone: 'light' }),
      ]),
    ],
  },
  {
    id: 'anime-corruption',
    name: 'Neon Bloom',
    family: 'color',
    layers: [
      layer('Subject', [
        fx('saturation', { amount: 1.8 }),
        fx('contrast', { amount: 1.35, pivot: 0.5 }),
        fx('posterize', { levels: 7, dither: 0.12, mix: 1 }),
        fx('swirl', { amount: 1.6, radius: 0.75, centerX: 0.5, centerY: 0.45, mix: 1 }),
        fx('wave', { amount: 2.2, frequency: 9, phase: 20, axis: 'h', mix: 1 }),
        fx('chromatic', { amount: 24, centerX: 0.5, centerY: 0.5, falloff: 1.1, mix: 1 }),
        fx('pixelSort', { threshold: 0.62, mode: 'bright', length: 42, order: 'desc', axis: 'v', amount: 0.85 }),
        fx('neonBleed', { threshold: 0.58, radius: 22, amount: 0.75, hue: 188, spread: 0.65 }),
        fx('fragments', { count: 7, dispersion: 22, chunk: 9, axis: 'both' }),
      ]),
      layer(
        'Doppel',
        [
          fx('rgbSplit', { distance: 10, angle: 0, red: 1, green: 0.8, blue: 1, mix: 0.8 }),
          fx('blockShift', { size: 80, amount: 10, density: 0.25, mode: 'double', mix: 1 }),
        ],
        { blend: 'screen', opacity: 0.4, scale: 1.02, rotation: 3, offsetX: 0.015 },
      ),
    ],
  },
  {
    id: 'xerox-chaos',
    name: 'Bad Fax',
    family: 'print',
    layers: [
      layer('Xerox', [
        fx('photocopy', { contrast: 3, speckle: 0.95, smear: 0.75, amount: 1 }),
        fx('xerox', { level: 0.42, grain: 0.85, misregister: 16, amount: 1 }),
        fx('threshold', { level: 0.5, softness: 0.06, dark: '#050407', light: '#f5f1e6', mix: 1 }),
        fx('crosshatch', { spacing: 4, angle: 40, opacity: 0.35, tone: 'dark' }),
        fx('scratches', { count: 34, length: 0.8, opacity: 0.45, angle: 88, tone: 'dark' }),
        fx('grain', { amount: 0.5, size: 2, mono: true, mix: 1 }),
        fx('rgbSplit', { distance: 7, angle: 0, red: 1, green: 0.6, blue: 1, mix: 0.55 }),
      ]),
      layer('Ghost copy', [fx('invert', { amount: 1, threshold: 0 }), fx('pixelate', { size: 8, mix: 0.6 })], {
        blend: 'difference',
        opacity: 0.35,
        offsetX: 0.01,
      }),
    ],
  },
  {
    id: 'rgb-nightmare',
    name: 'Channel Bleed',
    family: 'print',
    layers: [
      layer('Channels', [
        fx('rgbSplit', { distance: 48, angle: 0, red: 1.3, green: 1, blue: 1.25, mix: 1 }),
        fx('channelRows', { amount: 96, rows: 80, chaos: 0.9, axis: 'h', mix: 1 }),
        fx('chromatic', { amount: 46, centerX: 0.5, centerY: 0.5, falloff: 1.7, mix: 1 }),
        fx('channelSwap', { perm: 'bgr', amount: 0.3 }),
        fx('rgbNoise', { size: 26, amount: 26, density: 0.5, mix: 1 }),
        fx('posterize', { levels: 5, dither: 0.3, mix: 0.7 }),
        fx('saturation', { amount: 2.1 }),
        fx('noise', { amount: 0.14, size: 2, mono: false, mix: 1 }),
      ]),
    ],
  },
  {
    id: 'terminal-error',
    name: 'Signal Loss',
    family: 'screen',
    layers: [
      layer('TTY 0', [
        fx('byteCorrupt', { amount: 0.35, burst: 16, mode: 'swap', hue: 120 }),
        fx('channelRows', { amount: 42, rows: 100, chaos: 0.8, axis: 'v', mix: 1 }),
        fx('scanlines', { spacing: 3, thickness: 1, opacity: 0.55, slant: 0.15 }),
        fx('crt', { band: 0.6, warp: 0.45, chroma: 20, flicker: 0.3, roll: 0.55 }),
        fx('palette', { count: 4, style: 'acid', amount: 0.8, variation: 44 }),
        fx('pixelate', { size: 4, mix: 0.7 }),
        fx('blockShift', { size: 26, amount: 22, density: 0.35, mode: 'smear', mix: 1 }),
        fx('grain', { amount: 0.22, size: 1, mono: true, mix: 1 }),
      ]),
    ],
  },
  {
    id: 'purple-distortion',
    name: 'Violet Drift',
    family: 'color',
    layers: [
      layer('Ultraviolet', [
        fx('duotone', { a: '#08000f', b: '#ff54e8', amount: 0.72, mode: 'luma' }),
        fx('saturation', { amount: 1.5 }),
        fx('neonBleed', { threshold: 0.48, radius: 32, amount: 0.8, hue: 287, spread: 0.8 }),
        fx('swirl', { amount: 2.4, radius: 0.85, centerX: 0.5, centerY: 0.5, mix: 1 }),
        fx('wave', { amount: 3.8, frequency: 4, phase: 0, axis: 'both', mix: 0.9 }),
        fx('chromatic', { amount: 20, centerX: 0.5, centerY: 0.5, falloff: 1.4, mix: 1 }),
        fx('vignette', { amount: 0.7, radius: 0.65 }),
        fx('grain', { amount: 0.28, size: 1, mono: true, mix: 1 }),
      ]),
      layer(
        'Halo',
        [
          fx('rgbSplit', { distance: 14, angle: 270, red: 1, green: 0.8, blue: 1, mix: 0.9 }),
          fx('pixelSort', { threshold: 0.72, mode: 'bright', length: 30, order: 'desc', axis: 'v', amount: 0.5 }),
        ],
        { blend: 'screen', opacity: 0.32, rotation: 4, scale: 1.03, rgbShift: { r: 4, g: 0, b: 6 } },
      ),
    ],
  },
  {
    id: 'absolute-chaos',
    name: 'Total Loss',
    family: 'cut',
    layers: [
      layer('Collapse', [
        fx('pixelSort', { threshold: 0.35, mode: 'bright', length: 100, order: 'desc', axis: 'h', amount: 1 }),
        fx('blockShift', { size: 100, amount: 55, density: 0.6, mode: 'shift', mix: 1 }),
        fx('colorBlocks', { count: 45, size: 12, palette: 'neon', alpha: 0.8, mode: 'add' }),
        fx('invert', { amount: 0.45, threshold: 0.4 }),
        fx('threshold', { level: 0.45, softness: 0.04, dark: '#05030a', light: '#d8ffe8', mix: 0.6 }),
        fx('datamosh', { amount: 45, blockSize: 64, iterations: 4, smear: 0.85, axis: 'v' }),
        fx('pixelate', { size: 7, mix: 0.6 }),
        fx('noise', { amount: 0.42, size: 3, mono: true, mix: 1 }),
      ]),
      layer(
        'Riptide',
        [
          fx('fragment', { tiles: 16, dispersion: 55, scale: 0.5, alpha: 0.9 }),
          fx('rgbSplit', { distance: 60, angle: 25, red: 1.3, green: 1, blue: 1.3, mix: 1 }),
          fx('contrast', { amount: 2.5, pivot: 0.45 }),
        ],
        {
          blend: 'difference',
          opacity: 0.55,
          rotation: 14,
          scale: 1.1,
          rgbShift: { r: 8, g: 0, b: 10 },
        },
      ),
      layer(
        'Remains',
        [
          fx('byteCorrupt', { amount: 0.55, burst: 30, mode: 'swap', hue: 300 }),
          fx('channelRows', { amount: 110, rows: 120, chaos: 1, axis: 'v', mix: 1 }),
        ],
        {
          blend: 'screen',
          opacity: 0.5,
          rotation: -22,
          scale: 0.85,
          offsetX: -0.12,
          offsetY: 0.1,
        },
      ),
    ],
  },
  {
    id: 'fax-storm',
    name: 'Fax Storm',
    family: 'print',
    layers: [
      layer('First copy', [
        fx('photocopy', { contrast: 2.6, speckle: 0.7, smear: 0.6, amount: 1 }),
        fx('xerox', { level: 0.46, grain: 0.7, misregister: 12, amount: 0.9 }),
        fx('threshold', { level: 0.48, softness: 0.05, dark: '#0b0906', light: '#f2ead8', mix: 0.85 }),
        fx('crosshatch', { spacing: 5, angle: 38, opacity: 0.3, tone: 'dark' }),
        fx('scratches', { count: 28, length: 0.75, opacity: 0.4, angle: 86, tone: 'dark' }),
        fx('grain', { amount: 0.42, size: 2, mono: true, mix: 1 }),
      ]),
      layer(
        'Second copy',
        [
          fx('photocopy', { contrast: 2.9, speckle: 0.9, smear: 0.8, amount: 0.9 }),
          fx('halftone', { size: 5, angle: 24, mode: 'dot', mix: 0.75, boost: 1.2 }),
          fx('xerox', { level: 0.56, grain: 0.8, misregister: 20, amount: 0.85 }),
        ],
        { blend: 'multiply', opacity: 0.45, offsetX: 0.02, offsetY: 0.014, rotation: -1.5 },
      ),
      layer(
        'Third copy',
        [fx('invert', { amount: 0.85, threshold: 0.35 }), fx('rgbSplit', { distance: 8, angle: 0, red: 1, green: 0.6, blue: 1, mix: 0.6 })],
        { blend: 'difference', opacity: 0.3, offsetX: -0.018, offsetY: 0.01, scale: 1.02 },
      ),
    ],
  },
  {
    id: 'dead-pixel-bloom',
    name: 'Dead Pixel Bloom',
    family: 'screen',
    layers: [
      layer('Spore', [
        fx('contrast', { amount: 1.9, pivot: 0.42 }),
        fx('posterize', { levels: 4, dither: 0.5, mix: 1 }),
        fx('palette', { count: 4, style: 'acid', amount: 0.85, variation: 58 }),
        fx('pixelate', { size: 4, mix: 0.75 }),
        fx('speckles', { count: 420, size: 3, palette: 'acid', alpha: 0.85 }),
        fx('colorBlocks', { count: 24, size: 5, palette: 'acid', alpha: 0.65, mode: 'replace' }),
        fx('noise', { amount: 0.26, size: 2, mono: true, mix: 1 }),
        fx('vignette', { amount: 0.75, radius: 0.62 }),
      ]),
      layer(
        'Bloom',
        [
          fx('swirl', { amount: 2.8, radius: 0.8, centerX: 0.58, centerY: 0.42, mix: 0.9 }),
          fx('neonBleed', { threshold: 0.6, radius: 34, amount: 0.85, hue: 96, spread: 0.7 }),
          fx('chromatic', { amount: 26, centerX: 0.58, centerY: 0.42, falloff: 1.2, mix: 1 }),
        ],
        { blend: 'screen', opacity: 0.5, scale: 1.06, rotation: 6, offsetX: 0.03, offsetY: -0.02, rgbShift: { r: 5, g: 0, b: -4 } },
      ),
    ],
  },
  {
    id: 'barcode-sunset',
    name: 'Barcode Sunset',
    family: 'print',
    layers: [
      layer('Scan', [
        fx('saturation', { amount: 2.2 }),
        fx('contrast', { amount: 1.7, pivot: 0.46 }),
        fx('posterize', { levels: 6, dither: 0.15, mix: 1 }),
        fx('duotone', { a: '#12040a', b: '#ff8a3a', amount: 0.86, mode: 'luma' }),
        fx('vStretch', { amount: 55, bands: 18, jitter: 0.6, mix: 0.9 }),
        fx('channelRows', { amount: 38, rows: 110, chaos: 0.6, axis: 'v', mix: 0.85 }),
        fx('rgbSplit', { distance: 10, angle: 90, red: 1.1, green: 0.9, blue: 1, mix: 0.6 }),
        fx('scanlines', { spacing: 5, thickness: 2, opacity: 0.32, slant: 0.1 }),
        fx('noise', { amount: 0.18, size: 1, mono: true, mix: 1 }),
        fx('grain', { amount: 0.3, size: 1, mono: true, mix: 1 }),
      ]),
      layer(
        'Label',
        [
          fx('halftone', { size: 6, angle: 0, mode: 'line', mix: 0.6, boost: 1.4 }),
          fx('blockShift', { size: 70, amount: 14, density: 0.2, mode: 'double', mix: 0.8 }),
        ],
        { blend: 'difference', opacity: 0.22, offsetX: 0.012 },
      ),
    ],
  },
  {
    id: 'melted-tape',
    name: 'Melted Tape',
    family: 'melt',
    layers: [
      layer('Tape', [
        fx('wave', { amount: 6.5, frequency: 3.2, phase: 40, axis: 'v', mix: 0.95 }),
        fx('swirl', { amount: 1.5, radius: 1.1, centerX: 0.35, centerY: 0.65, mix: 0.85 }),
        fx('datamosh', { amount: 42, blockSize: 44, iterations: 4, smear: 0.85, axis: 'v' }),
        fx('pixelSort', { threshold: 0.52, mode: 'bright', length: 86, order: 'desc', axis: 'v', amount: 0.9 }),
        fx('hueShift', { angle: 24, amount: 0.5 }),
        fx('saturation', { amount: 1.7 }),
        fx('contrast', { amount: 1.6, pivot: 0.48 }),
        fx('chromatic', { amount: 22, centerX: 0.4, centerY: 0.6, falloff: 1.3, mix: 1 }),
        fx('grain', { amount: 0.32, size: 2, mono: true, mix: 1 }),
      ]),
      layer(
        'Melt',
        [
          fx('radialBlur', { amount: 28, samples: 10, centerX: 0.5, centerY: 0.5, mix: 0.8 }),
          fx('neonBleed', { threshold: 0.55, radius: 28, amount: 0.6, hue: 34, spread: 0.6 }),
        ],
        { blend: 'screen', opacity: 0.35, rotation: -8, scale: 1.05, offsetX: 0.04, offsetY: 0.06 },
      ),
    ],
  },
  {
    id: 'acid-plate',
    name: 'Acid Plate',
    family: 'print',
    layers: [
      layer('Plate', [
        fx('contrast', { amount: 2.3, pivot: 0.5 }),
        fx('posterize', { levels: 3, dither: 0.4, mix: 1 }),
        fx('palette', { count: 3, style: 'acid', amount: 0.92, variation: 26 }),
        fx('threshold', { level: 0.6, softness: 0.08, dark: '#070a05', light: '#c8ff2e', mix: 0.55 }),
        fx('photocopy', { contrast: 2.1, speckle: 0.5, smear: 0.45, amount: 0.8 }),
        fx('crosshatch', { spacing: 4, angle: 52, opacity: 0.4, tone: 'dark' }),
        fx('grain', { amount: 0.36, size: 2, mono: true, mix: 1 }),
        fx('scratches', { count: 18, length: 0.65, opacity: 0.3, angle: 12, tone: 'light' }),
      ]),
      layer(
        'Etch',
        [
          fx('swirl', { amount: -1.8, radius: 0.85, centerX: 0.5, centerY: 0.5, mix: 0.9 }),
          fx('pixelate', { size: 6, mix: 0.55 }),
          fx('xerox', { level: 0.5, grain: 0.75, misregister: 8, amount: 0.8 }),
        ],
        { blend: 'difference', opacity: 0.32, offsetX: -0.012, offsetY: 0.01 },
      ),
    ],
  },
  {
    id: 'whiteout',
    name: 'Whiteout',
    family: 'color',
    layers: [
      layer('Overexpose', [
        fx('contrast', { amount: 1.8, pivot: 0.5 }),
        fx('saturation', { amount: 0.4 }),
        fx('posterize', { levels: 4, dither: 0.45, mix: 1 }),
        fx('threshold', { level: 0.38, softness: 0.2, dark: '#ff5a1f', light: '#f7f2e6', mix: 0.65 }),
        fx('halftone', { size: 6, angle: 20, mode: 'dot', mix: 0.7, boost: 1.45 }),
        fx('rgbSplit', { distance: 16, angle: 28, red: 1.2, green: 0.8, blue: 1.1, mix: 0.85 }),
        fx('grain', { amount: 0.22, size: 1, mono: true, mix: 1 }),
      ]),
      layer(
        'Afterimage',
        [
          fx('invert', { amount: 0.65, threshold: 0.6 }),
          fx('neonBleed', { threshold: 0.5, radius: 36, amount: 0.7, hue: 18, spread: 0.8 }),
          fx('wave', { amount: 2.4, frequency: 14, phase: 0, axis: 'h', mix: 0.7 }),
        ],
        { blend: 'difference', opacity: 0.24, rotation: 3, offsetX: 0.025, scale: 1.03 },
      ),
    ],
  },
  {
    id: 'snowstorm',
    name: 'Snowstorm',
    family: 'screen',
    layers: [
      layer('Static', [
        fx('saturation', { amount: 0.15 }),
        fx('contrast', { amount: 2.1, pivot: 0.5 }),
        fx('posterize', { levels: 5, dither: 0.85, mix: 1 }),
        fx('staticNoise', { amount: 0.36, size: 2, mono: true }),
        fx('noise', { amount: 0.32, size: 3, mono: true, mix: 1 }),
        fx('channelRows', { amount: 70, rows: 140, chaos: 0.95, axis: 'h', mix: 1 }),
        fx('tear', { count: 22, thickness: 3, offset: 22, chaos: 0.7, axis: 'h', mix: 0.9 }),
        fx('crt', { band: 0.55, warp: 0.3, chroma: 16, flicker: 0.35, roll: 0.5 }),
        fx('scanlines', { spacing: 3, thickness: 1, opacity: 0.4, slant: 0 }),
      ]),
      layer(
        'Ghost signal',
        [
          fx('wave', { amount: 5, frequency: 22, phase: 60, axis: 'both', mix: 0.8 }),
          fx('chromatic', { amount: 30, centerX: 0.5, centerY: 0.5, falloff: 2, mix: 0.9 }),
          fx('blockShift', { size: 46, amount: 26, density: 0.35, mode: 'shift', mix: 0.9 }),
        ],
        { blend: 'screen', opacity: 0.4, offsetX: 0.02, offsetY: -0.015 },
      ),
    ],
  },
  {
    id: 'misprint',
    name: 'Misprint',
    family: 'print',
    layers: [
      layer('Key plate', [
        fx('contrast', { amount: 2, pivot: 0.5 }),
        fx('threshold', { level: 0.52, softness: 0.14, dark: '#0d0b0a', light: '#efe7d6', mix: 0.7 }),
        fx('halftone', { size: 4, angle: 45, mode: 'dot', mix: 0.6, boost: 1.1 }),
        fx('grain', { amount: 0.28, size: 1, mono: true, mix: 1 }),
      ]),
      layer(
        'Cyan plate',
        [
          fx('duotone', { a: '#f4f0e6', b: '#19b7c9', amount: 0.85, mode: 'stark' }),
          fx('contrast', { amount: 1.9, pivot: 0.5 }),
          fx('halftone', { size: 5, angle: 15, mode: 'dot', mix: 0.6, boost: 1.2 }),
        ],
        { blend: 'multiply', opacity: 0.55, offsetX: 0.014, offsetY: -0.01, rotation: 1.5, rgbShift: { r: -6, g: 2, b: 4 } },
      ),
      layer(
        'Magenta plate',
        [
          fx('duotone', { a: '#f4f0e6', b: '#e6227a', amount: 0.85, mode: 'stark' }),
          fx('contrast', { amount: 1.9, pivot: 0.5 }),
          fx('halftone', { size: 5, angle: 75, mode: 'dot', mix: 0.6, boost: 1.2 }),
        ],
        { blend: 'multiply', opacity: 0.5, offsetX: -0.018, offsetY: 0.012, rotation: -2, rgbShift: { r: 5, g: -4, b: 2 } },
      ),
      layer(
        'Yellow plate',
        [
          fx('duotone', { a: '#f4f0e6', b: '#f5c518', amount: 0.85, mode: 'stark' }),
          fx('posterize', { levels: 4, dither: 0.3, mix: 0.7 }),
          fx('halftone', { size: 5, angle: 0, mode: 'dot', mix: 0.55, boost: 1.2 }),
        ],
        { blend: 'multiply', opacity: 0.5, offsetX: 0.02, offsetY: 0.02, rotation: 2.5, rgbShift: { r: 2, g: 4, b: -6 } },
      ),
    ],
  },
  {
    id: 'night-sight',
    name: 'Night Sight',
    family: 'screen',
    layers: [
      layer('Scope', [
        fx('saturation', { amount: 0.15 }),
        fx('contrast', { amount: 2.2, pivot: 0.46 }),
        fx('duotone', { a: '#020a04', b: '#9dff4a', amount: 0.9, mode: 'luma' }),
        fx('posterize', { levels: 6, dither: 0.45, mix: 0.85 }),
        fx('chromatic', { amount: 12, centerX: 0.5, centerY: 0.5, falloff: 1.4, mix: 0.8 }),
        fx('scanlines', { spacing: 4, thickness: 1, opacity: 0.35, slant: 0 }),
        fx('grain', { amount: 0.4, size: 2, mono: true, mix: 1 }),
        fx('vignette', { amount: 0.85, radius: 0.58 }),
      ]),
      layer(
        'Echo',
        [
          fx('rgbSplit', { distance: 14, angle: 180, red: 0.9, green: 1.2, blue: 0.7, mix: 0.8 }),
          fx('byteCorrupt', { amount: 0.3, burst: 10, mode: 'shift', hue: 110 }),
          fx('speckles', { count: 160, size: 2, palette: 'acid', alpha: 0.55 }),
        ],
        { blend: 'screen', opacity: 0.35, offsetX: 0.016, offsetY: 0.01, scale: 1.04 },
      ),
    ],
  },
  {
    id: 'wheatpaste',
    name: 'Wheatpaste',
    family: 'cut',
    layers: [
      layer('Poster', [
        fx('contrast', { amount: 1.6, pivot: 0.5 }),
        fx('saturation', { amount: 1.9 }),
        fx('posterize', { levels: 6, dither: 0.2, mix: 1 }),
        fx('fragments', { count: 14, dispersion: 46, chunk: 16, axis: 'both' }),
        fx('tear', { count: 18, thickness: 5, offset: 30, chaos: 0.75, axis: 'h', mix: 0.95 }),
        fx('rectDisplace', { count: 40, size: 16, offset: 24, mix: 0.85 }),
        fx('photocopy', { contrast: 1.8, speckle: 0.35, smear: 0.3, amount: 0.55 }),
        fx('grain', { amount: 0.3, size: 2, mono: true, mix: 1 }),
      ]),
      layer(
        'Torn edge',
        [
          fx('mirror', { split: 0.38, mode: 'flip', axis: 'v', mix: 0.9 }),
          fx('rgbSplit', { distance: 18, angle: 12, red: 1.1, green: 1, blue: 1.1, mix: 0.9 }),
          fx('halftone', { size: 7, angle: 15, mode: 'line', mix: 0.6, boost: 1.2 }),
        ],
        { blend: 'difference', opacity: 0.4, rotation: 5, offsetX: -0.04, offsetY: 0.03, scale: 0.92 },
      ),
    ],
  },
  {
    id: 'redline',
    name: 'Redline',
    family: 'color',
    layers: [
      layer('Alarm', [
        fx('saturation', { amount: 0.2 }),
        fx('contrast', { amount: 2.4, pivot: 0.44 }),
        fx('duotone', { a: '#0c0202', b: '#ff2a17', amount: 0.92, mode: 'luma' }),
        fx('posterize', { levels: 4, dither: 0.35, mix: 0.8 }),
        fx('rgbSplit', { distance: 30, angle: 0, red: 1.4, green: 0.35, blue: 0.5, mix: 1 }),
        fx('channelRows', { amount: 54, rows: 64, chaos: 0.8, axis: 'h', mix: 0.9 }),
        fx('neonBleed', { threshold: 0.5, radius: 26, amount: 0.7, hue: 4, spread: 0.55 }),
        fx('tear', { count: 14, thickness: 3, offset: 20, chaos: 0.6, axis: 'h', mix: 0.85 }),
        fx('grain', { amount: 0.3, size: 2, mono: true, mix: 1 }),
        fx('vignette', { amount: 0.6, radius: 0.7 }),
      ]),
      layer(
        'Siren',
        [
          fx('wave', { amount: 4.5, frequency: 16, phase: 0, axis: 'v', mix: 0.8 }),
          fx('chromatic', { amount: 18, centerX: 0.5, centerY: 0.5, falloff: 1.5, mix: 0.9 }),
        ],
        { blend: 'screen', opacity: 0.3, rotation: -4, scale: 1.04, rgbShift: { r: 8, g: -2, b: 0 } },
      ),
    ],
  },
  {
    id: 'teletext',
    name: 'Teletext',
    family: 'screen',
    layers: [
      layer('Page 100', [
        fx('posterize', { levels: 4, dither: 0, mix: 1 }),
        fx('palette', { count: 6, style: 'neon', amount: 0.95, variation: 4 }),
        fx('pixelate', { size: 7, mix: 1 }),
        fx('contrast', { amount: 1.8, pivot: 0.5 }),
        fx('colorBlocks', { count: 34, size: 10, palette: 'neon', alpha: 0.85, mode: 'replace' }),
        fx('channelRows', { amount: 30, rows: 22, chaos: 0.35, axis: 'h', mix: 0.8 }),
        fx('rgbSplit', { distance: 5, angle: 90, red: 1, green: 0.7, blue: 1, mix: 0.6 }),
        fx('scanlines', { spacing: 6, thickness: 3, opacity: 0.45, slant: 0 }),
      ]),
      layer(
        'Header',
        [
          fx('invert', { amount: 0.9, threshold: 0.55 }),
          fx('blockShift', { size: 90, amount: 12, density: 0.15, mode: 'double', mix: 0.8 }),
          fx('tear', { count: 6, thickness: 8, offset: 10, chaos: 0.3, axis: 'h', mix: 0.7 }),
        ],
        { blend: 'difference', opacity: 0.4, offsetY: -0.02 },
      ),
    ],
  },
  {
    id: 'photobooth-melt',
    name: 'Photobooth Melt',
    family: 'melt',
    layers: [
      layer('Frame', [
        fx('saturation', { amount: 1.6 }),
        fx('contrast', { amount: 1.7, pivot: 0.48 }),
        fx('posterize', { levels: 7, dither: 0.2, mix: 1 }),
        fx('fragment', { tiles: 8, dispersion: 34, scale: 0.6, alpha: 0.85 }),
        fx('repeat', { count: 5, zoom: 0.7, alpha: 0.7, axis: 'v', mode: 'overlay' }),
        fx('swirl', { amount: 1.2, radius: 0.9, centerX: 0.5, centerY: 0.5, mix: 0.75 }),
        fx('chromatic', { amount: 18, centerX: 0.5, centerY: 0.5, falloff: 1.6, mix: 0.9 }),
        fx('grain', { amount: 0.26, size: 2, mono: true, mix: 1 }),
      ]),
      layer(
        'Frame 2',
        [
          fx('hStretch', { amount: 34, bands: 9, jitter: 0.7, mix: 0.9 }),
          fx('rgbSplit', { distance: 12, angle: 180, red: 1, green: 0.8, blue: 1.1, mix: 0.9 }),
          fx('wave', { amount: 3, frequency: 10, phase: 90, axis: 'h', mix: 0.8 }),
        ],
        { blend: 'screen', opacity: 0.42, offsetX: 0.05, offsetY: -0.04, rotation: -7, scale: 0.86 },
      ),
      layer(
        'Frame 3',
        [
          fx('vStretch', { amount: 40, bands: 7, jitter: 0.75, mix: 0.9 }),
          fx('hueShift', { angle: 40, amount: 0.8 }),
          fx('posterize', { levels: 5, dither: 0.5, mix: 0.9 }),
        ],
        { blend: 'difference', opacity: 0.36, offsetX: -0.06, offsetY: 0.05, rotation: 6, scale: 0.78 },
      ),
    ],
  },
  {
    id: 'rust-belt',
    name: 'Rust Belt',
    family: 'color',
    layers: [
      layer('Corrosion', [
        fx('saturation', { amount: 1.5 }),
        fx('contrast', { amount: 1.8, pivot: 0.48 }),
        fx('duotone', { a: '#150b06', b: '#d98a3d', amount: 0.78, mode: 'luma' }),
        fx('noiseDisplace', { amount: 44, scale: 70, detail: 3, chroma: 0.55, mix: 0.9 }),
        fx('posterize', { levels: 5, dither: 0.6, mix: 0.8 }),
        fx('photocopy', { contrast: 1.6, speckle: 0.55, smear: 0.5, amount: 0.6 }),
        fx('scratches', { count: 30, length: 0.8, opacity: 0.35, angle: 96, tone: 'light' }),
        fx('grain', { amount: 0.38, size: 2, mono: true, mix: 1 }),
        fx('vignette', { amount: 0.7, radius: 0.66 }),
      ]),
      layer(
        'Flake',
        [
          fx('selective', { hue: 28, range: 0.35, shift: 320, sat: 0.5, amount: 0.75 }),
          fx('wave', { amount: 3.2, frequency: 12, phase: 30, axis: 'both', mix: 0.75 }),
          fx('chromatic', { amount: 16, centerX: 0.5, centerY: 0.5, falloff: 1.6, mix: 0.85 }),
        ],
        { blend: 'overlay', opacity: 0.4, offsetX: 0.02, offsetY: -0.02, rgbShift: { r: 4, g: 1, b: -3 } },
      ),
    ],
  },
  {
    id: 'wet-ink',
    name: 'Wet Ink',
    family: 'melt',
    layers: [
      layer('Ink', [
        fx('swirl', { amount: 3.2, radius: 1.2, centerX: 0.42, centerY: 0.52, mix: 1 }),
        fx('ripple', { amount: 16, frequency: 11, centerX: 0.42, centerY: 0.52, mix: 0.9 }),
        fx('datamosh', { amount: 30, blockSize: 52, iterations: 3, smear: 0.9, axis: 'h' }),
        fx('palette', { count: 5, style: 'rust', amount: 0.72, variation: 38 }),
        fx('neonBleed', { threshold: 0.52, radius: 30, amount: 0.65, hue: 205, spread: 0.75 }),
        fx('contrast', { amount: 1.65, pivot: 0.47 }),
        fx('posterize', { levels: 6, dither: 0.35, mix: 0.75 }),
        fx('grain', { amount: 0.24, size: 2, mono: true, mix: 1 }),
      ]),
      layer(
        'Bleed',
        [
          fx('duotone', { a: '#06121c', b: '#2ac7e0', amount: 0.8, mode: 'luma' }),
          fx('pixelSort', { threshold: 0.6, mode: 'dark', length: 64, order: 'asc', axis: 'v', amount: 0.85 }),
          fx('mirror', { split: 0.42, mode: 'mirror', axis: 'h', mix: 0.7 }),
        ],
        { blend: 'multiply', opacity: 0.4, rotation: -3, offsetX: -0.03, offsetY: 0.03, scale: 1.06 },
      ),
    ],
  },
  {
    id: 'shard',
    name: 'Shard',
    family: 'cut',
    layers: [
      layer('Glass', [
        fx('saturation', { amount: 1.5 }),
        fx('contrast', { amount: 1.9, pivot: 0.48 }),
        fx('posterize', { levels: 6, dither: 0.25, mix: 1 }),
        fx('mirror', { split: 0.46, mode: 'mirror', axis: 'v', mix: 0.95 }),
        fx('fragment', { tiles: 14, dispersion: 52, scale: 0.5, alpha: 0.9 }),
        fx('fragments', { count: 26, dispersion: 60, chunk: 8, axis: 'both' }),
        fx('rgbSplit', { distance: 26, angle: 48, red: 1.15, green: 1, blue: 1.2, mix: 0.95 }),
        fx('chromatic', { amount: 22, centerX: 0.5, centerY: 0.5, falloff: 1.2, mix: 0.9 }),
        fx('contrast', { amount: 1.75, pivot: 0.44 }),
        fx('grain', { amount: 0.2, size: 1, mono: true, mix: 1 }),
      ]),
      layer(
        'Reflection',
        [
          fx('rectDisplace', { count: 60, size: 10, offset: 42, mix: 0.95 }),
          fx('blockShift', { size: 34, amount: 30, density: 0.5, mode: 'double', mix: 0.9 }),
          fx('wave', { amount: 4, frequency: 18, phase: 0, axis: 'both', mix: 0.8 }),
        ],
        { blend: 'screen', opacity: 0.28, rotation: 9, scale: 0.9, offsetX: 0.04, offsetY: -0.03 },
      ),
    ],
  },
  {
    id: 'blue-screen',
    name: 'Blue Screen',
    family: 'screen',
    layers: [
      layer('Stop', [
        fx('contrast', { amount: 2.2, pivot: 0.48 }),
        fx('posterize', { levels: 4, dither: 0.35, mix: 1 }),
        fx('palette', { count: 4, style: 'ice', amount: 0.95, variation: 8 }),
        fx('pixelate', { size: 5, mix: 0.9 }),
        fx('blockShift', { size: 58, amount: 30, density: 0.4, mode: 'shift', mix: 0.95 }),
        fx('byteCorrupt', { amount: 0.4, burst: 18, mode: 'shift', hue: 215 }),
        fx('channelRows', { amount: 46, rows: 54, chaos: 0.6, axis: 'h', mix: 0.9 }),
        fx('scanlines', { spacing: 4, thickness: 1, opacity: 0.34, slant: 0 }),
        fx('staticNoise', { amount: 0.2, size: 2, mono: false }),
      ]),
      layer(
        'Error text',
        [
          fx('threshold', { level: 0.57, softness: 0.04, dark: '#03102b', light: '#b9e6ff', mix: 0.9 }),
          fx('halftone', { size: 4, angle: 0, mode: 'line', mix: 0.65, boost: 1.4 }),
          fx('tear', { count: 10, thickness: 6, offset: 16, chaos: 0.5, axis: 'h', mix: 0.8 }),
        ],
        { blend: 'difference', opacity: 0.36, offsetY: 0.03, rotation: 1.5 },
      ),
    ],
  },
  {
    id: 'pepper',
    name: 'Pepper',
    family: 'print',
    layers: [
      layer('Grain', [
        fx('saturation', { amount: 0 }),
        fx('contrast', { amount: 2.4, pivot: 0.5 }),
        fx('threshold', { level: 0.5, softness: 0.1, dark: '#0b0a09', light: '#ece5d6', mix: 1 }),
        fx('photocopy', { contrast: 2.2, speckle: 0.95, smear: 0.35, amount: 0.9 }),
        fx('noise', { amount: 0.4, size: 2, mono: true, mix: 1 }),
        fx('speckles', { count: 520, size: 2, palette: 'mono', alpha: 0.85 }),
        fx('grain', { amount: 0.45, size: 3, mono: true, mix: 1 }),
        fx('scratches', { count: 24, length: 0.55, opacity: 0.35, angle: 90, tone: 'dark' }),
      ]),
      layer(
        'Second pass',
        [
          fx('invert', { amount: 0.9, threshold: 0.2 }),
          fx('halftone', { size: 5, angle: 30, mode: 'cross', mix: 0.6, boost: 1.3 }),
          fx('pixelate', { size: 3, mix: 0.5 }),
        ],
        { blend: 'difference', opacity: 0.3, offsetX: 0.012, offsetY: -0.01 },
      ),
    ],
  },
  {
    id: 'slow-scan',
    name: 'Slow Scan',
    family: 'screen',
    layers: [
      layer('Line', [
        fx('saturation', { amount: 1.4 }),
        fx('contrast', { amount: 1.7, pivot: 0.48 }),
        fx('posterize', { levels: 5, dither: 0.7, mix: 1 }),
        fx('wave', { amount: 5.5, frequency: 18, phase: 20, axis: 'h', mix: 0.95 }),
        fx('channelRows', { amount: 36, rows: 90, chaos: 0.55, axis: 'h', mix: 0.9 }),
        fx('crt', { band: 0.5, warp: 0.55, chroma: 14, flicker: 0.25, roll: 0.45 }),
        fx('palette', { count: 4, style: 'rust', amount: 0.75, variation: 44 }),
        fx('scanlines', { spacing: 3, thickness: 1, opacity: 0.42, slant: 0.04 }),
        fx('pixelate', { size: 2, mix: 0.5 }),
        fx('noise', { amount: 0.22, size: 2, mono: true, mix: 1 }),
      ]),
      layer(
        'Carrier',
        [
          fx('rgbSplit', { distance: 10, angle: 30, red: 1, green: 0.9, blue: 1.1, mix: 0.85 }),
          fx('blockShift', { size: 40, amount: 18, density: 0.25, mode: 'smear', mix: 0.85 }),
        ],
        { blend: 'screen', opacity: 0.32, offsetX: 0.02, scale: 1.04 },
      ),
    ],
  },
  {
    id: 'solar-flare',
    name: 'Solar Flare',
    family: 'color',
    layers: [
      layer('Burn', [
        fx('hueShift', { angle: -28, amount: 0.8 }),
        fx('saturation', { amount: 2.1 }),
        fx('contrast', { amount: 1.9, pivot: 0.48 }),
        fx('invert', { amount: 0.28, threshold: 0.72 }),
        fx('posterize', { levels: 5, dither: 0.3, mix: 0.9 }),
        fx('palette', { count: 5, style: 'acid', amount: 0.78, variation: 62 }),
        fx('neonBleed', { threshold: 0.46, radius: 38, amount: 0.85, hue: 32, spread: 0.85 }),
        fx('chromatic', { amount: 34, centerX: 0.5, centerY: 0.42, falloff: 1.15, mix: 1 }),
        fx('fragments', { count: 12, dispersion: 34, chunk: 14, axis: 'h' }),
        fx('grain', { amount: 0.26, size: 2, mono: true, mix: 1 }),
      ]),
      layer(
        'Corona',
        [
          fx('radialBlur', { amount: 40, samples: 12, centerX: 0.5, centerY: 0.42, mix: 0.85 }),
          fx('ripple', { amount: 12, frequency: 16, centerX: 0.5, centerY: 0.42, mix: 0.85 }),
          fx('swirl', { amount: 1.4, radius: 0.95, centerX: 0.5, centerY: 0.42, mix: 0.7 }),
        ],
        { blend: 'screen', opacity: 0.32, rotation: 3, scale: 1.05, rgbShift: { r: 6, g: 0, b: 4 } },
      ),
    ],
  },
  {
    id: 'white-collapse',
    name: 'White Collapse',
    family: 'melt',
    layers: [
      layer('Blowout', [
        fx('saturation', { amount: 0.35 }),
        fx('contrast', { amount: 2.2, pivot: 0.5 }),
        fx('blowout', { level: 0.38, gain: 2.6, tint: 302, fringe: 0.3, mix: 1 }),
        fx('pixelSort', { threshold: 0.5, mode: 'bright', length: 100, order: 'desc', axis: 'h', amount: 0.95 }),
        fx('slitScan', { count: 16, stretch: 85, axis: 'v', mix: 0.92 }),
        fx('pixelStretch', { amount: 72, length: 78, threshold: 0.44, axis: 'v', mix: 0.9 }),
        fx('blockSort', { size: 60, threshold: 0.42, order: 'desc', axis: 'alt', amount: 0.6 }),
        fx('blockMosaic', { count: 24, size: 30, mix: 0.8 }),
        fx('dripSmear', { count: 26, length: 60, amount: 44, direction: 'both', mix: 0.7 }),
        fx('randomBlocks', { count: 22, size: 16, mode: 'shift', hue: 300, mix: 0.85 }),
        fx('confetti', { count: 8, size: 40, density: 0.7, palette: 'rgb', mix: 0.9 }),
        fx('deadLines', { count: 36, thickness: 1, mode: 'mixed', axis: 'h', opacity: 0.72 }),
        fx('noise', { amount: 0.13, size: 2, mono: true, mix: 1 }),
      ]),
      layer(
        'Grid wall',
        [
          fx('threshold', { level: 0.42, softness: 0.05, dark: '#050408', light: '#f6f3ec', mix: 1 }),
          fx('pixelSort', { threshold: 0.48, mode: 'dark', length: 100, order: 'asc', axis: 'v', amount: 0.8 }),
          fx('tileShuffle', { size: 64, density: 0.55, mix: 0.8 }),
          fx('deadLines', { count: 50, thickness: 2, mode: 'rgb', axis: 'h', opacity: 0.8 }),
          fx('halftone', { size: 4, angle: 0, mode: 'line', mix: 0.5, boost: 1.3 }),
        ],
        { blend: 'multiply', opacity: 0.34, offsetX: -0.07, rotation: 1.5, scale: 0.97 },
      ),
      layer(
        'Confetti bloom',
        [
          fx('confetti', { count: 10, size: 34, density: 0.55, palette: 'rgb', mix: 1 }),
          fx('dither', { matrix: '2', palette: 'rgb', amount: 0.6 }),
        ],
        { blend: 'screen', opacity: 0.45 },
      ),
    ],
  },
  {
    id: 'fatal-error',
    name: 'Fatal Error',
    family: 'screen',
    layers: [
      layer('Crash', [
        fx('duotone', { a: '#1b0438', b: '#f1e6ff', amount: 0.9, mode: 'luma' }),
        fx('contrast', { amount: 1.35, pivot: 0.5 }),
        fx('posterize', { levels: 5, dither: 0.25, mix: 1 }),
        fx('channelCrush', { red: 5, green: 5, blue: 3, amount: 0.55 }),
        fx('halftone', { size: 4, angle: 45, mode: 'dot', mix: 0.42, boost: 1.15 }),
        fx('blockShift', { size: 62, amount: 26, density: 0.32, mode: 'double', mix: 0.85 }),
        fx('blockMosaic', { count: 18, size: 34, mix: 0.75 }),
        fx('pixelSort', { threshold: 0.56, mode: 'bright', length: 86, order: 'desc', axis: 'v', amount: 0.65 }),
        fx('dripSmear', { count: 16, length: 55, amount: 34, direction: 'down', mix: 0.55 }),
        fx('rgbSplit', { distance: 6, angle: 0, red: 1.1, green: 0.9, blue: 1.2, mix: 0.6 }),
        fx('systemText', { lines: 18, size: 2, tone: 'light', opacity: 0.86 }),
        fx('noise', { amount: 0.1, size: 2, mono: true, mix: 1 }),
        fx('scanlines', { spacing: 4, thickness: 1, opacity: 0.18, slant: 0 }),
      ]),
      layer(
        'Violet plate',
        [
          fx('duotone', { a: '#0c0124', b: '#8a3dff', amount: 0.92, mode: 'stark' }),
          fx('dither', { matrix: '4', palette: 'magenta', amount: 0.32 }),
          fx('blockShift', { size: 48, amount: 30, density: 0.3, mode: 'smear', mix: 0.8 }),
          fx('pixelSort', { threshold: 0.5, mode: 'bright', length: 70, order: 'desc', axis: 'h', amount: 0.6 }),
          fx('systemText', { lines: 9, size: 3, tone: 'pink', opacity: 0.5 }),
        ],
        { blend: 'screen', opacity: 0.34, offsetX: 0.04, offsetY: -0.03, rotation: -2, scale: 1.03, rgbShift: { r: 4, g: 0, b: 6 } },
      ),
      layer(
        'Print dots',
        [
          fx('duotone', { a: '#07000f', b: '#b266ff', amount: 0.9, mode: 'luma' }),
          fx('dither', { matrix: '4', palette: 'mono', amount: 0.55 }),
        ],
        { blend: 'multiply', opacity: 0.3 },
      ),
    ],
  },
  {
    id: 'magenta-noise',
    name: 'Magenta Noise',
    family: 'corrupt',
    layers: [
      layer('Static', [
        fx('saturation', { amount: 0 }),
        fx('noiseThreshold', { level: 0.52, grain: 0.78, size: 2, dark: '#050407', light: '#f3efe7', mix: 1 }),
        fx('contrast', { amount: 1.7, pivot: 0.5 }),
        fx('pixelSort', { threshold: 0.58, mode: 'bright', length: 74, order: 'desc', axis: 'v', amount: 0.72 }),
        fx('pixelStretch', { amount: 46, length: 55, threshold: 0.5, axis: 'h', mix: 0.7 }),
        fx('blockSort', { size: 48, threshold: 0.5, order: 'desc', axis: 'alt', amount: 0.6 }),
        fx('blockShift', { size: 38, amount: 24, density: 0.42, mode: 'double', mix: 0.85 }),
        fx('deadLines', { count: 28, thickness: 1, mode: 'mono', axis: 'both', opacity: 0.6 }),
        fx('scanlines', { spacing: 3, thickness: 1, opacity: 0.35, slant: 0.06 }),
        fx('noise', { amount: 0.26, size: 2, mono: true, mix: 1 }),
        fx('grain', { amount: 0.24, size: 1, mono: true, mix: 1 }),
      ]),
      layer(
        'Magenta damage',
        [
          fx('invert', { amount: 1, threshold: 0 }),
          fx('duotone', { a: '#14000f', b: '#ff35dc', amount: 0.95, mode: 'luma' }),
          fx('noiseThreshold', { level: 0.5, grain: 0.68, size: 2, dark: '#140010', light: '#ff48e4', mix: 1 }),
          fx('pixelSort', { threshold: 0.5, mode: 'bright', length: 100, order: 'desc', axis: 'v', amount: 0.75 }),
          fx('randomBlocks', { count: 26, size: 14, mode: 'color', hue: 315, mix: 0.85 }),
          fx('blockShift', { size: 64, amount: 34, density: 0.35, mode: 'shift', mix: 0.85 }),
          fx('dither', { matrix: '4', palette: 'magenta', amount: 0.32 }),
          fx('pixelSort', { threshold: 0.4, mode: 'dark', length: 90, order: 'asc', axis: 'h', amount: 0.6 }),
        ],
        { blend: 'screen', opacity: 0.72 },
      ),
      layer(
        'Ghost',
        [
          fx('invert', { amount: 1, threshold: 0 }),
          fx('dither', { matrix: '8', palette: 'mono', amount: 0.7 }),
          fx('tileShuffle', { size: 72, density: 0.35, mix: 0.8 }),
        ],
        { blend: 'difference', opacity: 0.13 },
      ),
    ],
  },
  {
    id: 'chrome-fever',
    name: 'Chrome Fever',
    family: 'color',
    layers: [
      layer('Chrome', [
        fx('hueShift', { angle: -16, amount: 0.5 }),
        fx('saturation', { amount: 2.8 }),
        fx('contrast', { amount: 1.8, pivot: 0.46 }),
        fx('channelCrush', { red: 5, green: 3, blue: 6, amount: 0.85 }),
        fx('falseColor', { palette: 'rainbow', cycle: 1.2, mix: 0.3 }),
        fx('posterize', { levels: 5, dither: 0.3, mix: 0.8 }),
        fx('swirl', { amount: 1.6, radius: 0.9, centerX: 0.5, centerY: 0.52, mix: 0.85 }),
        fx('pixelSort', { threshold: 0.48, mode: 'bright', length: 100, order: 'desc', axis: 'v', amount: 0.85 }),
        fx('dripSmear', { count: 30, length: 58, amount: 46, direction: 'both', mix: 0.8 }),
        fx('blockShift', { size: 40, amount: 28, density: 0.45, mode: 'double', mix: 0.8 }),
        fx('colorBlocks', { count: 34, size: 8, palette: 'neon', alpha: 0.55, mode: 'add' }),
        fx('deadLines', { count: 24, thickness: 1, mode: 'rgb', axis: 'both', opacity: 0.6 }),
        fx('noise', { amount: 0.15, size: 2, mono: false, mix: 1 }),
        fx('vignette', { amount: 0.55, radius: 0.7 }),
      ]),
      layer(
        'Chroma plate',
        [
          fx('duotone', { a: '#1338ff', b: '#ff4fa8', amount: 1, mode: 'luma' }),
          fx('pixelSort', { threshold: 0.5, mode: 'bright', length: 100, order: 'desc', axis: 'h', amount: 0.7 }),
          fx('blockShift', { size: 60, amount: 26, density: 0.3, mode: 'shift', mix: 0.8 }),
          fx('deadLines', { count: 16, thickness: 1, mode: 'rgb', axis: 'both', opacity: 0.5 }),
        ],
        { blend: 'multiply', opacity: 0.58 },
      ),
      layer(
        'Black voids',
        [
          fx('threshold', { level: 0.4, softness: 0.08, dark: '#020104', light: '#ffffff', mix: 1 }),
          fx('pixelSort', { threshold: 0.5, mode: 'bright', length: 100, order: 'desc', axis: 'v', amount: 0.85 }),
          fx('blockSort', { size: 56, threshold: 0.45, order: 'asc', axis: 'alt', amount: 0.7 }),
          fx('dripSmear', { count: 22, length: 70, amount: 50, direction: 'down', mix: 0.85 }),
          fx('deadLines', { count: 18, thickness: 2, mode: 'mono', axis: 'h', opacity: 0.8 }),
        ],
        { blend: 'multiply', opacity: 0.42 },
      ),
    ],
  },
];

export function presetById(id: string): PresetDef | undefined {
  return PRESETS.find((p) => p.id === id);
}
