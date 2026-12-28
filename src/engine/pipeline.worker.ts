import { effectFns } from './effects';
import { mulberry32, sampleBilinear } from './pixels';
import type { Doc, FromWorker, Layer, ToWorker } from './types';

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
  postMessage: (msg: FromWorker | { t: 'ready' }, transfer?: Transferable[]) => void;
};

let source: ImageData | null = null;
const baseCache = new Map<string, Uint8ClampedArray>();
const CACHE_LIMIT = 4;

function resizeSource(img: ImageData, W: number, H: number): Uint8ClampedArray {
  const key = `${W}x${H}`;
  const hit = baseCache.get(key);
  if (hit) return hit;

  const out = new Uint8ClampedArray(W * H * 4);
  const sw = img.width;
  const sh = img.height;
  if (sw === W && sh === H) {
    out.set(img.data);
  } else {
    const tmp = new Uint8ClampedArray(4);
    const sxScale = sw / W;
    const syScale = sh / H;
    for (let y = 0; y < H; y++) {
      const sy = (y + 0.5) * syScale - 0.5;
      for (let x = 0; x < W; x++) {
        const sx = (x + 0.5) * sxScale - 0.5;
        sampleBilinear(img.data, sw, sh, sx, sy, tmp, 0);
        const o = (y * W + x) * 4;
        out[o] = tmp[0];
        out[o + 1] = tmp[1];
        out[o + 2] = tmp[2];
        out[o + 3] = tmp[3];
      }
    }
  }

  if (baseCache.size >= CACHE_LIMIT) {
    const first = baseCache.keys().next().value;
    if (first) baseCache.delete(first);
  }
  baseCache.set(key, out);
  return out;
}

function seedOf(docSeed: number, effectSeed: number): number {
  return ((docSeed | 0) ^ (effectSeed | 0)) >>> 0;
}

const BLEND_INDEX: Record<string, number> = {
  normal: 0,
  multiply: 1,
  screen: 2,
  add: 3,
  overlay: 4,
  difference: 5,
  exclusion: 6,
  lighten: 7,
  darken: 8,
};

function blendChannel(mode: number, b: number, s: number): number {
  switch (mode) {
    case 1:
      return b * s;
    case 2:
      return 1 - (1 - b) * (1 - s);
    case 3:
      return Math.min(1, b + s);
    case 4:
      return b < 0.5 ? 2 * b * s : 1 - 2 * (1 - b) * (1 - s);
    case 5:
      return Math.abs(b - s);
    case 6:
      return b + s - 2 * b * s;
    case 7:
      return Math.max(b, s);
    case 8:
      return Math.min(b, s);
    default:
      return s;
  }
}

