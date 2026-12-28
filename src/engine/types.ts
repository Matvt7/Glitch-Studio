export type ParamValue = number | string | boolean;
export type Params = Record<string, ParamValue>;

export interface EffectInstance {
  uid: string;
  type: string;
  enabled: boolean;
  locked: boolean;
  /** stable per-effect randomness seed */
  seed: number;
  params: Params;
}

export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'add'
  | 'overlay'
  | 'difference'
  | 'exclusion'
  | 'lighten'
  | 'darken';

export const BLEND_MODES: BlendMode[] = [
  'normal',
  'multiply',
  'screen',
  'add',
  'overlay',
  'difference',
  'exclusion',
  'lighten',
  'darken',
];

export interface Layer {
  uid: string;
  name: string;
  visible: boolean;
  opacity: number;
  blend: BlendMode;
  /** horizontal offset, fraction of canvas width (-1..1) */
  offsetX: number;
  /** vertical offset, fraction of canvas height (-1..1) */
  offsetY: number;
  /** 0.2..3 */
  scale: number;
  /** degrees */
  rotation: number;
  /** per-channel displacement, percent of canvas width (-20..20) */
  rgbShift: { r: number; g: number; b: number };
  effects: EffectInstance[];
}

export interface Doc {
  layers: Layer[];
  seed: number;
}

export type GenMode = 'controlled' | 'chaotic' | 'absolute';

export interface GeneratorSettings {
  mode: GenMode;
  intensity: number;
}

export type Quality = 'low' | 'medium' | 'high';

export interface SourceImage {
  bitmap: ImageBitmap;
  full: ImageData;
  width: number;
  height: number;
  name: string;
}

// ---- Worker protocol ----
export interface WorkerSourceMsg {
  t: 'source';
  data: ImageData;
}

export interface WorkerRenderMsg {
  t: 'render';
  reqId: number;
  doc: Doc;
  targetW: number;
  targetH: number;
  fullW: number;
  fullH: number;
}

export type ToWorker = WorkerSourceMsg | WorkerRenderMsg;

export type FromWorker =
  | { t: 'ready' }
  | {
      t: 'result';
      reqId: number;
      data: Uint8ClampedArray;
      w: number;
      h: number;
      ms: number;
    }
  | { t: 'progress'; reqId: number; value: number }
  | { t: 'error'; reqId: number; message: string };

// ---- Effect engine ----
export type EffectFn = (
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  w: number,
  h: number,
  p: Params,
  ctx: { rand: () => number; seed: number },
) => void;

// ---- Registry ----
export type EffectCategoryId = 'COLOR' | 'RGB' | 'DISTORT' | 'CORRUPT' | 'TEXTURE';

export type ParamDef =
  | {
      key: string;
      label: string;
      type: 'range';
      min: number;
      max: number;
      step: number;
      default: number;
      /** randomization behaviour. bias = mostly low/mid, full = whole range, low = mostly low, int = integer */
      rand?: 'bias' | 'full' | 'low' | 'int';
      unit?: string;
    }
  | { key: string; label: string; type: 'toggle'; default: boolean }
  | {
      key: string;
      label: string;
      type: 'select';
      options: string[];
      default: string;
      rand?: 'bias' | 'full';
    }
  | { key: string; label: string; type: 'color'; default: string };

export interface EffectDef {
  id: string;
  name: string;
  category: EffectCategoryId;
  hint: string;
  params: ParamDef[];
  /** selection weight for the randomizer (default 1) */
  weight?: number;
}

export interface CategoryDef {
  id: EffectCategoryId;
  name: string;
  code: string;
  color: string;
  hint: string;
}

export interface PresetLayer {
  name: string;
  visible?: boolean;
  opacity?: number;
  blend?: BlendMode;
  offsetX?: number;
  offsetY?: number;
  scale?: number;
  rotation?: number;
  rgbShift?: { r: number; g: number; b: number };
  effects: { type: string; params?: Params; enabled?: boolean }[];
}

export type PresetFamily = 'corrupt' | 'ink' | 'screen' | 'print' | 'color' | 'melt' | 'cut';

export interface PresetDef {
  id: string;
  name: string;
  /** style family used to filter the preset list */
  family?: PresetFamily;
  layers: PresetLayer[];
}

export interface UserPreset {
  id: string;
  name: string;
  createdAt: number;
  layers: PresetLayer[];
}
