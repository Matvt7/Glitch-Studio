import {
  clamp,
  clamp255,
  fbm2,
  num,
  str,
  sampleBilinear,
} from '../pixels';
import type { EffectFn } from '../types';

/** blend the completed dst back toward src by `mix` (0 = src, 1 = dst) */
function blendToSrc(src: Uint8ClampedArray, dst: Uint8ClampedArray, mix: number): void {
  if (mix >= 0.999) return;
  if (mix <= 0.001) {
    dst.set(src);
    return;
  }
  for (let i = 0; i < dst.length; i += 4) {
    dst[i] = src[i] + (dst[i] - src[i]) * mix;
    dst[i + 1] = src[i + 1] + (dst[i + 1] - src[i + 1]) * mix;
    dst[i + 2] = src[i + 2] + (dst[i + 2] - src[i + 2]) * mix;
    dst[i + 3] = src[i + 3] + (dst[i + 3] - src[i + 3]) * mix;
  }
}

/** bilinear lookup on a reduced-resolution scalar field */
function fieldAt(
  field: Float32Array,
  gw: number,
  gh: number,
  x: number,
  y: number,
): number {
  const fx = x < 0 ? 0 : x > gw - 1 ? gw - 1 : x;
  const fy = y < 0 ? 0 : y > gh - 1 ? gh - 1 : y;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = x0 + 1 < gw ? x0 + 1 : x0;
  const y1 = y0 + 1 < gh ? y0 + 1 : y0;
  const tx = fx - x0;
  const ty = fy - y0;
  const a = field[y0 * gw + x0];
  const b = field[y0 * gw + x1];
  const c = field[y1 * gw + x0];
  const d = field[y1 * gw + x1];
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
}

