import {
  buildPaletteLut,
  clamp,
  hash2,
  hsvToRgb,
  luma,
  makePalette,
  num,
  bool,
  str,
} from '../pixels';
import type { EffectFn } from '../types';

const KEY_SCALE = 16777216; // 2^24, max canvas dimension is far below this

function copyBase(src: Uint8ClampedArray, dst: Uint8ClampedArray): void {
  dst.set(src);
}

function blend(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  o: number,
  r: number,
  g: number,
  b: number,
  t: number,
): void {
  dst[o] = src[o] + (r - src[o]) * t;
  dst[o + 1] = src[o + 1] + (g - src[o + 1]) * t;
  dst[o + 2] = src[o + 2] + (b - src[o + 2]) * t;
  dst[o + 3] = src[o + 3];
}

export const corruptEffects: Record<string, EffectFn> = {
  pixelSort(src, dst, w, h, p, ctx) {
    copyBase(src, dst);
    const threshold = num(p, 'threshold', 0.5);
    const mode = str(p, 'mode', 'bright');
    const lengthPct = num(p, 'length', 70);
    const desc = str(p, 'order', 'asc') === 'desc';
    const axis = str(p, 'axis', 'h');
    const amount = num(p, 'amount', 1);
    if (amount <= 0 || w < 2 || h < 2) return;

    const horizontal = axis !== 'v';
    const dim = horizontal ? w : h;
    const maxRun = Math.max(2, Math.round((lengthPct / 100) * dim));
    const keys = new Float64Array(dim);
    const rowBuf = new Uint8ClampedArray(dim * 4);
    const lumaTh = threshold * 255;
    const hueTh = threshold * 0.5;

    const passes = (o: number): boolean => {
      const r = src[o];
      const g = src[o + 1];
      const b = src[o + 2];
      if (mode === 'dark') return luma(r, g, b) < lumaTh;
      if (mode === 'hue') {
        const mx = r > g ? (r > b ? r : b) : g > b ? g : b;
        if (mx === 0) return false;
        const mn = r < g ? (r < b ? r : b) : g < b ? g : b;
        return (mx - mn) / mx > hueTh;
      }
      return luma(r, g, b) > lumaTh;
    };

    const writeRun = (base: number, start: number, len: number, step: number) => {
      for (let i = 0; i < len; i++) {
        const o = base + (start + i) * step;
        keys[i] = Math.round(luma(src[o], src[o + 1], src[o + 2])) * KEY_SCALE + i;
      }
      const view = keys.subarray(0, len);
      view.sort();
      for (let k = 0; k < len; k++) {
        const ordered = desc ? len - 1 - k : k;
        const from = Math.floor(view[ordered]) % KEY_SCALE;
        const so = base + (start + from) * step;
        const to = k * 4;
        rowBuf[to] = src[so];
        rowBuf[to + 1] = src[so + 1];
        rowBuf[to + 2] = src[so + 2];
        rowBuf[to + 3] = src[so + 3];
      }
      for (let k = 0; k < len; k++) {
        const o = base + (start + k) * step;
        const to = k * 4;
        if (amount >= 1) {
          dst[o] = rowBuf[to];
          dst[o + 1] = rowBuf[to + 1];
          dst[o + 2] = rowBuf[to + 2];
          dst[o + 3] = rowBuf[to + 3];
        } else {
          dst[o] = src[o] + (rowBuf[to] - src[o]) * amount;
          dst[o + 1] = src[o + 1] + (rowBuf[to + 1] - src[o + 1]) * amount;
          dst[o + 2] = src[o + 2] + (rowBuf[to + 2] - src[o + 2]) * amount;
          dst[o + 3] = src[o + 3] + (rowBuf[to + 3] - src[o + 3]) * amount;
        }
      }
    };

    if (horizontal) {
      for (let y = 0; y < h; y++) {
        const base = y * w * 4;
        let x = 0;
        while (x < w) {
          if (!passes(base + x * 4)) {
            x++;
            continue;
          }
          const start = x;
          let end = x;
          while (end < w && end - start < maxRun && passes(base + end * 4)) end++;
          const len = end - start;
          if (len > 1) writeRun(base, start, len, 4);
          x = end > start ? end : start + 1;
        }
      }
    } else {
      const rowBytes = w * 4;
      const baseStep = rowBytes;
      for (let x = 0; x < w; x++) {
        const base = x * 4;
        let y = 0;
        while (y < h) {
          if (!passes(base + y * baseStep)) {
            y++;
            continue;
          }
          const start = y;
          let end = y;
          while (end < h && end - start < maxRun && passes(base + end * baseStep)) end++;
          const len = end - start;
          if (len > 1) writeRun(base, start, len, baseStep);
          y = end > start ? end : start + 1;
        }
      }
    }
  },

  datamosh(src, dst, w, h, p, ctx) {
    copyBase(src, dst);
    const amount = num(p, 'amount', 24);
    const bs = Math.max(2, Math.round(num(p, 'blockSize', 32)));
    const iterations = clamp(Math.round(num(p, 'iterations', 3)), 1, 8);
    const smear = clamp(num(p, 'smear', 0.6), 0, 1);
    const axis = str(p, 'axis', 'h');
    if (amount <= 0 || w < 2 || h < 2) return;
    const rand = ctx.rand;
    const half = smear * 0.55;

    for (let it = 0; it < iterations; it++) {
      for (let by = 0; by < h; by += bs) {
        for (let bx = 0; bx < w; bx += bs) {
          if (rand() < 0.16) continue;
          const dx = axis === 'h' ? Math.round((rand() * 2 - 1) * amount) : 0;
          const dy = axis === 'v' ? Math.round((rand() * 2 - 1) * amount) : 0;
          if (dx === 0 && dy === 0) continue;
          const dx2 = Math.round(dx * 0.5);
          const dy2 = Math.round(dy * 0.5);
          const x1 = Math.min(w, bx + bs);
          const y1 = Math.min(h, by + bs);
          for (let y = by; y < y1; y++) {
            const sy = clamp(y + dy, 0, h - 1);
            const sy2 = clamp(y + dy2, 0, h - 1);
            const rowA = sy * w;
            const rowB = sy2 * w;
            for (let x = bx; x < x1; x++) {
              const o = (y * w + x) * 4;
              const so = (rowA + clamp(x + dx, 0, w - 1)) * 4;
              if (half > 0) {
                const so2 = (rowB + clamp(x + dx2, 0, w - 1)) * 4;
                dst[o] = dst[so] * (1 - half) + dst[so2] * half;
                dst[o + 1] = dst[so + 1] * (1 - half) + dst[so2 + 1] * half;
                dst[o + 2] = dst[so + 2] * (1 - half) + dst[so2 + 2] * half;
              } else {
                dst[o] = dst[so];
                dst[o + 1] = dst[so + 1];
                dst[o + 2] = dst[so + 2];
              }
              dst[o + 3] = dst[so + 3];
            }
          }
        }
      }
    }
  },

  randomBlocks(src, dst, w, h, p, ctx) {
    copyBase(src, dst);
    const count = clamp(Math.round(num(p, 'count', 30)), 1, 400);
    const size = clamp(num(p, 'size', 12), 1, 60);
    const mode = str(p, 'mode', 'shift');
    const hue = num(p, 'hue', 300);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    if (mix <= 0) return;
    const rand = ctx.rand;
    const base = Math.max(3, Math.round(size * 0.01 * Math.min(w, h) * 1.6));
    let budget = w * h * 0.7;
    const bwLimit = Math.max(1, Math.floor(w * 0.6));
    const bhLimit = Math.max(1, Math.floor(h * 0.6));

    for (let i = 0; i < count; i++) {
      const bw = Math.min(bwLimit, Math.max(1, Math.round(base * (0.35 + rand() * 1.5))));
      const bh = Math.min(bhLimit, Math.max(1, Math.round(base * (0.35 + rand() * 1.5))));
      if (budget <= 0) break;
      budget -= bw * bh;
      const bx = Math.floor(rand() * Math.max(1, w - bw));
      const by = Math.floor(rand() * Math.max(1, h - bh));
      const ox = Math.round((rand() * 2 - 1) * bw * 1.8);
      const oy = Math.round((rand() * 2 - 1) * bh * 1.8);
      let cr = 0;
      let cg = 0;
      let cb = 0;
      if (mode === 'color' || mode === 'none') {
        if (mode === 'none') {
          cr = 5;
          cg = 2;
          cb = 10;
        } else {
          const c = hsvToRgb(hue + (rand() * 80 - 40), 0.75 + rand() * 0.25, 0.75 + rand() * 0.25);
          cr = c[0];
          cg = c[1];
          cb = c[2];
        }
      }
      const xEnd = Math.min(w, bx + bw);
      const yEnd = Math.min(h, by + bh);
      for (let y = by; y < yEnd; y++) {
        for (let x = bx; x < xEnd; x++) {
          const o = (y * w + x) * 4;
          if (mode === 'shift') {
            const sx = clamp(x + ox, 0, w - 1);
            const sy = clamp(y + oy, 0, h - 1);
            const so = (sy * w + sx) * 4;
            blend(src, dst, o, src[so], src[so + 1], src[so + 2], mix);
          } else if (mode === 'invert') {
            blend(src, dst, o, 255 - src[o], 255 - src[o + 1], 255 - src[o + 2], mix);
          } else {
            blend(src, dst, o, cr, cg, cb, mix);
          }
        }
      }
    }
  },

  noise(src, dst, w, h, p, ctx) {
    const amount = clamp(num(p, 'amount', 0.3), 0, 1);
    const cell = clamp(Math.round(num(p, 'size', 1)), 1, 8);
    const mono = bool(p, 'mono', true);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const amp = amount * 190;
    const seed = ctx.seed;

    for (let by = 0; by < h; by += cell) {
      const yEnd = Math.min(h, by + cell);
      for (let bx = 0; bx < w; bx += cell) {
        const xEnd = Math.min(w, bx + cell);
        const h1 = hash2(bx, by, seed) * 2 - 1;
        const h2 = hash2(bx, by, seed + 911) * 2 - 1;
        const h3 = hash2(bx, by, seed + 1777) * 2 - 1;
        const dr = mono ? h1 * amp : h1 * amp;
        const dg = mono ? h1 * amp : h2 * amp;
        const db = mono ? h1 * amp : h3 * amp;
        for (let y = by; y < yEnd; y++) {
          for (let x = bx; x < xEnd; x++) {
            const o = (y * w + x) * 4;
            blend(src, dst, o, src[o] + dr, src[o + 1] + dg, src[o + 2] + db, mix);
          }
        }
      }
    }
  },

  compression(src, dst, w, h, p, ctx) {
    const quality = clamp(num(p, 'quality', 6), 1, 40);
    const bs = str(p, 'blockSize', '8') === '16' ? 16 : 8;
    const chroma = clamp(num(p, 'chroma', 0.7), 0, 1);
    const amount = clamp(num(p, 'amount', 0.85), 0, 1);
    const step = 3 + Math.round(170 / quality);
    const seed = ctx.seed;

    for (let by = 0; by < h; by += bs) {
      const yEnd = Math.min(h, by + bs);
      for (let bx = 0; bx < w; bx += bs) {
        const xEnd = Math.min(w, bx + bs);
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let n = 0;
        for (let y = by; y < yEnd; y++) {
          for (let x = bx; x < xEnd; x++) {
            const o = (y * w + x) * 4;
            sr += src[o];
            sg += src[o + 1];
            sb += src[o + 2];
            n++;
          }
        }
        if (n === 0) continue;
        const avgR = sr / n;
        const avgG = sg / n;
        const avgB = sb / n;
        const avgCr = avgR - avgG;
        const avgCb = avgB - avgG;

        for (let y = by; y < yEnd; y++) {
          const edgeY = y % bs;
          for (let x = bx; x < xEnd; x++) {
            const o = (y * w + x) * 4;
            const g = src[o + 1];
            let cr = src[o] - g;
            let cb = src[o + 2] - g;
            cr += (avgCr - cr) * chroma;
            cb += (avgCb - cb) * chroma;
            let r = g + cr;
            let b = g + cb;

            const edgeX = x % bs;
            let ring = 0;
            if (edgeX === 0 || edgeY === 0) ring = step * 0.55;
            else if (edgeX === bs - 1 || edgeY === bs - 1) ring = -step * 0.55;
            ring *= hash2(x, y, seed + 55) * 0.8 + 0.4;

            r = Math.round((r + ring - 128) / step) * step + 128;
            const gg = Math.round((g + ring - 128) / step) * step + 128;
            b = Math.round((b + ring - 128) / step) * step + 128;

            blend(src, dst, o, r, gg, b, amount);
          }
        }
      }
    }
  },

  fragments(src, dst, w, h, p, ctx) {
    copyBase(src, dst);
    const count = clamp(Math.round(num(p, 'count', 10)), 1, 80);
    const dispersion = clamp(num(p, 'dispersion', 25), 0, 200);
    const chunk = clamp(num(p, 'chunk', 12), 1, 60);
    const axis = str(p, 'axis', 'both');
    if (w < 2 || h < 2) return;
    const rand = ctx.rand;

    for (let i = 0; i < count; i++) {
      const thick = Math.max(1, Math.round(chunk * (0.4 + rand() * 1.6)));
      const horizontal = axis === 'h' ? true : axis === 'v' ? false : rand() < 0.5;
      const dim = horizontal ? w : h;
      const start = Math.floor(rand() * Math.max(1, dim - thick));
      const offset = Math.round((rand() * 2 - 1) * dispersion);
      const missing = rand() < 0.07;
      if (horizontal) {
        const xEnd = Math.min(w, start + thick);
        for (let y = 0; y < h; y++) {
          const row = y * w;
          for (let x = start; x < xEnd; x++) {
            const o = (row + x) * 4;
            if (missing) {
              dst[o] = 4;
              dst[o + 1] = 2;
              dst[o + 2] = 9;
              continue;
            }
            const sx = x - offset;
            if (sx >= 0 && sx < w) {
              const so = (row + sx) * 4;
              dst[o] = src[so];
              dst[o + 1] = src[so + 1];
              dst[o + 2] = src[so + 2];
            }
          }
        }
      } else {
        const yEnd = Math.min(h, start + thick);
        for (let y = start; y < yEnd; y++) {
          const sy = y - offset;
          if (sy < 0 || sy >= h) continue;
          const row = y * w;
          const srow = sy * w;
          for (let x = 0; x < w; x++) {
            const o = (row + x) * 4;
            if (missing) {
              dst[o] = 4;
              dst[o + 1] = 2;
              dst[o + 2] = 9;
              continue;
            }
            const so = (srow + x) * 4;
            dst[o] = src[so];
            dst[o + 1] = src[so + 1];
            dst[o + 2] = src[so + 2];
          }
        }
      }
    }
  },

  repeat(src, dst, w, h, p, ctx) {
    copyBase(src, dst);
    const count = clamp(Math.round(num(p, 'count', 4)), 1, 24);
    const zoom = clamp(num(p, 'zoom', 0.8), 0.15, 2.5);
    const alpha = clamp(num(p, 'alpha', 0.85), 0, 1);
    const axis = str(p, 'axis', 'v');
    const replace = str(p, 'mode', 'overlay') === 'replace';
    if (alpha <= 0 || w < 2 || h < 2) return;
    const rand = ctx.rand;
    const factor = 1 / zoom;
    const vertical = axis !== 'h';
    const dim = vertical ? h : w;
    const band = Math.max(4, Math.round((dim * 1.3) / count));

    for (let i = 0; i < count; i++) {
      const start = Math.floor(rand() * Math.max(1, dim - Math.min(band, dim)));
      const end = Math.min(dim, start + band);
      const cx = rand() * w;
      const cy = rand() * h;
      const shift = (rand() * 2 - 1) * dim * 0.25;

      for (let a = start; a < end; a++) {
        for (let b = 0; b < (vertical ? w : h); b++) {
          const x = vertical ? b : a;
          const y = vertical ? a : b;
          let sx = cx + (x - cx) / factor;
          let sy = cy + (y - cy) / factor;
          if (vertical) sy += shift;
          else sx += shift;
          sx = clamp(Math.round(sx), 0, w - 1);
          sy = clamp(Math.round(sy), 0, h - 1);
          const o = (y * w + x) * 4;
          const so = (sy * w + sx) * 4;
          if (replace) {
            dst[o] = src[so];
            dst[o + 1] = src[so + 1];
            dst[o + 2] = src[so + 2];
          } else {
            dst[o] += (src[so] - dst[o]) * alpha;
            dst[o + 1] += (src[so + 1] - dst[o + 1]) * alpha;
            dst[o + 2] += (src[so + 2] - dst[o + 2]) * alpha;
          }
        }
      }
    }
  },

  colorBlocks(src, dst, w, h, p, ctx) {
    copyBase(src, dst);
    const count = clamp(Math.round(num(p, 'count', 30)), 1, 400);
    const size = clamp(num(p, 'size', 8), 1, 50);
    const style = str(p, 'palette', 'neon');
    const alpha = clamp(num(p, 'alpha', 0.75), 0, 1);
    const add = str(p, 'mode', 'replace') === 'add';
    if (alpha <= 0) return;
    const rand = ctx.rand;
    const pal = makePalette(ctx.seed + 17, style, 6);
    const lut = buildPaletteLut(pal);
    const base = Math.max(2, Math.round(size * 0.01 * Math.min(w, h) * 2));
    let budget = w * h * 1.8;

    for (let i = 0; i < count; i++) {
      const bw = Math.min(w, Math.max(1, Math.round(base * (0.3 + rand() * 1.7))));
      const bh = Math.min(h, Math.max(1, Math.round(base * (0.15 + rand() * 1.1))));
      if (budget <= 0) break;
      budget -= bw * bh;
      const bx = Math.floor(rand() * Math.max(1, w - bw));
      const by = Math.floor(rand() * Math.max(1, h - bh));
      const li = Math.floor(rand() * 256);
      const ci = clamp(li * 3, 0, 765);
      const sr = lut[ci];
      const sg = lut[ci + 1];
      const sb = lut[ci + 2];
      const xEnd = Math.min(w, bx + bw);
      const yEnd = Math.min(h, by + bh);
      for (let y = by; y < yEnd; y++) {
        for (let x = bx; x < xEnd; x++) {
          const o = (y * w + x) * 4;
          if (add) {
            const a = alpha * 0.8;
            dst[o] = src[o] + sr * a;
            dst[o + 1] = src[o + 1] + sg * a;
            dst[o + 2] = src[o + 2] + sb * a;
          } else {
            blend(src, dst, o, sr, sg, sb, alpha);
          }
        }
      }
    }
  },

  byteCorrupt(src, dst, w, h, p, ctx) {
    copyBase(src, dst);
    const amount = clamp(num(p, 'amount', 0.2), 0, 1);
    const bursts = clamp(Math.round(num(p, 'burst', 6)), 1, 60);
    const swap = str(p, 'mode', 'swap') === 'swap';
    const hue = num(p, 'hue', 285);
    if (amount <= 0 || w < 2 || h < 2) return;
    const rand = ctx.rand;
    const tint = hsvToRgb(hue, 0.92, 1);
    const tintMix = amount * 0.45;
    const shiftAmt = Math.round(amount * 46) + 1;

    for (let i = 0; i < bursts; i++) {
      const bandH = Math.max(1, Math.round((h / bursts) * (0.35 + rand() * 1.9)));
      const y0 = Math.floor(rand() * Math.max(1, h - bandH));
      const runLen = Math.max(2, Math.round(w * (0.08 + rand() * Math.min(1, amount * 1.4 + 0.12))));
      const x0 = Math.floor(rand() * Math.max(1, w - runLen));
      const x1 = Math.min(w, x0 + runLen);
      const y1 = Math.min(h, y0 + bandH);
      const localShift = shiftAmt + Math.round(rand() * 20);
      const tintR = tint[0];
      const tintG = tint[1];
      const tintB = tint[2];

      for (let y = y0; y < y1; y++) {
        const row = y * w;
        for (let x = x0; x < x1; x++) {
          const o = (row + x) * 4;
          let r: number;
          let g: number;
          let b: number;
          if (swap) {
            const gx = x0 + ((x - x0 + localShift) % (x1 - x0));
            const bx = x0 + ((x - x0 + (x1 - x0) - localShift) % (x1 - x0));
            r = src[o];
            g = src[(row + gx) * 4 + 1];
            b = src[(row + bx) * 4 + 2];
          } else {
            const rx = clamp(x + localShift, x0, x1 - 1);
            const bx = clamp(x - localShift, x0, x1 - 1);
            r = src[(row + rx) * 4];
            g = src[o + 1];
            b = src[(row + bx) * 4 + 2];
          }
          r += (tintR - r) * tintMix;
          g += (tintG - g) * tintMix;
          b += (tintB - b) * tintMix;
          dst[o] = r;
          dst[o + 1] = g;
          dst[o + 2] = b;
        }
      }

      // hard scanline damage inside the burst
      const lines = 1 + Math.round(amount * 6);
      for (let l = 0; l < lines; l++) {
        const ly = y0 + Math.floor(rand() * Math.max(1, y1 - y0));
        if (ly >= h) continue;
        const lx0 = x0 + Math.floor(rand() * 30);
        const lx1 = Math.min(x1, lx0 + 4 + Math.floor(rand() * 90));
        const row = ly * w;
        for (let x = lx0; x < lx1; x++) {
          const o = (row + x) * 4;
          dst[o] = tintR;
          dst[o + 1] = tintG;
          dst[o + 2] = tintB;
        }
      }
    }
  },
};
