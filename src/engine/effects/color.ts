import {
  buildPaletteLut,
  clamp,
  clamp255,
  hash2,
  hexToRgb,
  hsvToRgb,
  luma,
  makePalette,
  num,
  smoothstep,
  str,
} from '../pixels';
import type { EffectFn } from '../types';

// Reusable HSV scratch (effects run synchronously in the worker).
const hsvScratch = new Float64Array(3);

/** Read RGB (0..255) into hsvScratch as h(0..360), s(0..1), v(0..1). */
function readHsv(r: number, g: number, b: number): void {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = rn > gn ? (rn > bn ? rn : bn) : gn > bn ? gn : bn;
  const min = rn < gn ? (rn < bn ? rn : bn) : gn < bn ? gn : bn;
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  hsvScratch[0] = h;
  hsvScratch[1] = max === 0 ? 0 : d / max;
  hsvScratch[2] = max;
}

/** Pack an HSV color (s,v 0..1) into a 0xRRGGBB integer, allocation-free. */
function packHsv(h: number, s: number, v: number): number {
  const hh = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hh < 60) {
    r = c;
    g = x;
  } else if (hh < 120) {
    r = x;
    g = c;
  } else if (hh < 180) {
    g = c;
    b = x;
  } else if (hh < 240) {
    g = x;
    b = c;
  } else if (hh < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  const ri = Math.round((r + m) * 255);
  const gi = Math.round((g + m) * 255);
  const bi = Math.round((b + m) * 255);
  return (ri << 16) | (gi << 8) | bi;
}

