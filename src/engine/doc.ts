import { defaultParams, EFFECTS } from './registry';
import type { Doc, EffectInstance, Layer, Params, PresetDef, PresetLayer } from './types';

let counter = 0;

export function uid(prefix = 'x'): string {
  counter += 1;
  const t = Date.now().toString(36);
  return `${prefix}_${t}_${counter.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function createLayer(name = 'Base'): Layer {
  return {
    uid: uid('layer'),
    name,
    visible: true,
    opacity: 1,
    blend: 'normal',
    offsetX: 0,
    offsetY: 0,
    scale: 1,
    rotation: 0,
    rgbShift: { r: 0, g: 0, b: 0 },
    effects: [],
  };
}

export function makeEffect(type: string, params: Params = {}, seed?: number): EffectInstance {
  const def = EFFECTS[type];
  return {
    uid: uid('fx'),
    type,
    enabled: true,
    locked: false,
    seed: seed ?? Math.floor(Math.random() * 0x7fffffff),
    params: def ? { ...defaultParams(def), ...params } : { ...params },
  };
}

export function createDoc(): Doc {
  return {
    seed: Math.floor(Date.now() % 1000000007),
    layers: [createLayer('Base')],
  };
}

export function instantiatePreset(preset: PresetDef, seed: number): Doc {
  const layers: Layer[] = preset.layers.map((pl, i) => {
    const layer = createLayer(pl.name || (i === 0 ? 'Base' : `Layer ${i + 1}`));
    layer.visible = pl.visible ?? true;
    layer.opacity = pl.opacity ?? 1;
    layer.blend = pl.blend ?? 'normal';
    layer.offsetX = pl.offsetX ?? 0;
    layer.offsetY = pl.offsetY ?? 0;
    layer.scale = pl.scale ?? 1;
    layer.rotation = pl.rotation ?? 0;
    layer.rgbShift = pl.rgbShift ?? { r: 0, g: 0, b: 0 };
    layer.effects = pl.effects.map((fx, j) =>
      makeEffect(fx.type, fx.params ?? {}, (seed + i * 7919 + j * 104729) >>> 0),
    );
    return layer;
  });
  for (const pl of preset.layers) {
    const layer = layers[preset.layers.indexOf(pl)];
    pl.effects.forEach((fx, j) => {
      if (fx.enabled === false) layer.effects[j].enabled = false;
    });
  }
  return { seed, layers };
}

export function presetLayersFromDoc(doc: Doc): PresetLayer[] {
  return doc.layers.map((layer) => ({
    name: layer.name,
    visible: layer.visible,
    opacity: layer.opacity,
    blend: layer.blend,
    offsetX: layer.offsetX,
    offsetY: layer.offsetY,
    scale: layer.scale,
    rotation: layer.rotation,
    rgbShift: { ...layer.rgbShift },
    effects: layer.effects.map((fx) => ({
      type: fx.type,
      params: { ...fx.params },
      enabled: fx.enabled,
    })),
  }));
}

export function effectCount(doc: Doc): number {
  return doc.layers.reduce((n, l) => n + l.effects.length, 0);
}
