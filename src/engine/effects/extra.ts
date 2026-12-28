import {
  bool,
  clamp,
  clamp255,
  hash2,
  hsvToRgb,
  lerp,
  luma,
  num,
  str,
} from '../pixels';
import type { EffectFn } from '../types';

const refScale = (w: number, h: number) => Math.max(0.25, Math.max(w, h) / 900);

function blend(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  o: number,
  r: number,
  g: number,
  b: number,
  t: number,
): void {
  if (t <= 0) {
    dst[o] = src[o];
    dst[o + 1] = src[o + 1];
    dst[o + 2] = src[o + 2];
  } else if (t >= 1) {
    dst[o] = r;
    dst[o + 1] = g;
    dst[o + 2] = b;
  } else {
    dst[o] = src[o] + (r - src[o]) * t;
    dst[o + 1] = src[o + 1] + (g - src[o + 1]) * t;
    dst[o + 2] = src[o + 2] + (b - src[o + 2]) * t;
  }
  dst[o + 3] = src[o + 3];
}

/** One directional pass of pixelStretch. Writes every pixel of `out`. */
function stretchPass(
  input: Uint8ClampedArray,
  out: Uint8ClampedArray,
  w: number,
  h: number,
  maxRun: number,
  density: number,
  threshold: number,
  seed: number,
  horizontal: boolean,
): void {
  const th = threshold * 255;
  if (horizontal) {
    for (let y = 0; y < h; y++) {
      const base = y * w * 4;
      if (hash2(y, 1, seed) > density) {
        out.set(input.subarray(base, base + w * 4), base);
        continue;
      }
      let lr = 0;
      let lg = 0;
      let lb = 0;
      let la = 255;
      let run = 0;
      for (let x = 0; x < w; x++) {
        const o = base + x * 4;
        const l = luma(input[o], input[o + 1], input[o + 2]);
        if (l >= th) {
          lr = input[o];
          lg = input[o + 1];
          lb = input[o + 2];
          la = input[o + 3];
          run = maxRun;
          out[o] = lr;
          out[o + 1] = lg;
          out[o + 2] = lb;
          out[o + 3] = la;
        } else if (run > 0) {
          out[o] = lr;
          out[o + 1] = lg;
          out[o + 2] = lb;
          out[o + 3] = la;
          run--;
        } else {
          out[o] = input[o];
          out[o + 1] = input[o + 1];
          out[o + 2] = input[o + 2];
          out[o + 3] = input[o + 3];
        }
      }
    }
  } else {
    for (let x = 0; x < w; x++) {
      if (hash2(x, 1, seed) > density) {
        for (let y = 0; y < h; y++) {
          const o = (y * w + x) * 4;
          out[o] = input[o];
          out[o + 1] = input[o + 1];
          out[o + 2] = input[o + 2];
          out[o + 3] = input[o + 3];
        }
        continue;
      }
      let lr = 0;
      let lg = 0;
      let lb = 0;
      let la = 255;
      let run = 0;
      for (let y = 0; y < h; y++) {
        const o = (y * w + x) * 4;
        const l = luma(input[o], input[o + 1], input[o + 2]);
        if (l >= th) {
          lr = input[o];
          lg = input[o + 1];
          lb = input[o + 2];
          la = input[o + 3];
          run = maxRun;
          out[o] = lr;
          out[o + 1] = lg;
          out[o + 2] = lb;
          out[o + 3] = la;
        } else if (run > 0) {
          out[o] = lr;
          out[o + 1] = lg;
          out[o + 2] = lb;
          out[o + 3] = la;
          run--;
        } else {
          out[o] = input[o];
          out[o + 1] = input[o + 1];
          out[o + 2] = input[o + 2];
          out[o + 3] = input[o + 3];
        }
      }
    }
  }
}