function prepareLayer(layer: Layer, base: Uint8ClampedArray, W: number, H: number, out: Uint8ClampedArray): void {
  const shiftR = (layer.rgbShift?.r ?? 0) / 100 * W;
  const shiftG = (layer.rgbShift?.g ?? 0) / 100 * W;
  const shiftB = (layer.rgbShift?.b ?? 0) / 100 * W;
  const identity =
    layer.scale === 1 &&
    layer.rotation === 0 &&
    (layer.offsetX ?? 0) === 0 &&
    (layer.offsetY ?? 0) === 0 &&
    shiftR === 0 &&
    shiftG === 0 &&
    shiftB === 0;

  if (identity) {
    out.set(base);
    return;
  }

  out.fill(0);
  const rad = ((layer.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const cx = W / 2 + (layer.offsetX ?? 0) * W;
  const cy = H / 2 + (layer.offsetY ?? 0) * H;
  const inv = 1 / Math.max(0.05, layer.scale ?? 1);
  const tmp = new Uint8ClampedArray(4);
  const rShiftY = (layer.rgbShift?.r ?? 0) / 100 * H * 0.35;
  const gShiftY = (layer.rgbShift?.g ?? 0) / 100 * H * 0.35;
  const bShiftY = (layer.rgbShift?.b ?? 0) / 100 * H * 0.35;

  for (let y = 0; y < H; y++) {
    const dy = y - cy;
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4;
      const dx = x - cx;

      // G plane determines coverage / alpha
      const gdx = dx + shiftG;
      const gdy = dy + gShiftY;
      const u = (gdx * cos + gdy * sin) * inv + W / 2;
      const v = (-gdx * sin + gdy * cos) * inv + H / 2;
      if (u < -0.5 || v < -0.5 || u > W - 0.5 || v > H - 0.5) continue;

      sampleBilinear(base, W, H, u, v, tmp, 0, true);
      out[o + 1] = tmp[1];
      out[o + 3] = tmp[3];

      const rdx = dx + shiftR;
      const rdy = dy + rShiftY;
      sampleBilinear(
        base,
        W,
        H,
        (rdx * cos + rdy * sin) * inv + W / 2,
        (-rdx * sin + rdy * cos) * inv + H / 2,
        tmp,
        0,
        true,
      );
      out[o] = tmp[0];

      const bdx = dx + shiftB;
      const bdy = dy + bShiftY;
      sampleBilinear(
        base,
        W,
        H,
        (bdx * cos + bdy * sin) * inv + W / 2,
        (-bdx * sin + bdy * cos) * inv + H / 2,
        tmp,
        0,
        true,
      );
      out[o + 2] = tmp[2];
    }
  }
}

function composite(
  acc: Uint8ClampedArray,
  src: Uint8ClampedArray,
  modeName: string,
  opacity: number,
  n: number,
): void {
  const mode = BLEND_INDEX[modeName] ?? 0;
  const op = Math.max(0, Math.min(1, opacity));
  if (op <= 0) return;

  if (mode === 0) {
    for (let i = 0; i < n; i += 4) {
      const sa = (src[i + 3] / 255) * op;
      if (sa <= 0) continue;
      const ia = 1 - sa;
      acc[i] = src[i] * sa + acc[i] * ia;
      acc[i + 1] = src[i + 1] * sa + acc[i + 1] * ia;
      acc[i + 2] = src[i + 2] * sa + acc[i + 2] * ia;
      const da = acc[i + 3] / 255;
      acc[i + 3] = (sa + da * (1 - sa)) * 255;
    }
    return;
  }

  for (let i = 0; i < n; i += 4) {
    const sa = (src[i + 3] / 255) * op;
    if (sa <= 0) continue;
    const ia = 1 - sa;
    const d0 = acc[i] / 255;
    const d1 = acc[i + 1] / 255;
    const d2 = acc[i + 2] / 255;
    const b0 = blendChannel(mode, d0, src[i] / 255);
    const b1 = blendChannel(mode, d1, src[i + 1] / 255);
    const b2 = blendChannel(mode, d2, src[i + 2] / 255);
    acc[i] = (d0 * ia + b0 * sa) * 255;
    acc[i + 1] = (d1 * ia + b1 * sa) * 255;
    acc[i + 2] = (d2 * ia + b2 * sa) * 255;
    const da = acc[i + 3] / 255;
    acc[i + 3] = (sa + da * (1 - sa)) * 255;
  }
}

function render(doc: Doc, W: number, H: number, reqId: number): Uint8ClampedArray {
  const base = resizeSource(source as ImageData, W, H);
  const n = W * H * 4;
  const acc = new Uint8ClampedArray(n);
  let bufA = new Uint8ClampedArray(n);
  let bufB = new Uint8ClampedArray(n);
  const totalLayers = Math.max(1, doc.layers.filter((l) => l.visible).length);
  let layerDone = 0;

  for (const layer of doc.layers) {
    if (!layer.visible) continue;
    prepareLayer(layer, base, W, H, bufA);

    let current = bufA;
    let spare = bufB;
    for (const fx of layer.effects) {
      if (!fx.enabled) continue;
      const fn = effectFns[fx.type];
      if (!fn) continue;
      const seed = seedOf(doc.seed, fx.seed);
      fn(current, spare, W, H, fx.params, { rand: mulberry32(seed), seed });
      const t = current;
      current = spare;
      spare = t;
    }

    composite(acc, current, layer.blend, layer.opacity, n);

    layerDone++;
    scope.postMessage({ t: 'progress', reqId, value: layerDone / totalLayers });
  }

  return acc;
}

scope.onmessage = (e: MessageEvent<ToWorker>) => {
  const msg = e.data;
  if (msg.t === 'source') {
    source = msg.data;
    baseCache.clear();
    scope.postMessage({ t: 'ready' });
    return;
  }
  if (msg.t === 'render') {
    if (!source) {
      scope.postMessage({ t: 'error', reqId: msg.reqId, message: 'No source image loaded' });
      return;
    }
    const t0 = performance.now();
    try {
      const out = render(msg.doc, msg.targetW, msg.targetH, msg.reqId);
      const ms = performance.now() - t0;
      scope.postMessage(
        { t: 'result', reqId: msg.reqId, data: out, w: msg.targetW, h: msg.targetH, ms },
        [out.buffer],
      );
    } catch (err) {
      scope.postMessage({
        t: 'error',
        reqId: msg.reqId,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }
};

scope.postMessage({ t: 'ready' });
