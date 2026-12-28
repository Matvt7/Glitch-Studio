import { CATEGORIES, EFFECT_DEFS, EFFECTS } from './registry';
import { clamp, hsvToRgb, mulberry32, rgbToHex } from './pixels';
import { makeEffect } from './doc';
import type {
  BlendMode,
  Doc,
  EffectCategoryId,
  EffectDef,
  EffectInstance,
  GenMode,
  GeneratorSettings,
  Layer,
  ParamDef,
  Params,
} from './types';

export const GEN_MODE_INFO: Record<GenMode, { label: string; short: string; hint: string }> = {
  controlled: {
    label: 'Controlled',
    short: 'Controlled',
    hint: 'Balanced, readable compositions. One effect from each family, restrained values.',
  },
  chaotic: {
    label: 'Chaotic',
    short: 'Chaotic',
    hint: 'Aggressive stacking, random families, big displacements and clashing color.',
  },
  absolute: {
    label: 'Absolute corruption',
    short: 'Absolute',
    hint: 'Pushes parameters toward maximum. The image becomes almost unrecognizable.',
  },
};

const LAYER_NAMES = ['Ghost', 'Fragment', 'Echo', 'Rip', 'Offset', 'Second pass', 'Residue'];

/** Guard rails for params that flatten the image when pushed to extremes. */
const SAFE_RANGES: Record<string, Record<string, [number, number]>> = {
  threshold: { level: [0.36, 0.72], softness: [0, 0.16] },
  xerox: { level: [0.3, 0.68], misregister: [2, 14], amount: [0.4, 1], grain: [0.15, 0.8] },
  posterize: { levels: [3, 7] },
  pixelSort: { threshold: [0.34, 0.8], length: [18, 100], amount: [0.5, 1] },
  compression: { quality: [2, 20], amount: [0.4, 1], chroma: [0.2, 1] },
  contrast: { amount: [1.05, 2.6] },
  saturation: { amount: [0.55, 2.2] },
  noise: { amount: [0.06, 0.42] },
  staticNoise: { amount: [0.05, 0.38] },
  grain: { amount: [0.05, 0.4] },
  invert: { amount: [0.15, 1] },
  rgbSplit: { distance: [4, 62] },
  channelRows: { amount: [6, 90] },
  chromatic: { amount: [4, 62] },
  datamosh: { amount: [4, 80], blockSize: [10, 100] },
  photocopy: { contrast: [1.1, 2.7], amount: [0.4, 1], speckle: [0.15, 0.8] },
  swirl: { radius: [0.25, 1.1] },
  wave: { amount: [0.5, 12] },
  hStretch: { amount: [4, 70] },
  vStretch: { amount: [4, 70] },
  hueShift: { angle: [-160, 160], amount: [0.35, 1] },
  duotone: { amount: [0.35, 1] },
  palette: { amount: [0.4, 1] },
  selective: { amount: [0.35, 1] },
  neonBleed: { amount: [0.3, 1] },
  channelSwap: { amount: [0.3, 1] },
  byteCorrupt: { amount: [0.15, 0.7] },
  vignette: { amount: [0.2, 0.9] },
  noiseDisplace: { chroma: [0.2, 1] },
  crt: {
    chroma: [2, 30],
    band: [0.15, 0.8],
    warp: [0.1, 0.7],
    flicker: [0.05, 0.5],
    roll: [0.1, 0.7],
  },
  halftone: { boost: [0.5, 1.6] },
  scratches: { length: [0.2, 1] },
  inkPaper: { paper: [0.5, 0.8], ink: [0.18, 0.42], color: [0.4, 1], dither: [0.2, 0.75] },
  inkBurst: { count: [24, 160], length: [22, 85], opacity: [0.45, 1], thickness: [1.2, 5] },
  inkDrips: { count: [8, 80], length: [20, 85], opacity: [0.45, 1], width: [1.5, 7] },
  pixelStretch: { amount: [10, 80], length: [20, 90], threshold: [0.3, 0.75] },
  rowTear: { amount: [8, 80], thickness: [2, 24] },
  blockMosaic: { size: [4, 50] },
  chromaBloom: { amount: [0.2, 0.9], radius: [4, 40] },
  databend: { amount: [6, 60], step: [0.2, 0.9] },
  sliceShift: { amount: [8, 80], width: [2, 24] },
  bitCrush: { levels: [3, 16], bits: [2, 7] },
  halftoneShift: { size: [3, 14], offset: [2, 14] },
  negativeBands: { amount: [0.3, 1], thickness: [2, 24] },
  staticBands: { amount: [0.2, 0.9], thickness: [2, 24] },
  colorSeparation: { distance: [4, 40] },
  gridWarp: { amount: [6, 60], density: [0.2, 0.85] },
  tapeDropout: { amount: [0.3, 1], smear: [0.2, 0.9] },
  xorNoise: { amount: [0.1, 0.7] },
  slitScan: { count: [4, 40], stretch: [15, 90] },
  dripSmear: { amount: [10, 80], length: [15, 80] },
  blockSort: { threshold: [0.25, 0.75], size: [16, 100], amount: [0.5, 1] },
  tileShuffle: { size: [12, 90], density: [0.25, 1] },
  interlace: { shift: [6, 90], thickness: [1, 8] },
  bandFlip: { thickness: [2, 20] },
  kaleidoscope: { segments: [3, 12] },
  confetti: { size: [8, 70], density: [0.2, 0.75] },
  deadLines: { opacity: [0.45, 1] },
  systemText: { lines: [4, 40], opacity: [0.5, 1] },
  dither: { amount: [0.5, 1] },
  noiseThreshold: { level: [0.32, 0.72], grain: [0.2, 0.85] },
  blowout: { level: [0.3, 0.7], gain: [1.1, 3.2], fringe: [0.05, 0.4] },
  falseColor: { cycle: [0.6, 2.2] },
  edgeGlow: { strength: [0.6, 2.6], amount: [0.35, 1] },
  channelCrush: { red: [2, 8], green: [2, 8], blue: [2, 8] },
};