export const distortBEffects: Record<string, EffectFn> = {
  blockShift(src, dst, w, h, p, ctx) {
    const size = clamp(Math.round(num(p, 'size', 40)), 1, 512);
    const amount = Math.max(0, num(p, 'amount', 18));
    const density = clamp(num(p, 'density', 0.4), 0, 1);
    const mode = str(p, 'mode', 'shift');
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    dst.set(src);

    const cols = Math.ceil(w / size);
    const rows = Math.ceil(h / size);
    const op = mode === 'smear' ? 1 : mode === 'double' ? 2 : 0;

    for (let by = 0; by < rows; by++) {
      const y0 = by * size;
      const bh = Math.min(size, h - y0);
      for (let bx = 0; bx < cols; bx++) {
        if (ctx.rand() > density) continue;
        const x0 = bx * size;
        const bw = Math.min(size, w - x0);

        if (op === 0) {
          // hard-shifted block, pixel coordinates are wrapped/clamped
          const dx = (ctx.rand() * 2 - 1) * amount;
          const dy = (ctx.rand() * 2 - 1) * amount;
          const offX = Math.round(dx);
          const offY = Math.round(dy);
          for (let y = y0; y < y0 + bh; y++) {
            const sy = clamp(y + offY, 0, h - 1);
            for (let x = x0; x < x0 + bw; x++) {
              const sx = clamp(x + offX, 0, w - 1);
              const di = (y * w + x) * 4;
              const si = (sy * w + sx) * 4;
              dst[di] = src[si];
              dst[di + 1] = src[si + 1];
              dst[di + 2] = src[si + 2];
            }
          }
        } else if (op === 1) {
          // horizontal smear: stretch the block content outward
          const k = 0.25 + ctx.rand() * 1.55;
          const sign = ctx.rand() < 0.5 ? -1 : 1;
          const drift = Math.round((ctx.rand() * 2 - 1) * amount * 0.25);
          const midX = x0 + bw * 0.5;
          for (let y = y0; y < y0 + bh; y++) {
            const sy = clamp(y + Math.round((ctx.rand() * 2 - 1) * amount * 0.2), 0, h - 1);
            for (let x = x0; x < x0 + bw; x++) {
              const local = (x - midX) * (1 + k) * sign;
              const sx = clamp(Math.round(midX + local + drift), 0, w - 1);
              const di = (y * w + x) * 4;
              const si = (sy * w + sx) * 4;
              dst[di] = src[si];
              dst[di + 1] = src[si + 1];
              dst[di + 2] = src[si + 2];
            }
          }
        } else {
          // ghost / double exposure: original + shifted copy
          const dx = (ctx.rand() * 2 - 1) * amount;
          const dy = (ctx.rand() * 2 - 1) * amount;
          const offX = Math.round(dx);
          const offY = Math.round(dy);
          const gain = 0.55 + ctx.rand() * 0.55;
          for (let y = y0; y < y0 + bh; y++) {
            const sy = clamp(y + offY, 0, h - 1);
            for (let x = x0; x < x0 + bw; x++) {
              const sx = clamp(x + offX, 0, w - 1);
              const di = (y * w + x) * 4;
              const si = (sy * w + sx) * 4;
              dst[di] = clamp255(src[di] * 0.9 + src[si] * gain);
              dst[di + 1] = clamp255(src[di + 1] * 0.9 + src[si + 1] * gain);
              dst[di + 2] = clamp255(src[di + 2] * 0.9 + src[si + 2] * gain);
            }
          }
        }
      }
    }
    blendToSrc(src, dst, mix);
  },

  pixelate(src, dst, w, h, p) {
    const size = clamp(Math.round(num(p, 'size', 8)), 1, 256);
    const mix = clamp(num(p, 'mix', 1), 0, 1);

    for (let by = 0; by < h; by += size) {
      const yEnd = Math.min(h, by + size);
      for (let bx = 0; bx < w; bx += size) {
        const xEnd = Math.min(w, bx + size);
        let r = 0;
        let g = 0;
        let b = 0;
        let a = 0;
        let n = 0;
        for (let y = by; y < yEnd; y++) {
          let i = (y * w + bx) * 4;
          for (let x = bx; x < xEnd; x++, i += 4) {
            r += src[i];
            g += src[i + 1];
            b += src[i + 2];
            a += src[i + 3];
            n++;
          }
        }
        const inv = 1 / n;
        const rv = r * inv;
        const gv = g * inv;
        const bv = b * inv;
        const av = a * inv;
        for (let y = by; y < yEnd; y++) {
          let i = (y * w + bx) * 4;
          for (let x = bx; x < xEnd; x++, i += 4) {
            if (mix >= 0.999) {
              dst[i] = rv;
              dst[i + 1] = gv;
              dst[i + 2] = bv;
              dst[i + 3] = av;
            } else {
              dst[i] = src[i] + (rv - src[i]) * mix;
              dst[i + 1] = src[i + 1] + (gv - src[i + 1]) * mix;
              dst[i + 2] = src[i + 2] + (bv - src[i + 2]) * mix;
              dst[i + 3] = src[i + 3] + (av - src[i + 3]) * mix;
            }
          }
        }
      }
    }
  },

  swirl(src, dst, w, h, p) {
    const amount = num(p, 'amount', 1.2) * Math.PI;
    const radius = Math.max(0.01, num(p, 'radius', 0.6));
    const cx = num(p, 'centerX', 0.5) * w;
    const cy = num(p, 'centerY', 0.5) * h;
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const maxDim = Math.max(w, h);
    const R = radius * maxDim;
    const R2 = R * R;
    const tmp = new Uint8ClampedArray(4);

    for (let y = 0; y < h; y++) {
      const dy = y - cy;
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const dx = x - cx;
        const d2 = dx * dx + dy * dy;
        if (d2 < R2 && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const t = 1 - d / R;
          const ang = amount * t * t;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const sx = cx + dx * ca - dy * sa;
          const sy = cy + dx * sa + dy * ca;
          sampleBilinear(src, w, h, sx, sy, tmp, 0);
          dst[o] = src[o] + (tmp[0] - src[o]) * mix;
          dst[o + 1] = src[o + 1] + (tmp[1] - src[o + 1]) * mix;
          dst[o + 2] = src[o + 2] + (tmp[2] - src[o + 2]) * mix;
          dst[o + 3] = src[o + 3] + (tmp[3] - src[o + 3]) * mix;
        } else {
          dst[o] = src[o];
          dst[o + 1] = src[o + 1];
          dst[o + 2] = src[o + 2];
          dst[o + 3] = src[o + 3];
        }
      }
    }
  },

  ripple(src, dst, w, h, p) {
    const amount = num(p, 'amount', 5);
    const frequency = Math.max(0.1, num(p, 'frequency', 8));
    const cx = num(p, 'centerX', 0.5) * w;
    const cy = num(p, 'centerY', 0.5) * h;
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const maxDim = Math.max(w, h);
    const k = ((Math.PI * 2) / maxDim) * frequency;
    const tmp = new Uint8ClampedArray(4);

    for (let y = 0; y < h; y++) {
      const dy = y - cy;
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const dx = x - cx;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 0.001) {
          const off = Math.sin(dist * k) * amount;
          const sx = x + (dx / dist) * off;
          const sy = y + (dy / dist) * off;
          if (sampleBilinear(src, w, h, sx, sy, tmp, 0, true)) {
            dst[o] = src[o] + (tmp[0] - src[o]) * mix;
            dst[o + 1] = src[o + 1] + (tmp[1] - src[o + 1]) * mix;
            dst[o + 2] = src[o + 2] + (tmp[2] - src[o + 2]) * mix;
            dst[o + 3] = src[o + 3] + (tmp[3] - src[o + 3]) * mix;
          } else {
            dst[o] = src[o];
            dst[o + 1] = src[o + 1];
            dst[o + 2] = src[o + 2];
            dst[o + 3] = src[o + 3];
          }
        } else {
          dst[o] = src[o];
          dst[o + 1] = src[o + 1];
          dst[o + 2] = src[o + 2];
          dst[o + 3] = src[o + 3];
        }
      }
    }
  },

  noiseDisplace(src, dst, w, h, p, ctx) {
    const amount = Math.max(0, num(p, 'amount', 20));
    const scale = Math.max(2, num(p, 'scale', 100));
    const detail = clamp(Math.round(num(p, 'detail', 2)), 1, 4);
    const chroma = clamp(num(p, 'chroma', 0), 0, 1);
    const mix = clamp(num(p, 'mix', 1), 0, 1);

    // Build the warp field at a reduced resolution, then bilinearly sample it.
    const step = clamp(Math.round(scale / 16), 1, 8);
    const gw = Math.ceil(w / step) + 2;
    const gh = Math.ceil(h / step) + 2;
    const fx = new Float32Array(gw * gh);
    const fy = new Float32Array(gw * gh);
    for (let gy = 0; gy < gh; gy++) {
      for (let gx = 0; gx < gw; gx++) {
        const nx = (gx * step) / scale;
        const ny = (gy * step) / scale;
        fx[gy * gw + gx] = (fbm2(nx + 13.1, ny - 7.7, ctx.seed, detail) - 0.5) * 2;
        fy[gy * gw + gx] = (fbm2(nx - 31.4, ny + 19.2, ctx.seed + 977, detail) - 0.5) * 2;
      }
    }
    let cxField: Float32Array | null = null;
    let cyField: Float32Array | null = null;
    let bxField: Float32Array | null = null;
    let byField: Float32Array | null = null;
    if (chroma > 0.001) {
      cxField = new Float32Array(gw * gh);
      cyField = new Float32Array(gw * gh);
      bxField = new Float32Array(gw * gh);
      byField = new Float32Array(gw * gh);
      for (let gy = 0; gy < gh; gy++) {
        for (let gx = 0; gx < gw; gx++) {
          const nx = (gx * step) / scale;
          const ny = (gy * step) / scale;
          cxField[gy * gw + gx] = (fbm2(nx + 71.3, ny + 5.9, ctx.seed + 211, detail) - 0.5) * 2;
          cyField[gy * gw + gx] = (fbm2(nx - 3.3, ny + 43.4, ctx.seed + 401, detail) - 0.5) * 2;
          bxField[gy * gw + gx] = (fbm2(nx + 91.7, ny - 55.1, ctx.seed + 617, detail) - 0.5) * 2;
          byField[gy * gw + gx] = (fbm2(nx - 9.9, ny + 27.6, ctx.seed + 821, detail) - 0.5) * 2;
        }
      }
    }

    const tmp = new Uint8ClampedArray(4);
    const invStep = 1 / step;

    for (let y = 0; y < h; y++) {
      const gy = y * invStep;
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const gx = x * invStep;
        const dx = fieldAt(fx, gw, gh, gx, gy) * amount;
        const dy = fieldAt(fy, gw, gh, gx, gy) * amount;

        if (chroma <= 0.001) {
          if (sampleBilinear(src, w, h, x + dx, y + dy, tmp, 0, true)) {
            dst[o] = src[o] + (tmp[0] - src[o]) * mix;
            dst[o + 1] = src[o + 1] + (tmp[1] - src[o + 1]) * mix;
            dst[o + 2] = src[o + 2] + (tmp[2] - src[o + 2]) * mix;
            dst[o + 3] = src[o + 3] + (tmp[3] - src[o + 3]) * mix;
          } else {
            dst[o] = src[o];
            dst[o + 1] = src[o + 1];
            dst[o + 2] = src[o + 2];
            dst[o + 3] = src[o + 3];
          }
        } else {
          // per-channel sampling for chromatic tearing
          const dxr = dx + (cxField ? fieldAt(cxField, gw, gh, gx, gy) : 0) * amount * chroma;
          const dyr = dy + (cyField ? fieldAt(cyField, gw, gh, gx, gy) : 0) * amount * chroma;
          const dxb = dx + (bxField ? fieldAt(bxField, gw, gh, gx, gy) : 0) * amount * chroma;
          const dyb = dy + (byField ? fieldAt(byField, gw, gh, gx, gy) : 0) * amount * chroma;

          let rv = src[o];
          let bv = src[o + 2];
          const sampledG = sampleBilinear(src, w, h, x + dx, y + dy, tmp, 0, true);
          const gv = sampledG ? tmp[1] : src[o + 1];
          const ga = sampledG ? tmp[3] : src[o + 3];
          if (sampleBilinear(src, w, h, x + dxr, y + dyr, tmp, 0, true)) rv = tmp[0];
          if (sampleBilinear(src, w, h, x + dxb, y + dyb, tmp, 0, true)) bv = tmp[2];

          dst[o] = src[o] + (rv - src[o]) * mix;
          dst[o + 1] = src[o + 1] + (gv - src[o + 1]) * mix;
          dst[o + 2] = src[o + 2] + (bv - src[o + 2]) * mix;
          dst[o + 3] = src[o + 3] + (ga - src[o + 3]) * mix;
        }
      }
    }
  },

  fragment(src, dst, w, h, p, ctx) {
    const tiles = clamp(Math.round(num(p, 'tiles', 8)), 1, 200);
    const dispersion = clamp(num(p, 'dispersion', 25), 0, 200) / 100;
    const scale = clamp(num(p, 'scale', 0.55), 0.02, 1);
    const alpha = clamp(num(p, 'alpha', 0.9), 0, 1);
    dst.set(src);

    const tw = Math.max(2, Math.min(w, Math.round(w * scale)));
    const th = Math.max(2, Math.min(h, Math.round(h * scale)));
    const spanX = Math.max(0, Math.round(w * dispersion));
    const spanY = Math.max(0, Math.round(h * dispersion));

    for (let t = 0; t < tiles; t++) {
      const sx0 = Math.floor(ctx.rand() * Math.max(1, w - tw));
      const sy0 = Math.floor(ctx.rand() * Math.max(1, h - th));
      const dx0 = Math.floor(ctx.rand() * Math.max(1, w - tw) + (ctx.rand() * 2 - 1) * spanX);
      const dy0 = Math.floor(ctx.rand() * Math.max(1, h - th) + (ctx.rand() * 2 - 1) * spanY);
      const tileAlpha = alpha * (0.35 + ctx.rand() * 0.65);

      for (let ly = 0; ly < th; ly++) {
        const dy = dy0 + ly;
        if (dy < 0 || dy >= h) continue;
        const sy = sy0 + ly;
        if (sy < 0 || sy >= h) continue;
        for (let lx = 0; lx < tw; lx++) {
          const dxp = dx0 + lx;
          if (dxp < 0 || dxp >= w) continue;
          const sxp = sx0 + lx;
          if (sxp < 0 || sxp >= w) continue;
          const di = (dy * w + dxp) * 4;
          const si = (sy * w + sxp) * 4;
          const a = tileAlpha * (src[si + 3] / 255);
          if (a <= 0.001) continue;
          const inv = 1 - a;
          dst[di] = src[si] * a + dst[di] * inv;
          dst[di + 1] = src[si + 1] * a + dst[di + 1] * inv;
          dst[di + 2] = src[si + 2] * a + dst[di + 2] * inv;
        }
      }
    }
  },

  rectDisplace(src, dst, w, h, p, ctx) {
    const count = clamp(Math.round(num(p, 'count', 30)), 1, 300);
    const size = Math.max(1, num(p, 'size', 12));
    const offset = Math.max(0, num(p, 'offset', 18));
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    dst.set(src);

    for (let n = 0; n < count; n++) {
      const rw = clamp(Math.round(size * (0.35 + ctx.rand() * 1.8)), 1, w);
      const rh = clamp(Math.round(size * (0.35 + ctx.rand() * 1.8)), 1, h);
      const x0 = Math.floor(ctx.rand() * Math.max(1, w - rw + 1));
      const y0 = Math.floor(ctx.rand() * Math.max(1, h - rh + 1));
      const dx = Math.round((ctx.rand() * 2 - 1) * offset);
      const dy = Math.round((ctx.rand() * 2 - 1) * offset);
      const bw = Math.min(rw, w - x0);
      const bh = Math.min(rh, h - y0);
      if (bw <= 0 || bh <= 0) continue;

      for (let y = 0; y < bh; y++) {
        const sy = y0 + y;
        const srcY = clamp(sy + dy, 0, h - 1);
        for (let x = 0; x < bw; x++) {
          const sx = x0 + x;
          const srcX = clamp(sx + dx, 0, w - 1);
          const di = (sy * w + sx) * 4;
          const si = (srcY * w + srcX) * 4;
          dst[di] = src[si];
          dst[di + 1] = src[si + 1];
          dst[di + 2] = src[si + 2];
        }
      }
    }
    blendToSrc(src, dst, mix);
  },
};