export const extraEffects: Record<string, EffectFn> = {
  pixelStretch(src, dst, w, h, p, ctx) {
    const amount = clamp(num(p, 'amount', 40), 0, 100);
    const length = clamp(num(p, 'length', 60), 0, 100);
    const threshold = clamp(num(p, 'threshold', 0.5), 0, 1);
    const axis = str(p, 'axis', 'h');
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const horizontal = axis !== 'v';
    const maxRun = Math.max(1, Math.round((length / 100) * (horizontal ? w : h) * 0.55));
    const density = amount / 100;
    if (axis === 'both') {
      const tmp = new Uint8ClampedArray(w * h * 4);
      stretchPass(src, tmp, w, h, maxRun, density, threshold, ctx.seed, true);
      stretchPass(tmp, dst, w, h, maxRun, density, threshold, ctx.seed + 17, false);
    } else {
      stretchPass(src, dst, w, h, maxRun, density, threshold, ctx.seed, horizontal);
    }
    if (mix < 1) {
      for (let i = 0; i < dst.length; i += 4) {
        dst[i] = src[i] + (dst[i] - src[i]) * mix;
        dst[i + 1] = src[i + 1] + (dst[i + 1] - src[i + 1]) * mix;
        dst[i + 2] = src[i + 2] + (dst[i + 2] - src[i + 2]) * mix;
        dst[i + 3] = src[i + 3];
      }
    }
  },

  rowTear(src, dst, w, h, p, ctx) {
    dst.set(src);
    const count = clamp(Math.round(num(p, 'count', 18)), 1, 80);
    const amount = Math.max(0, num(p, 'amount', 30)) * refScale(w, h);
    const thickness = clamp(Math.round(num(p, 'thickness', 6)), 1, 40);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    for (let i = 0; i < count; i++) {
      const y0 = Math.floor(ctx.rand() * h);
      const hh = 1 + Math.floor(ctx.rand() * thickness);
      const off = Math.round((ctx.rand() * 2 - 1) * amount);
      if (off === 0) continue;
      const yEnd = Math.min(h, y0 + hh);
      for (let y = y0; y < yEnd; y++) {
        const base = y * w * 4;
        for (let x = 0; x < w; x++) {
          const sx = ((x + off) % w + w) % w;
          const o = base + x * 4;
          const so = base + sx * 4;
          blend(src, dst, o, src[so], src[so + 1], src[so + 2], mix);
        }
      }
    }
  },

  blockMosaic(src, dst, w, h, p, ctx) {
    dst.set(src);
    const count = clamp(Math.round(num(p, 'count', 46)), 4, 200);
    const size = clamp(num(p, 'size', 22), 2, 80) * refScale(w, h);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    let budget = w * h * 0.85;
    for (let i = 0; i < count; i++) {
      const bw = Math.max(1, Math.round(size * (0.4 + ctx.rand() * 1.6)));
      const bh = Math.max(1, Math.round(size * (0.4 + ctx.rand() * 1.6)));
      if (bw * bh > budget) break;
      budget -= bw * bh;
      const x0 = Math.floor(ctx.rand() * Math.max(1, w - bw));
      const y0 = Math.floor(ctx.rand() * Math.max(1, h - bh));
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let y = y0; y < y0 + bh; y++) {
        for (let x = x0; x < x0 + bw; x++) {
          const o = (y * w + x) * 4;
          r += src[o];
          g += src[o + 1];
          b += src[o + 2];
          n++;
        }
      }
      if (!n) continue;
      const inv = 1 / n;
      // Quantized average + a per-block brightness kick so the tiles stay
      // readable even on flat areas of the image.
      const shift = (hash2(x0, y0, ctx.seed + 7) - 0.5) * 110;
      const ar = clamp255(Math.round((r * inv + shift) / 51) * 51);
      const ag = clamp255(Math.round((g * inv + shift) / 51) * 51);
      const ab = clamp255(Math.round((b * inv + shift) / 51) * 51);
      for (let y = y0; y < y0 + bh; y++) {
        const base = y * w * 4;
        for (let x = x0; x < x0 + bw; x++) {
          const o = base + x * 4;
          blend(src, dst, o, ar, ag, ab, mix);
        }
      }
    }
  },

  chromaBloom(src, dst, w, h, p) {
    const threshold = clamp(num(p, 'threshold', 0.55), 0, 1);
    const radius = clamp(Math.round(num(p, 'radius', 14) * refScale(w, h)), 1, 60);
    const amount = clamp(num(p, 'amount', 0.7), 0, 1);
    const hue = num(p, 'hue', 300);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const n = w * h;
    // The tint is constant, so a single scalar bloom is blurred and colored later.
    const glow = new Float32Array(n);
    const tmp = new Float32Array(n);
    const tint = hsvToRgb(hue, 0.85, 1);
    const th = threshold * 255;
    const span = 255 - th + 1e-6;
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      const l = luma(src[o], src[o + 1], src[o + 2]);
      if (l > th) glow[i] = (l - th) / span;
    }
    const win = radius * 2 + 1;
    const invWin = 1 / win;
    // horizontal box blur: glow -> tmp
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        const x = k < 0 ? 0 : k >= w ? w - 1 : k;
        sum += glow[row + x];
      }
      for (let x = 0; x < w; x++) {
        tmp[row + x] = sum * invWin;
        const xo = x - radius < 0 ? 0 : x - radius;
        const xi = x + radius + 1 >= w ? w - 1 : x + radius + 1;
        sum += glow[row + xi] - glow[row + xo];
      }
    }
    // vertical box blur: tmp -> glow
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        const y = k < 0 ? 0 : k >= h ? h - 1 : k;
        sum += tmp[y * w + x];
      }
      for (let y = 0; y < h; y++) {
        glow[y * w + x] = sum * invWin;
        const yo = y - radius < 0 ? 0 : y - radius;
        const yi = y + radius + 1 >= h ? h - 1 : y + radius + 1;
        sum += tmp[yi * w + x] - tmp[yo * w + x];
      }
    }
    const ar = tint[0] * amount;
    const ag = tint[1] * amount;
    const ab = tint[2] * amount;
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      const g = glow[i];
      const r = clamp255(src[o] + ar * g);
      const gg = clamp255(src[o + 1] + ag * g);
      const b = clamp255(src[o + 2] + ab * g);
      dst[o] = lerp(src[o], r, mix);
      dst[o + 1] = lerp(src[o + 1], gg, mix);
      dst[o + 2] = lerp(src[o + 2], b, mix);
      dst[o + 3] = src[o + 3];
    }
  },

  databend(src, dst, w, h, p, ctx) {
    const amount = Math.max(0, num(p, 'amount', 24)) * refScale(w, h);
    const frequency = Math.max(0.1, num(p, 'frequency', 4));
    const phase = (num(p, 'phase', 0) * Math.PI) / 180;
    const step = clamp(num(p, 'step', 0.5), 0, 1);
    const axis = str(p, 'axis', 'h');
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const vertical = axis === 'v';
    const span = vertical ? h : w;
    const bands = Math.max(1, Math.round(span / 24));
    const stepOff = new Float32Array(bands);
    for (let i = 0; i < bands; i++) {
      stepOff[i] = (hash2(i, 3, ctx.seed) - 0.5) * step * amount * 2;
    }
    const k = (frequency * Math.PI * 2) / span;
    const rowStep = w * 4;
    if (!vertical) {
      // Horizontal shift: the bend depends only on y, so precompute it per row.
      for (let y = 0; y < h; y++) {
        const band = Math.min(bands - 1, Math.floor((y / span) * bands));
        const bend = Math.sin(y * k + phase) * amount + stepOff[band];
        const row = y * rowStep;
        for (let x = 0; x < w; x++) {
          const o = row + x * 4;
          let sx = x + bend;
          if (sx < 0) sx = 0;
          else if (sx > w - 1) sx = w - 1;
          const x0 = sx | 0;
          const fx = sx - x0;
          const x1 = x0 + 1 < w ? x0 + 1 : x0;
          const i0 = row + x0 * 4;
          const i1 = row + x1 * 4;
          const r = src[i0] + (src[i1] - src[i0]) * fx;
          const g = src[i0 + 1] + (src[i1 + 1] - src[i0 + 1]) * fx;
          const b = src[i0 + 2] + (src[i1 + 2] - src[i0 + 2]) * fx;
          if (mix >= 1) {
            dst[o] = r;
            dst[o + 1] = g;
            dst[o + 2] = b;
          } else {
            dst[o] = src[o] + (r - src[o]) * mix;
            dst[o + 1] = src[o + 1] + (g - src[o + 1]) * mix;
            dst[o + 2] = src[o + 2] + (b - src[o + 2]) * mix;
          }
          dst[o + 3] = src[o + 3];
        }
      }
      return;
    }
    // Vertical shift: the bend depends only on x, so precompute it per column.
    const bendCol = new Float32Array(w);
    for (let x = 0; x < w; x++) {
      const band = Math.min(bands - 1, Math.floor((x / span) * bands));
      bendCol[x] = Math.sin(x * k + phase) * amount + stepOff[band];
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        let sy = y + bendCol[x];
        if (sy < 0) sy = 0;
        else if (sy > h - 1) sy = h - 1;
        const y0 = sy | 0;
        const fy = sy - y0;
        const y1 = y0 + 1 < h ? y0 + 1 : y0;
        const i0 = (y0 * w + x) * 4;
        const i1 = (y1 * w + x) * 4;
        const r = src[i0] + (src[i1] - src[i0]) * fy;
        const g = src[i0 + 1] + (src[i1 + 1] - src[i0 + 1]) * fy;
        const b = src[i0 + 2] + (src[i1 + 2] - src[i0 + 2]) * fy;
        if (mix >= 1) {
          dst[o] = r;
          dst[o + 1] = g;
          dst[o + 2] = b;
        } else {
          dst[o] = src[o] + (r - src[o]) * mix;
          dst[o + 1] = src[o + 1] + (g - src[o + 1]) * mix;
          dst[o + 2] = src[o + 2] + (b - src[o + 2]) * mix;
        }
        dst[o + 3] = src[o + 3];
      }
    }
  },

  sliceShift(src, dst, w, h, p, ctx) {
    const count = clamp(Math.round(num(p, 'count', 12)), 2, 60);
    const amount = Math.max(0, num(p, 'amount', 30)) * refScale(w, h);
    const angle = (num(p, 'angle', 45) * Math.PI) / 180;
    const width = Math.max(1, num(p, 'width', 8) * refScale(w, h));
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const maxD = Math.abs(w * cos) + Math.abs(h * sin);
    const slices = Math.max(1, Math.ceil(maxD / width));
    const offs = new Float32Array(slices);
    const chance = count / 60;
    let moved = 0;
    for (let i = 0; i < slices; i++) {
      if (ctx.rand() < chance) {
        offs[i] = (ctx.rand() * 2 - 1) * amount;
        moved++;
      }
    }
    if (moved === 0) {
      dst.set(src);
      return;
    }
    const invW = 1 / width;
    const rowStep = w * 4;
    for (let y = 0; y < h; y++) {
      const ySin = y * sin;
      for (let x = 0; x < w; x++) {
        const o = y * rowStep + x * 4;
        let si = Math.floor((x * cos + ySin) * invW);
        if (si < 0) si = 0;
        else if (si >= slices) si = slices - 1;
        const off = offs[si];
        if (off === 0) {
          dst[o] = src[o];
          dst[o + 1] = src[o + 1];
          dst[o + 2] = src[o + 2];
          dst[o + 3] = src[o + 3];
          continue;
        }
        let sx = x - off * sin;
        let sy = y + off * cos;
        if (sx < 0) sx = 0;
        else if (sx > w - 1) sx = w - 1;
        if (sy < 0) sy = 0;
        else if (sy > h - 1) sy = h - 1;
        const x0 = sx | 0;
        const y0 = sy | 0;
        const fx = sx - x0;
        const fy = sy - y0;
        const x1 = x0 + 1 < w ? x0 + 1 : x0;
        const y1 = y0 + 1 < h ? y0 + 1 : y0;
        const i00 = y0 * rowStep + x0 * 4;
        const i10 = y0 * rowStep + x1 * 4;
        const i01 = y1 * rowStep + x0 * 4;
        const i11 = y1 * rowStep + x1 * 4;
        const w00 = (1 - fx) * (1 - fy);
        const w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy;
        const w11 = fx * fy;
        const r = src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11;
        const g =
          src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11;
        const b =
          src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11;
        if (mix >= 1) {
          dst[o] = r;
          dst[o + 1] = g;
          dst[o + 2] = b;
        } else {
          dst[o] = src[o] + (r - src[o]) * mix;
          dst[o + 1] = src[o + 1] + (g - src[o + 1]) * mix;
          dst[o + 2] = src[o + 2] + (b - src[o + 2]) * mix;
        }
        dst[o + 3] = src[o + 3];
      }
    }
  },

  bitCrush(src, dst, w, h, p) {
    const levels = clamp(Math.round(num(p, 'levels', 6)), 2, 32);
    const bits = clamp(Math.round(num(p, 'bits', 4)), 1, 8);
    const amount = clamp(num(p, 'amount', 1), 0, 1);
    const mono = bool(p, 'mono', false);
    const mask = (255 << (8 - bits)) & 255;
    // 8-bit LUT: quantize the tone, then chop the low bits.
    const lut = new Uint8Array(256);
    const steps = levels - 1;
    for (let v = 0; v < 256; v++) {
      lut[v] = ((Math.round((v / 255) * steps) / steps) * 255) & mask;
    }
    if (amount >= 1) {
      if (mono) {
        for (let i = 0; i < src.length; i += 4) {
          const l = lut[Math.round(luma(src[i], src[i + 1], src[i + 2]))];
          dst[i] = l;
          dst[i + 1] = l;
          dst[i + 2] = l;
          dst[i + 3] = src[i + 3];
        }
      } else {
        for (let i = 0; i < src.length; i += 4) {
          dst[i] = lut[src[i]];
          dst[i + 1] = lut[src[i + 1]];
          dst[i + 2] = lut[src[i + 2]];
          dst[i + 3] = src[i + 3];
        }
      }
      return;
    }
    for (let i = 0; i < src.length; i += 4) {
      let r: number;
      let g: number;
      let b: number;
      if (mono) {
        const l = lut[Math.round(luma(src[i], src[i + 1], src[i + 2]))];
        r = l;
        g = l;
        b = l;
      } else {
        r = lut[src[i]];
        g = lut[src[i + 1]];
        b = lut[src[i + 2]];
      }
      dst[i] = src[i] + (r - src[i]) * amount;
      dst[i + 1] = src[i + 1] + (g - src[i + 1]) * amount;
      dst[i + 2] = src[i + 2] + (b - src[i + 2]) * amount;
      dst[i + 3] = src[i + 3];
    }
  },

  halftoneShift(src, dst, w, h, p) {
    const size = clamp(num(p, 'size', 5), 2, 24);
    const angle = (clamp(num(p, 'angle', 45), 0, 90) * Math.PI) / 180;
    const offset = Math.round(clamp(num(p, 'offset', 6), 0, 20) * 0.1 * size);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const cos = Math.cos(angle) / size;
    const sin = Math.sin(angle) / size;
    // Dot radius for an ink coverage `ink`: r^2 = ink / PI, in cell units.
    const K = 1 / Math.PI;
    const rowStep = w * 4;
    for (let y = 0; y < h; y++) {
      const row = y * rowStep;
      const ySin = y * sin;
      const yCos = y * cos;
      for (let x = 0; x < w; x++) {
        const o = row + x * 4;
        const u = x * cos + ySin;
        const v = -x * sin + yCos;
        const fu = u - Math.floor(u) - 0.5;
        const fv = v - Math.floor(v) - 0.5;
        const d2 = fu * fu + fv * fv;
        // Red plate is shifted right, blue plate is shifted left, green stays put.
        const xr = x + offset < w ? x + offset : w - 1;
        const xb = x - offset > 0 ? x - offset : 0;
        const r = src[row + xr * 4];
        const g = src[o + 1];
        const b = src[row + xb * 4 + 2];
        const rr = d2 < K * (1 - r / 255) ? 0 : 255;
        const gg = d2 < K * (1 - g / 255) ? 0 : 255;
        const bb = d2 < K * (1 - b / 255) ? 0 : 255;
        if (mix >= 1) {
          dst[o] = rr;
          dst[o + 1] = gg;
          dst[o + 2] = bb;
        } else {
          dst[o] = src[o] + (rr - src[o]) * mix;
          dst[o + 1] = src[o + 1] + (gg - src[o + 1]) * mix;
          dst[o + 2] = src[o + 2] + (bb - src[o + 2]) * mix;
        }
        dst[o + 3] = src[o + 3];
      }
    }
  },

  negativeBands(src, dst, w, h, p, ctx) {
    dst.set(src);
    const count = clamp(Math.round(num(p, 'count', 12)), 1, 60);
    const thickness = clamp(Math.round(num(p, 'thickness', 8)), 1, 40);
    const amount = clamp(num(p, 'amount', 0.8), 0, 1);
    const hue = num(p, 'hue', 0);
    const tint = hsvToRgb(hue, 0.7, 1);
    for (let i = 0; i < count; i++) {
      const y0 = Math.floor(ctx.rand() * h);
      const hh = 1 + Math.floor(ctx.rand() * thickness);
      const yEnd = Math.min(h, y0 + hh);
      for (let y = y0; y < yEnd; y++) {
        const base = y * w * 4;
        for (let x = 0; x < w; x++) {
          const o = base + x * 4;
          const r = (255 - src[o]) * 0.85 + tint[0] * 0.15;
          const g = (255 - src[o + 1]) * 0.85 + tint[1] * 0.15;
          const b = (255 - src[o + 2]) * 0.85 + tint[2] * 0.15;
          blend(src, dst, o, r, g, b, amount);
        }
      }
    }
  },

  staticBands(src, dst, w, h, p, ctx) {
    dst.set(src);
    const count = clamp(Math.round(num(p, 'count', 8)), 1, 40);
    const thickness = clamp(Math.round(num(p, 'thickness', 10)), 1, 40);
    const amount = clamp(num(p, 'amount', 0.6), 0, 1);
    const mono = bool(p, 'mono', true);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const t = amount * mix;
    if (t <= 0) return;
    for (let i = 0; i < count; i++) {
      const y0 = Math.floor(ctx.rand() * h);
      const hh = 1 + Math.floor(ctx.rand() * thickness);
      const yEnd = Math.min(h, y0 + hh);
      const seed = ctx.seed + i * 17;
      for (let y = y0; y < yEnd; y++) {
        const base = y * w * 4;
        for (let x = 0; x < w; x++) {
          const o = base + x * 4;
          const nr = hash2(x, y, seed) * 255;
          let ng = nr;
          let nb = nr;
          if (!mono) {
            ng = hash2(x, y, seed + 57) * 255;
            nb = hash2(x, y, seed + 131) * 255;
          }
          if (t >= 1) {
            dst[o] = nr;
            dst[o + 1] = ng;
            dst[o + 2] = nb;
          } else {
            dst[o] = src[o] + (nr - src[o]) * t;
            dst[o + 1] = src[o + 1] + (ng - src[o + 1]) * t;
            dst[o + 2] = src[o + 2] + (nb - src[o + 2]) * t;
          }
          dst[o + 3] = src[o + 3];
        }
      }
    }
  },

  colorSeparation(src, dst, w, h, p) {
    const distance = Math.max(0, num(p, 'distance', 12)) * refScale(w, h);
    const angle = (num(p, 'angle', 0) * Math.PI) / 180;
    const amount = clamp(num(p, 'amount', 1), 0, 1);
    const dx = Math.round(Math.cos(angle) * distance);
    const dy = Math.round(Math.sin(angle) * distance);
    if (dx === 0 && dy === 0) {
      dst.set(src);
      return;
    }
    const rowStep = w * 4;
    for (let y = 0; y < h; y++) {
      let yA = y + dy;
      if (yA < 0) yA = 0;
      else if (yA >= h) yA = h - 1;
      let yB = y - dy;
      if (yB < 0) yB = 0;
      else if (yB >= h) yB = h - 1;
      const rowA = yA * rowStep;
      const rowB = yB * rowStep;
      const row = y * rowStep;
      for (let x = 0; x < w; x++) {
        const o = row + x * 4;
        let xA = x + dx;
        if (xA < 0) xA = 0;
        else if (xA >= w) xA = w - 1;
        let xB = x - dx;
        if (xB < 0) xB = 0;
        else if (xB >= w) xB = w - 1;
        const c = 255 - src[rowA + xA * 4];
        const m = 255 - src[o + 1];
        const yl = 255 - src[rowB + xB * 4 + 2];
        const k = (c < m ? (c < yl ? c : yl) : m < yl ? m : yl) * 0.35;
        const r = 255 - (c - k > 0 ? c - k : 0);
        const g = 255 - (m - k > 0 ? m - k : 0);
        const b = 255 - (yl - k > 0 ? yl - k : 0);
        if (amount >= 1) {
          dst[o] = r;
          dst[o + 1] = g;
          dst[o + 2] = b;
        } else {
          dst[o] = src[o] + (r - src[o]) * amount;
          dst[o + 1] = src[o + 1] + (g - src[o + 1]) * amount;
          dst[o + 2] = src[o + 2] + (b - src[o + 2]) * amount;
        }
        dst[o + 3] = src[o + 3];
      }
    }
  },

  gridWarp(src, dst, w, h, p, ctx) {
    dst.set(src);
    const size = Math.max(2, Math.round(num(p, 'size', 32) * refScale(w, h)));
    const amount = Math.max(0, num(p, 'amount', 20)) * refScale(w, h);
    const density = clamp(num(p, 'density', 0.5), 0, 1);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const cols = Math.ceil(w / size);
    const rows = Math.ceil(h / size);
    for (let by = 0; by < rows; by++) {
      for (let bx = 0; bx < cols; bx++) {
        if (hash2(bx, by, ctx.seed) > density) continue;
        const offX = Math.round((hash2(bx, by, ctx.seed + 11) - 0.5) * 2 * amount);
        const offY = Math.round((hash2(bx, by, ctx.seed + 23) - 0.5) * 2 * amount);
        if (offX === 0 && offY === 0) continue;
        const x0 = bx * size;
        const y0 = by * size;
        const x1 = Math.min(w, x0 + size);
        const y1 = Math.min(h, y0 + size);
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const sx = clamp(x + offX, 0, w - 1);
            const sy = clamp(y + offY, 0, h - 1);
            const o = (y * w + x) * 4;
            const so = (sy * w + sx) * 4;
            blend(src, dst, o, src[so], src[so + 1], src[so + 2], mix);
          }
        }
      }
    }
  },

  tapeDropout(src, dst, w, h, p, ctx) {
    dst.set(src);
    const count = clamp(Math.round(num(p, 'count', 14)), 1, 60);
    const thickness = clamp(Math.round(num(p, 'thickness', 6)), 1, 20);
    const amount = clamp(num(p, 'amount', 0.8), 0, 1);
    const smear = clamp(num(p, 'smear', 0.6), 0, 1);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const t = amount * mix;
    if (t <= 0) return;
    const keep = 1 - smear * 0.8;
    for (let i = 0; i < count; i++) {
      const y0 = Math.floor(ctx.rand() * h);
      const hh = 1 + Math.floor(ctx.rand() * thickness);
      const yEnd = Math.min(h, y0 + hh);
      const x0 = Math.floor(ctx.rand() * w * 0.6);
      const len = Math.max(1, Math.floor(w * (0.25 + ctx.rand() * 0.75)));
      const x1 = Math.min(w, x0 + len);
      // Average colour of the damaged strip.
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let y = y0; y < yEnd; y++) {
        const base = y * w * 4;
        for (let x = x0; x < x1; x++) {
          const o = base + x * 4;
          r += src[o];
          g += src[o + 1];
          b += src[o + 2];
          n++;
        }
      }
      if (!n) continue;
      const inv = 1 / n;
      const avgR = r * inv;
      const avgG = g * inv;
      const avgB = b * inv;
      const seed = ctx.seed + i * 53;
      const rows = yEnd - y0;
      for (let y = y0; y < yEnd; y++) {
        const base = y * w * 4;
        const edge = rows > 2 && (y === y0 || y === yEnd - 1);
        for (let x = x0; x < x1; x++) {
          const o = base + x * 4;
          let rr: number;
          let gg: number;
          let bb: number;
          if (edge) {
            rr = 250;
            gg = 250;
            bb = 250;
          } else {
            // Smear toward the strip average, wash it out, then add tape grain.
            const grain = (hash2(x, y, seed) - 0.5) * 200;
            rr = clamp255(src[o] * keep + avgR * (1 - keep) + (245 - avgR) * 0.4 + grain);
            gg = clamp255(
              src[o + 1] * keep + avgG * (1 - keep) + (245 - avgG) * 0.4 + grain,
            );
            bb = clamp255(
              src[o + 2] * keep + avgB * (1 - keep) + (245 - avgB) * 0.4 + grain,
            );
          }
          dst[o] = src[o] + (rr - src[o]) * t;
          dst[o + 1] = src[o + 1] + (gg - src[o + 1]) * t;
          dst[o + 2] = src[o + 2] + (bb - src[o + 2]) * t;
          dst[o + 3] = src[o + 3];
        }
      }
    }
  },

  xorNoise(src, dst, w, h, p, ctx) {
    const amount = clamp(num(p, 'amount', 0.35), 0, 1);
    const scale = Math.max(1, Math.round(num(p, 'scale', 8)));
    const hue = num(p, 'hue', 300);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const tint = hsvToRgb(hue, 0.8, 1);
    const tr = tint[0] * 0.15;
    const tg = tint[1] * 0.15;
    const tb = tint[2] * 0.15;
    const rowStep = w * 4;
    for (let by = 0; by * scale < h; by++) {
      const yStart = by * scale;
      const yEnd = Math.min(h, yStart + scale);
      for (let bx = 0; bx * scale < w; bx++) {
        const xStart = bx * scale;
        const xEnd = Math.min(w, xStart + scale);
        // The XOR mask is constant inside each block.
        const n = (bx ^ by ^ ctx.seed) & 255;
        const k = n * amount;
        for (let y = yStart; y < yEnd; y++) {
          const base = y * rowStep;
          for (let x = xStart; x < xEnd; x++) {
            const o = base + x * 4;
            const r = ((src[o] ^ k) & 255) * 0.85 + tr;
            const g = ((src[o + 1] ^ k) & 255) * 0.85 + tg;
            const b = ((src[o + 2] ^ k) & 255) * 0.85 + tb;
            if (mix >= 1) {
              dst[o] = r;
              dst[o + 1] = g;
              dst[o + 2] = b;
            } else {
              dst[o] = src[o] + (r - src[o]) * mix;
              dst[o + 1] = src[o + 1] + (g - src[o + 1]) * mix;
              dst[o + 2] = src[o + 2] + (b - src[o + 2]) * mix;
            }
            dst[o + 3] = src[o + 3];
          }
        }
      }
    }
  },
};