/** Generic guard rails for normalized params shared by many effects. */
const SAFE_BY_KEY: Record<string, [number, number]> = {
  mix: [0.35, 1],
  opacity: [0.25, 1],
  alpha: [0.25, 1],
  density: [0.15, 0.85],
  chaos: [0.2, 1],
  jitter: [0.1, 1],
  smear: [0.2, 1],
};
const EXTRA_BLENDS: BlendMode[] = ['screen', 'difference', 'overlay', 'add', 'exclusion', 'lighten', 'multiply'];

function pickCategory(rng: () => number, mode: GenMode): EffectCategoryId {
  const all = CATEGORIES.map((c) => c.id);
  if (mode === 'absolute') {
    const heavy: EffectCategoryId[] = ['CORRUPT', 'DISTORT', 'CORRUPT', 'DISTORT', 'RGB', 'TEXTURE', 'COLOR'];
    return heavy[Math.floor(rng() * heavy.length)];
  }
  return all[Math.floor(rng() * all.length)];
}

function pickEffect(rng: () => number, category: EffectCategoryId, used: Map<string, number>): EffectDef {
  const pool = EFFECT_DEFS.filter((e) => e.category === category);
  const filtered = pool.filter((e) => (used.get(e.id) ?? 0) < 2);
  const list = filtered.length ? filtered : pool;
  const total = list.reduce((n, e) => n + (e.weight ?? 1), 0);
  let r = rng() * total;
  for (const e of list) {
    r -= e.weight ?? 1;
    if (r <= 0) return e;
  }
  return list[list.length - 1];
}

function roundParam(pd: Extract<ParamDef, { type: 'range' }>, value: number): number {
  const v = clamp(value, pd.min, pd.max);
  const step = pd.step || 1;
  const rounded = Math.round(v / step) * step;
  return Math.round(rounded * 10000) / 10000;
}

