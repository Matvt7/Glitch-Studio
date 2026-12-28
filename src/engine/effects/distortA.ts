import { clamp, num, sampleBilinear, str } from '../pixels';
import type { EffectFn } from '../types';

/** out = src + (sampled - src) * mix; dst already holds the sampled pixel. */
function blendBack(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  o: number,
  mix: number,
): void {
  if (mix >= 0.999) return;
  if (mix <= 0.001) {
    dst[o] = src[o];
    dst[o + 1] = src[o + 1];
    dst[o + 2] = src[o + 2];
    dst[o + 3] = src[o + 3];
    return;
  }
  dst[o] = src[o] + (dst[o] - src[o]) * mix;
  dst[o + 1] = src[o + 1] + (dst[o + 1] - src[o + 1]) * mix;
  dst[o + 2] = src[o + 2] + (dst[o + 2] - src[o + 2]) * mix;
  dst[o + 3] = src[o + 3] + (dst[o + 3] - src[o + 3]) * mix;
}

export const distortAEffects: Record<string, EffectFn> = {
  wave(src, dst, w, h, p) {
    const amount = clamp(num(p, 'amount', 3), 0, 20) / 100;
    const freq = clamp(num(p, 'frequency', 6), 0.5, 30);
    const phase = (num(p, 'phase', 0) * Math.PI) / 180;
    const axis = str(p, 'axis', 'h');
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const ampX = amount * w;
    const ampY = amount * h;
    const k = Math.PI * 2 * freq;
    const hh = Math.max(1, h);
    const ww = Math.max(1, w);

    for (let y = 0; y < h; y++) {
      const v = y / hh;
      for (let x = 0; x < w; x++) {
        const u = x / ww;
        const o = (y * w + x) * 4;
        let sx = x;
        let sy = y;
        if (axis !== 'v') sx = x + Math.sin(v * k + phase) * ampX;
        if (axis !== 'h') sy = y + Math.sin(u * k * 0.93 + phase * 1.31 + 1.7) * ampY;
        if (sx === x && sy === y) {
          dst[o] = src[o];
          dst[o + 1] = src[o + 1];
          dst[o + 2] = src[o + 2];
          dst[o + 3] = src[o + 3];
          continue;
        }
        sampleBilinear(src, w, h, sx, sy, dst, o);
        blendBack(src, dst, o, mix);
      }
    }
  },

  hStretch(src, dst, w, h, p, ctx) {
    const amount = clamp(num(p, 'amount', 25), 0, 100) / 100;
    const bands = clamp(Math.round(num(p, 'bands', 5)), 1, 40);
    const jitter = clamp(num(p, 'jitter', 0.35), 0, 1);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const bandH = h / bands;
    const cx = w / 2;
    const scales = new Float32Array(bands);
    for (let b = 0; b < bands; b++) {
      const dir = ctx.rand() * 2 - 1;
      const strength = (0.35 + jitter * 0.65) * dir;
      let s = 1 + amount * strength;
      if (Math.abs(s) < 0.15) s = s < 0 ? -0.15 : 0.15;
      scales[b] = s;
    }
    for (let y = 0; y < h; y++) {
      const b = clamp(Math.floor(y / bandH), 0, bands - 1);
      const s = scales[b];
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const sx = cx + (x - cx) / s;
        sampleBilinear(src, w, h, sx, y, dst, o);
        blendBack(src, dst, o, mix);
      }
    }
  },

  vStretch(src, dst, w, h, p, ctx) {
    const amount = clamp(num(p, 'amount', 25), 0, 100) / 100;
    const bands = clamp(Math.round(num(p, 'bands', 5)), 1, 40);
    const jitter = clamp(num(p, 'jitter', 0.35), 0, 1);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const bandW = w / bands;
    const cy = h / 2;
    const scales = new Float32Array(bands);
    for (let b = 0; b < bands; b++) {
      const dir = ctx.rand() * 2 - 1;
      const strength = (0.35 + jitter * 0.65) * dir;
      let s = 1 + amount * strength;
      if (Math.abs(s) < 0.15) s = s < 0 ? -0.15 : 0.15;
      scales[b] = s;
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const b = clamp(Math.floor(x / bandW), 0, bands - 1);
        const s = scales[b];
        const o = (y * w + x) * 4;
        const sy = cy + (y - cy) / s;
        sampleBilinear(src, w, h, x, sy, dst, o);
        blendBack(src, dst, o, mix);
      }
    }
  },

  tear(src, dst, w, h, p, ctx) {
    dst.set(src);
    const count = clamp(Math.round(num(p, 'count', 16)), 1, 80);
    const thickness = clamp(num(p, 'thickness', 5), 1, 25);
    const offsetPct = clamp(num(p, 'offset', 16), 0, 50) / 100;
    const chaos = clamp(num(p, 'chaos', 0.6), 0, 1);
    const axis = str(p, 'axis', 'h');
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const across = axis === 'h' ? h : w;
    const along = axis === 'h' ? w : h;
    const sliceTh = Math.max(1, Math.round((thickness / 100) * across * 1.5));
    const maxShift = offsetPct * along;

    for (let i = 0; i < count; i++) {
      const start = Math.floor(ctx.rand() * Math.max(1, across));
      const size = Math.max(1, Math.min(sliceTh, across - start));
      const sign = ctx.rand() < 0.5 ? -1 : 1;
      const mag = (1 - chaos) + chaos * ctx.rand();
      const disp = Math.round(sign * maxShift * mag);
      if (disp === 0) continue;

      for (let a = start; a < start + size; a++) {
        if (axis === 'h') {
          const row = a * w;
          for (let x = 0; x < w; x++) {
            const so = (row + clamp(x + disp, 0, w - 1)) * 4;
            const o = (row + x) * 4;
            if (mix >= 0.999) {
              dst[o] = src[so];
              dst[o + 1] = src[so + 1];
              dst[o + 2] = src[so + 2];
              dst[o + 3] = src[so + 3];
            } else {
              dst[o] = src[o] + (src[so] - src[o]) * mix;
              dst[o + 1] = src[o + 1] + (src[so + 1] - src[o + 1]) * mix;
              dst[o + 2] = src[o + 2] + (src[so + 2] - src[o + 2]) * mix;
              dst[o + 3] = src[o + 3] + (src[so + 3] - src[o + 3]) * mix;
            }
          }
        } else {
          for (let y = 0; y < h; y++) {
            const so = (y * w + clamp(a + disp, 0, w - 1)) * 4;
            const o = (y * w + a) * 4;
            if (mix >= 0.999) {
              dst[o] = src[so];
              dst[o + 1] = src[so + 1];
              dst[o + 2] = src[so + 2];
              dst[o + 3] = src[so + 3];
            } else {
              dst[o] = src[o] + (src[so] - src[o]) * mix;
              dst[o + 1] = src[o + 1] + (src[so + 1] - src[o + 1]) * mix;
              dst[o + 2] = src[o + 2] + (src[so + 2] - src[o + 2]) * mix;
              dst[o + 3] = src[o + 3] + (src[so + 3] - src[o + 3]) * mix;
            }
          }
        }
      }
    }
  },

  shear(src, dst, w, h, p) {
    const amount = clamp(num(p, 'amount', 15), -80, 80) / 100;
    const axis = str(p, 'axis', 'x');
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const spanX = amount * w;
    const spanY = amount * h;
    const denomX = Math.max(1, w - 1);
    const denomY = Math.max(1, h - 1);

    for (let y = 0; y < h; y++) {
      const ny = y / denomY - 0.5;
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const nx = x / denomX - 0.5;
        const sx = axis === 'x' ? x - ny * spanX : x;
        const sy = axis === 'y' ? y - nx * spanY : y;
        if (sx === x && sy === y) {
          dst[o] = src[o];
          dst[o + 1] = src[o + 1];
          dst[o + 2] = src[o + 2];
          dst[o + 3] = src[o + 3];
          continue;
        }
        sampleBilinear(src, w, h, sx, sy, dst, o);
        blendBack(src, dst, o, mix);
      }
    }
  },

  mirror(src, dst, w, h, p) {
    const split = clamp(num(p, 'split', 0.5), 0.02, 0.98);
    const mode = str(p, 'mode', 'mirror');
    const axis = str(p, 'axis', 'h');
    const mix = clamp(num(p, 'mix', 1), 0, 1);

    if (axis === 'h') {
      const seam = split * w;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const o = (y * w + x) * 4;
          if (x < seam) {
            dst[o] = src[o];
            dst[o + 1] = src[o + 1];
            dst[o + 2] = src[o + 2];
            dst[o + 3] = src[o + 3];
            continue;
          }
          const sx = mode === 'flip' ? seam + (w - 1 - x) : 2 * seam - x - 1;
          sampleBilinear(src, w, h, sx, y, dst, o);
          blendBack(src, dst, o, mix);
        }
      }
    } else {
      const seam = split * h;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const o = (y * w + x) * 4;
          if (y < seam) {
            dst[o] = src[o];
            dst[o + 1] = src[o + 1];
            dst[o + 2] = src[o + 2];
            dst[o + 3] = src[o + 3];
            continue;
          }
          const sy = mode === 'flip' ? seam + (h - 1 - y) : 2 * seam - y - 1;
          sampleBilinear(src, w, h, x, sy, dst, o);
          blendBack(src, dst, o, mix);
        }
      }
    }
  },

  radialBlur(src, dst, w, h, p) {
    const maxShift = clamp(num(p, 'amount', 10), 0, 60);
    const samples = clamp(Math.round(num(p, 'samples', 8)), 3, 32);
    const cx = clamp(num(p, 'centerX', 0.5), 0, 1) * w;
    const cy = clamp(num(p, 'centerY', 0.5), 0, 1) * h;
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const tmp = new Uint8ClampedArray(4);
    const inv = 1 / samples;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 1 || maxShift < 0.05) {
          dst[o] = src[o];
          dst[o + 1] = src[o + 1];
          dst[o + 2] = src[o + 2];
          dst[o + 3] = src[o + 3];
          continue;
        }
        const ux = dx / dist;
        const uy = dy / dist;
        let ar = 0;
        let ag = 0;
        let ab = 0;
        let aa = 0;
        for (let s = 0; s < samples; s++) {
          const t = s / (samples - 1);
          sampleBilinear(src, w, h, x - ux * maxShift * t, y - uy * maxShift * t, tmp, 0);
          ar += tmp[0];
          ag += tmp[1];
          ab += tmp[2];
          aa += tmp[3];
        }
        dst[o] = ar * inv;
        dst[o + 1] = ag * inv;
        dst[o + 2] = ab * inv;
        dst[o + 3] = aa * inv;
        blendBack(src, dst, o, mix);
      }
    }
  },
};