export const colorEffects: Record<string, EffectFn> = {
  contrast(src, dst, w, h, p) {
    const amount = num(p, 'amount', 1.6);
    const pivot = clamp(num(p, 'pivot', 0.5), 0, 1) * 255;
    const lut = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) lut[i] = clamp255((i - pivot) * amount + pivot);
    const n = w * h * 4;
    for (let o = 0; o < n; o += 4) {
      dst[o] = lut[src[o]];
      dst[o + 1] = lut[src[o + 1]];
      dst[o + 2] = lut[src[o + 2]];
      dst[o + 3] = src[o + 3];
    }
  },

  saturation(src, dst, w, h, p) {
    const amount = num(p, 'amount', 1.4);
    const n = w * h * 4;
    for (let o = 0; o < n; o += 4) {
      const r = src[o];
      const g = src[o + 1];
      const b = src[o + 2];
      const l = luma(r, g, b);
      dst[o] = clamp255(l + (r - l) * amount);
      dst[o + 1] = clamp255(l + (g - l) * amount);
      dst[o + 2] = clamp255(l + (b - l) * amount);
      dst[o + 3] = src[o + 3];
    }
  },

  invert(src, dst, w, h, p) {
    const amount = num(p, 'amount', 1);
    const threshold = clamp(num(p, 'threshold', 0), 0, 1) * 255;
    const n = w * h * 4;
    for (let o = 0; o < n; o += 4) {
      const r = src[o];
      const g = src[o + 1];
      const b = src[o + 2];
      const l = luma(r, g, b);
      const masked = threshold <= 0 ? 1 : l >= threshold ? 1 : 0;
      const t = amount * masked;
      dst[o] = clamp255(r + (255 - r * 2) * t);
      dst[o + 1] = clamp255(g + (255 - g * 2) * t);
      dst[o + 2] = clamp255(b + (255 - b * 2) * t);
      dst[o + 3] = src[o + 3];
    }
  },

  posterize(src, dst, w, h, p, ctx) {
    const levels = Math.max(2, Math.min(12, Math.round(num(p, 'levels', 5))));
    const dither = clamp(num(p, 'dither', 0.2), 0, 1);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const step = 255 / (levels - 1);
    const seed = ctx.seed | 0;
    const n = w * h * 4;
    for (let y = 0; y < h; y++) {
      const row = y * w * 4;
      for (let x = 0; x < w; x++) {
        const o = row + x * 4;
        const noise = (hash2(x, y, seed) - 0.5) * step * dither;
        const rq = Math.round(clamp255(src[o] + noise) / step) * step;
        const gq = Math.round(clamp255(src[o + 1] + noise) / step) * step;
        const bq = Math.round(clamp255(src[o + 2] + noise) / step) * step;
        dst[o] = clamp255(src[o] + (rq - src[o]) * mix);
        dst[o + 1] = clamp255(src[o + 1] + (gq - src[o + 1]) * mix);
        dst[o + 2] = clamp255(src[o + 2] + (bq - src[o + 2]) * mix);
        dst[o + 3] = src[o + 3];
      }
    }
  },

  threshold(src, dst, w, h, p) {
    const level = clamp(num(p, 'level', 0.5), 0, 1) * 255;
    const softness = clamp(num(p, 'softness', 0.05), 0, 0.5);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const [dr, dg, db] = hexToRgb(str(p, 'dark', '#0a0612'));
    const [lr, lg, lb] = hexToRgb(str(p, 'light', '#eafcff'));
    const half = Math.max(0.5, softness * 127.5);
    const lo = level - half;
    const hi = level + half;
    const n = w * h * 4;
    for (let o = 0; o < n; o += 4) {
      const l = luma(src[o], src[o + 1], src[o + 2]);
      const t = smoothstep(lo, hi, l);
      dst[o] = clamp255(src[o] + (dr + (lr - dr) * t - src[o]) * mix);
      dst[o + 1] = clamp255(src[o + 1] + (dg + (lg - dg) * t - src[o + 1]) * mix);
      dst[o + 2] = clamp255(src[o + 2] + (db + (lb - db) * t - src[o + 2]) * mix);
      dst[o + 3] = src[o + 3];
    }
  },

  duotone(src, dst, w, h, p) {
    const amount = clamp(num(p, 'amount', 1), 0, 1);
    const stark = str(p, 'mode', 'luma') === 'stark';
    const [ar, ag, ab] = hexToRgb(str(p, 'a', '#16002b'));
    const [br, bg, bb] = hexToRgb(str(p, 'b', '#45ffe2'));
    const n = w * h * 4;
    for (let o = 0; o < n; o += 4) {
      let t = luma(src[o], src[o + 1], src[o + 2]) / 255;
      if (stark) t = clamp((t - 0.5) * 1.9 + 0.5, 0, 1);
      // keep a hint of the original tonal detail so the two-tone map stays photographic
      const detail = (t - 0.5) * 0.12;
      const tr = clamp(t + detail, 0, 1);
      const r = ar + (br - ar) * tr;
      const g = ag + (bg - ag) * tr;
      const b = ab + (bb - ab) * tr;
      dst[o] = clamp255(src[o] + (r - src[o]) * amount);
      dst[o + 1] = clamp255(src[o + 1] + (g - src[o + 1]) * amount);
      dst[o + 2] = clamp255(src[o + 2] + (b - src[o + 2]) * amount);
      dst[o + 3] = src[o + 3];
    }
  },

  selective(src, dst, w, h, p) {
    const target = num(p, 'hue', 300);
    const range = clamp(num(p, 'range', 0.3), 0.01, 1);
    const shift = num(p, 'shift', 120);
    const satMul = clamp(num(p, 'sat', 1.5), 0, 2);
    const amount = clamp(num(p, 'amount', 0.85), 0, 1);
    const half = range * 180;
    const inner = half * 0.35;
    const n = w * h * 4;
    for (let o = 0; o < n; o += 4) {
      const r = src[o];
      const g = src[o + 1];
      const b = src[o + 2];
      readHsv(r, g, b);
      const hh = hsvScratch[0];
      const ss = hsvScratch[1];
      const vv = hsvScratch[2];
      if (ss < 0.035) {
        dst[o] = r;
        dst[o + 1] = g;
        dst[o + 2] = b;
        dst[o + 3] = src[o + 3];
        continue;
      }
      let dist = Math.abs(hh - target);
      if (dist > 180) dist = 360 - dist;
      const window = 1 - smoothstep(inner, half, dist);
      const mask = window * smoothstep(0.035, 0.16, ss) * amount;
      if (mask <= 0.001) {
        dst[o] = r;
        dst[o + 1] = g;
        dst[o + 2] = b;
        dst[o + 3] = src[o + 3];
        continue;
      }
      const packed = packHsv(hh + shift, clamp(ss * satMul, 0, 1), vv);
      const nr = (packed >> 16) & 255;
      const ng = (packed >> 8) & 255;
      const nb = packed & 255;
      dst[o] = clamp255(r + (nr - r) * mask);
      dst[o + 1] = clamp255(g + (ng - g) * mask);
      dst[o + 2] = clamp255(b + (nb - b) * mask);
      dst[o + 3] = src[o + 3];
    }
  },

  palette(src, dst, w, h, p, ctx) {
    const count = Math.round(num(p, 'count', 4));
    const style = str(p, 'style', 'neon');
    const amount = clamp(num(p, 'amount', 0.9), 0, 1);
    const variation = Math.round(num(p, 'variation', 31));
    const pal = makePalette((ctx.seed | 0) + variation * 7919, style, count);
    const lut = buildPaletteLut(pal);
    const n = w * h * 4;
    for (let o = 0; o < n; o += 4) {
      const li = luma(src[o], src[o + 1], src[o + 2]) | 0;
      const l = li < 0 ? 0 : li > 255 ? 255 : li;
      const i3 = l * 3;
      dst[o] = clamp255(src[o] + (lut[i3] - src[o]) * amount);
      dst[o + 1] = clamp255(src[o + 1] + (lut[i3 + 1] - src[o + 1]) * amount);
      dst[o + 2] = clamp255(src[o + 2] + (lut[i3 + 2] - src[o + 2]) * amount);
      dst[o + 3] = src[o + 3];
    }
  },

  neonBleed(src, dst, w, h, p) {
    const threshold = clamp(num(p, 'threshold', 0.6), 0, 1) * 255;
    const radius = Math.max(1, Math.round(num(p, 'radius', 10)));
    const amount = clamp(num(p, 'amount', 0.7), 0, 1);
    const hue = num(p, 'hue', 300);
    const spread = clamp(num(p, 'spread', 0.5), 0, 1);
    const c0 = hsvToRgb(hue, 0.92, 1);
    const cNeg = hsvToRgb(hue - spread * 45, 0.92, 1);
    const cPos = hsvToRgb(hue + spread * 45, 0.92, 1);
    const samples = 7;
    const vy = Math.max(0, Math.round(spread * 9));
    const span = 1 - threshold / 255;
    const inv = span > 0.001 ? 1 / span : 1;
    // Precompute sample offsets, vertical jitter per row and falloff weights.
    const offX = new Int16Array(samples);
    const offY = new Int16Array(samples);
    const weight = new Float32Array(samples);
    const cr = new Float32Array(samples);
    const cg = new Float32Array(samples);
    const cb = new Float32Array(samples);
    for (let k = 0; k < samples; k++) {
      const t = (k / (samples - 1)) * 2 - 1;
      offX[k] = Math.round(t * radius);
      offY[k] = Math.round(Math.sin(k * 2.399) * vy * (0.35 + 0.65 * Math.abs(t)));
      const fall = 1 - Math.abs(t);
      weight[k] = fall * fall * amount * 0.85;
      const col = t < 0 ? cNeg : t > 0 ? cPos : c0;
      cr[k] = col[0];
      cg[k] = col[1];
      cb[k] = col[2];
    }
    for (let y = 0; y < h; y++) {
      const row = y * w * 4;
      for (let x = 0; x < w; x++) {
        const o = row + x * 4;
        const r = src[o];
        const g = src[o + 1];
        const b = src[o + 2];
        let ar = 0;
        let ag = 0;
        let ab = 0;
        for (let k = 0; k < samples; k++) {
          const sx = x + offX[k];
          if (sx < 0 || sx >= w) continue;
          let sy = y + offY[k];
          if (sy < 0) sy = 0;
          else if (sy >= h) sy = h - 1;
          const si = (sy * w + sx) * 4;
          const l = luma(src[si], src[si + 1], src[si + 2]);
          if (l <= threshold) continue;
          const inten = (l - threshold) * inv;
          const f = inten * weight[k];
          ar += cr[k] * f;
          ag += cg[k] * f;
          ab += cb[k] * f;
        }
        if (ar > 0.01 || ag > 0.01 || ab > 0.01) {
          const nr = ar > 255 ? 255 : ar;
          const ng = ag > 255 ? 255 : ag;
          const nb = ab > 255 ? 255 : ab;
          dst[o] = 255 - ((255 - r) * (255 - nr)) / 255;
          dst[o + 1] = 255 - ((255 - g) * (255 - ng)) / 255;
          dst[o + 2] = 255 - ((255 - b) * (255 - nb)) / 255;
        } else {
          dst[o] = r;
          dst[o + 1] = g;
          dst[o + 2] = b;
        }
        dst[o + 3] = src[o + 3];
      }
    }
  },

  hueShift(src, dst, w, h, p) {
    const angle = num(p, 'angle', 90);
    const amount = clamp(num(p, 'amount', 1), 0, 1);
    const n = w * h * 4;
    for (let o = 0; o < n; o += 4) {
      const r = src[o];
      const g = src[o + 1];
      const b = src[o + 2];
      readHsv(r, g, b);
      const packed = packHsv(hsvScratch[0] + angle, hsvScratch[1], hsvScratch[2]);
      const nr = (packed >> 16) & 255;
      const ng = (packed >> 8) & 255;
      const nb = packed & 255;
      dst[o] = clamp255(r + (nr - r) * amount);
      dst[o + 1] = clamp255(g + (ng - g) * amount);
      dst[o + 2] = clamp255(b + (nb - b) * amount);
      dst[o + 3] = src[o + 3];
    }
  },
};