function neonColor(rng: () => number): string {
  const hues = [305, 190, 268, 330, 160, 24, 0, 60];
  const h = hues[Math.floor(rng() * hues.length)] + (rng() * 36 - 18);
  const c = hsvToRgb(h, 0.8 + rng() * 0.2, 0.85 + rng() * 0.15);
  return rgbToHex(c[0], c[1], c[2]);
}

function randomParams(def: EffectDef, rng: () => number, mode: GenMode, intensity: number): Params {
  const out: Params = {};
  const modeBase = mode === 'controlled' ? 0.4 : mode === 'chaotic' ? 0.78 : 1.0;
  const power = clamp(modeBase * (0.35 + 0.65 * intensity), 0.08, 1.15);

  for (const pd of def.params) {
    if (pd.type === 'range') {
      const span = pd.max - pd.min;
      let t: number;
      if (pd.rand === 'full') {
        t = rng();
      } else if (pd.rand === 'low') {
        t = (0.05 + 0.55 * rng()) * power;
      } else if (pd.rand === 'int') {
        t = (0.15 + 0.85 * Math.pow(rng(), 1.4)) * power;
      } else {
        t = (0.14 + 0.86 * Math.pow(rng(), 1.5)) * power;
      }
      const safe = SAFE_RANGES[def.id]?.[pd.key] ?? SAFE_BY_KEY[pd.key];
      const lo = safe ? safe[0] : pd.min;
      const hi = safe ? safe[1] : pd.max;
      out[pd.key] = roundParam(pd, lo + (hi - lo) * clamp(t, 0, 1.05));
    } else if (pd.type === 'toggle') {
      out[pd.key] = rng() < 0.5;
    } else if (pd.type === 'select') {
      const options = pd.options;
      const idx = Math.floor(rng() * options.length);
      out[pd.key] = options[Math.min(options.length - 1, idx)];
    } else if (pd.type === 'color') {
      out[pd.key] = neonColor(rng);
    }
  }
  return out;
}

function clampedSeed(rng: () => number): number {
  return Math.floor(rng() * 0x7fffffff) >>> 0;
}

function buildBaseEffects(rng: () => number, mode: GenMode, intensity: number, locked: EffectInstance[]): EffectInstance[] {
  const out: EffectInstance[] = locked.map((fx) => ({
    ...fx,
    params: { ...fx.params },
  }));

  const range =
    mode === 'controlled'
      ? [4, 8]
      : mode === 'chaotic'
        ? [8, 15]
        : [13, 21];
  const count = Math.round(
    range[0] + (range[1] - range[0]) * (0.35 + 0.65 * intensity) * (0.65 + 0.35 * rng()),
  );

  const quota: EffectCategoryId[] = [];
  if (mode === 'controlled') {
    quota.push('RGB', 'TEXTURE', 'COLOR', 'DISTORT', 'CORRUPT');
  } else if (mode === 'chaotic') {
    quota.push('DISTORT', 'CORRUPT', 'RGB', 'COLOR', 'TEXTURE');
  } else {
    quota.push('CORRUPT', 'DISTORT', 'COLOR', 'CORRUPT', 'DISTORT', 'RGB', 'TEXTURE');
  }

  const used = new Map<string, number>();
  for (let i = 0; i < count; i++) {
    const category = i < quota.length ? quota[i] : pickCategory(rng, mode);
    const def = pickEffect(rng, category, used);
    used.set(def.id, (used.get(def.id) ?? 0) + 1);
    out.push(makeEffect(def.id, randomParams(def, rng, mode, intensity), clampedSeed(rng)));
  }
  return out;
}

function randomExtraLayer(
  rng: () => number,
  mode: GenMode,
  intensity: number,
  index: number,
): Layer {
  const hot = mode === 'absolute';
  const chaotic = mode === 'chaotic';
  const scaleRange = hot ? [0.45, 1.6] : chaotic ? [0.7, 1.25] : [0.85, 1.12];
  const rotRange = hot ? 180 : chaotic ? 18 : 5;
  const offsetRange = hot ? 0.3 : chaotic ? 0.12 : 0.035;
  const rgbRange = hot ? 14 : chaotic ? 8 : 3;
  const fxCount = hot
    ? 2 + Math.floor(rng() * 3)
    : chaotic
      ? 1 + Math.floor(rng() * 3)
      : 1 + Math.floor(rng() * 2);

  const used = new Map<string, number>();
  const effects: EffectInstance[] = [];
  for (let i = 0; i < fxCount; i++) {
    const def = pickEffect(rng, pickCategory(rng, mode), used);
    used.set(def.id, (used.get(def.id) ?? 0) + 1);
    effects.push(makeEffect(def.id, randomParams(def, rng, mode, intensity), clampedSeed(rng)));
  }

  return {
    uid: `rand_layer_${index}`,
    name: LAYER_NAMES[Math.floor(rng() * LAYER_NAMES.length)],
    visible: true,
    opacity: (hot ? 0.35 : 0.3) + rng() * (hot ? 0.55 : 0.45),
    blend: EXTRA_BLENDS[Math.floor(rng() * EXTRA_BLENDS.length)],
    offsetX: (rng() * 2 - 1) * offsetRange,
    offsetY: (rng() * 2 - 1) * offsetRange,
    scale:
      scaleRange[0] + rng() * (scaleRange[1] - scaleRange[0]),
    rotation: (rng() * 2 - 1) * rotRange,
    rgbShift: {
      r: Math.round((rng() * 2 - 1) * rgbRange),
      g: Math.round((rng() * 2 - 1) * rgbRange * 0.5),
      b: Math.round((rng() * 2 - 1) * rgbRange),
    },
    effects,
  };
}

/**
 * Generate a complete random document. Deterministic for a given
 * seed + base document (locked effects are preserved).
 */
export function randomizeDoc(base: Doc, settings: GeneratorSettings, seed: number): Doc {
  const rng = mulberry32(seed >>> 0);
  const mode = settings.mode;
  const intensity = clamp(settings.intensity, 0, 1);

  const locked: EffectInstance[] = [];
  for (const layer of base.layers) {
    for (const fx of layer.effects) {
      if (fx.locked && EFFECTS[fx.type] && locked.length < 10) locked.push(fx);
    }
  }

  const baseLayer: Layer = {
    uid: 'rand_base',
    name: 'BASE',
    visible: true,
    opacity: 1,
    blend: 'normal',
    offsetX: 0,
    offsetY: 0,
    scale: 1,
    rotation: 0,
    rgbShift: {
      r: Math.round((rng() * 2 - 1) * (mode === 'absolute' ? 8 : mode === 'chaotic' ? 5 : 1.5)),
      g: Math.round((rng() * 2 - 1) * 2),
      b: Math.round((rng() * 2 - 1) * (mode === 'absolute' ? 8 : mode === 'chaotic' ? 5 : 1.5)),
    },
    effects: buildBaseEffects(rng, mode, intensity, locked),
  };

  const layers: Layer[] = [baseLayer];
  const extraCount = mode === 'controlled' ? (rng() < 0.35 ? 1 : 0) : mode === 'chaotic' ? 1 + (rng() < 0.5 ? 1 : 0) : 1 + Math.floor(rng() * 3);
  for (let i = 0; i < extraCount; i++) {
    layers.push(randomExtraLayer(rng, mode, intensity, i + 1));
  }

  // stable, readable uids for React keys
  for (const layer of layers) {
    layer.effects = layer.effects.map((fx, i) => ({ ...fx, uid: `fx_${seed.toString(36)}_${layer.uid}_${i}` }));
  }

  return { seed: seed >>> 0, layers };
}

export function randomizeEffectParams(
  type: string,
  mode: GenMode,
  intensity: number,
  seed: number,
): Params {
  const def = EFFECTS[type];
  if (!def) return {};
  return randomParams(def, mulberry32(seed >>> 0), mode, intensity);
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 1000000007);
}
