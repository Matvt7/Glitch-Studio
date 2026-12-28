import {
  clamp,
  clamp255,
  hash2,
  hexToRgb,
  hsvToRgb,
  luma,
  num,
  smoothstep,
  str,
} from '../pixels';
import type { EffectFn } from '../types';

const refScale = (w: number, h: number) => Math.max(0.25, Math.max(w, h) / 900);

/** Fast atan2 approximation, error around 0.0002 rad. */
function fastAtan2(y: number, x: number): number {
  const ax = x < 0 ? -x : x;
  const ay = y < 0 ? -y : y;
  const big = ax > ay;
  const d = big ? ax : ay;
  const a = d > 1e-6 ? (big ? ay / ax : ax / ay) : 0;
  const s = a * a;
  let r = ((-0.0464964749 * s + 0.15931422) * s - 0.327622764) * s * a + a;
  if (!big) r = 1.57079637 - r;
  if (x < 0) r = 3.14159274 - r;
  if (y < 0) r = -r;
  return r;
}

function blendInto(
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

// ---- Ordered dither: Bayer matrices (values 0..n*n-1) ----------------------
function makeBayer(n: number): Float32Array {
  let m = new Float32Array([0, 2, 3, 1]);
  let size = 2;
  while (size < n) {
    const next = new Float32Array(size * 2 * size * 2);
    for (let y = 0; y < size * 2; y++) {
      for (let x = 0; x < size * 2; x++) {
        const qx = x < size ? 0 : 1;
        const qy = y < size ? 0 : 1;
        const base = m[(y % size) * size + (x % size)] * 4;
        next[y * size * 2 + x] = base + (qx === 0 ? (qy === 0 ? 0 : 3) : qy === 0 ? 2 : 1);
      }
    }
    m = next;
    size *= 2;
  }
  return m;
}

const BAYER: Record<string, { n: number; m: Float32Array }> = {
  '2': { n: 2, m: makeBayer(2) },
  '4': { n: 4, m: makeBayer(4) },
  '8': { n: 8, m: makeBayer(8) },
};

const DITHER_TWO: Record<string, [number[], number[]]> = {
  mono: [
    [8, 7, 9],
    [244, 240, 230],
  ],
  magenta: [
    [12, 2, 14],
    [255, 66, 228],
  ],
  cyan: [
    [0, 10, 16],
    [90, 240, 255],
  ],
  lime: [
    [8, 10, 2],
    [176, 255, 70],
  ],
  fire: [
    [14, 2, 2],
    [255, 130, 30],
  ],
};

// ---- False color palettes --------------------------------------------------
const FC_STOPS: Record<string, number[][]> = {
  thermal: [
    [4, 2, 18],
    [72, 0, 120],
    [190, 16, 70],
    [255, 96, 10],
    [255, 214, 40],
    [255, 252, 236],
  ],
  rainbow: [
    [24, 0, 60],
    [70, 30, 220],
    [0, 150, 255],
    [40, 240, 140],
    [240, 250, 50],
    [255, 60, 40],
    [255, 245, 235],
  ],
  acid: [
    [8, 4, 12],
    [40, 255, 30],
    [200, 255, 0],
    [255, 120, 180],
    [255, 250, 240],
  ],
  vapor: [
    [10, 0, 30],
    [90, 30, 200],
    [255, 60, 210],
    [120, 240, 255],
    [255, 240, 250],
  ],
  toxic: [
    [5, 10, 5],
    [0, 120, 60],
    [130, 255, 40],
    [255, 250, 120],
    [255, 255, 250],
  ],
};

function buildStopLut(stops: number[][]): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256 * 3);
  const n = stops.length - 1;
  for (let v = 0; v < 256; v++) {
    const t = (v / 255) * n;
    const a = Math.min(n - 1, Math.floor(t));
    const f = t - a;
    const c0 = stops[a];
    const c1 = stops[a + 1];
    lut[v * 3] = c0[0] + (c1[0] - c0[0]) * f;
    lut[v * 3 + 1] = c0[1] + (c1[1] - c0[1]) * f;
    lut[v * 3 + 2] = c0[2] + (c1[2] - c0[2]) * f;
  }
  return lut;
}

const FC_LUTS: Record<string, Uint8ClampedArray> = {};
for (const key of Object.keys(FC_STOPS)) FC_LUTS[key] = buildStopLut(FC_STOPS[key]);

// ---- 5x7 bitmap font for systemText ---------------------------------------
const GLYPHS: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 14],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [31, 4, 4, 4, 4, 4, 31],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  '0': [14, 17, 19, 21, 25, 17, 14],
  '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 2, 4, 8, 31],
  '3': [30, 1, 1, 14, 1, 1, 30],
  '4': [2, 6, 10, 18, 31, 2, 2],
  '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14],
  '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14],
  '9': [14, 17, 17, 15, 1, 2, 12],
  ' ': [0, 0, 0, 0, 0, 0, 0],
  '.': [0, 0, 0, 0, 0, 6, 6],
  ':': [0, 6, 6, 0, 6, 6, 0],
  '-': [0, 0, 0, 31, 0, 0, 0],
  _: [0, 0, 0, 0, 0, 0, 31],
  '/': [1, 2, 2, 4, 8, 8, 16],
};

const PHRASES = [
  'FATAL ERROR',
  'SYSTEM HALTED',
  '0X000000F4',
  'MEMORY DUMP',
  'IRQL_NOT_LESS',
  'KERNEL PANIC',
  'SECTOR 0X7F3A',
  'BAD DRIVER',
  'CRC MISMATCH',
  'READ FAILURE',
  'DISK ERROR',
  'STACK OVERFLOW',
  'SEGFAULT 0X1C',
  'UNMOUNTABLE',
  'ACCESS DENIED',
  'BUFFER CORRUPT',
  'SIGNAL LOST',
  'HALT 0XDEAD',
  'PARITY ERROR',
  'RETRYING...',
  'NO CARRIER',
  'ADDRESS 0X3A9C',
  'PAGE FAULT',
  'BUS ERROR',
  'WRITE PROTECT',
  'TRACK 0X4B',
  'BOOT FAILURE',
  'DATA LOST',
  'PANIC 0X000E',
  'DRIVER 0XFAULT',
  'SYSTEM32 FAIL',
  'PHYSICAL MEM',
  'DUMPING 064K',
  'CONTACT ADMIN',
  'RESTART REQUIRED',
  'ERROR 0X000001',
];

export const extremeEffects: Record<string, EffectFn> = {
  slitScan(src, dst, w, h, p, ctx) {
    const count = clamp(Math.round(num(p, 'count', 14)), 2, 80);
    const stretch = clamp(num(p, 'stretch', 55), 0, 100);
    const axis = str(p, 'axis', 'v');
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    dst.set(src);
    if (mix <= 0 || stretch <= 0) return;
    const vertical = axis !== 'h';
    const span = vertical ? h : w;
    const cross = vertical ? w : h;
    const maxLen = Math.max(2, Math.round((stretch / 100) * span * 0.45));
    const rowStep = w * 4;
    let budget = w * h;
    for (let i = 0; i < count && budget > 0; i++) {
      const line = Math.floor(ctx.rand() * cross);
      const len = 1 + Math.floor(ctx.rand() * maxLen);
      const start = Math.floor(ctx.rand() * span);
      const steps = Math.min(len, Math.max(1, Math.floor(budget / cross)));
      budget -= steps * cross;
      if (vertical) {
        const srcBase = line * rowStep;
        for (let k = 0; k < steps; k++) {
          const y = (start + k) % h;
          const base = y * rowStep;
          for (let x = 0; x < w; x++) {
            const o = base + x * 4;
            const so = srcBase + x * 4;
            blendInto(src, dst, o, src[so], src[so + 1], src[so + 2], mix);
          }
        }
      } else {
        for (let k = 0; k < steps; k++) {
          const x = (start + k) % w;
          let so = line * 4;
          for (let y = 0; y < h; y++) {
            const o = y * rowStep + x * 4;
            blendInto(src, dst, o, src[so], src[so + 1], src[so + 2], mix);
            so += rowStep;
          }
        }
      }
    }
  },

  dripSmear(src, dst, w, h, p, ctx) {
    const count = clamp(Math.round(num(p, 'count', 34)), 2, 80);
    const length = clamp(num(p, 'length', 55), 5, 100);
    const amount = Math.max(0, num(p, 'amount', 55)) * refScale(w, h);
    const direction = str(p, 'direction', 'down');
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    dst.set(src);
    if (mix <= 0 || amount <= 0) return;
    const maxLen = Math.max(2, Math.round((length / 100) * h));
    const rowStep = w * 4;
    for (let i = 0; i < count; i++) {
      const x = Math.floor(ctx.rand() * w);
      const len = Math.min(h, 2 + Math.floor(ctx.rand() * maxLen));
      const y0 = Math.floor(ctx.rand() * h);
      let dir = 1;
      if (direction === 'up') dir = -1;
      else if (direction === 'both') dir = ctx.rand() < 0.5 ? 1 : -1;
      const off = Math.max(1, Math.round((0.35 + ctx.rand() * 0.65) * amount)) * dir;
      for (let k = 0; k < len; k++) {
        const sy = (y0 + k) % h;
        const ty = (((y0 + k + off) % h) + h) % h;
        const o = ty * rowStep + x * 4;
        const so = sy * rowStep + x * 4;
        blendInto(src, dst, o, src[so], src[so + 1], src[so + 2], mix);
      }
    }
  },

  blockSort(src, dst, w, h, p) {
    const size = Math.max(4, Math.round(num(p, 'size', 44) * refScale(w, h)));
    const threshold = clamp(num(p, 'threshold', 0.4), 0, 1);
    const desc = str(p, 'order', 'asc') === 'desc';
    const axis = str(p, 'axis', 'h');
    const amount = clamp(num(p, 'amount', 1), 0, 1);
    dst.set(src);
    if (amount <= 0 || w < 2 || h < 2) return;
    const th = threshold * 255;
    const KEY = 65536;
    const keys = new Float64Array(size + 1);
    const rowBuf = new Uint8ClampedArray((size + 1) * 4);
    const sortLine = (base: number, start: number, len: number, step: number): void => {
      let n = 0;
      for (let i = 0; i < len; i++) {
        const o = base + (start + i) * step;
        const l = luma(src[o], src[o + 1], src[o + 2]);
        if (l >= th) keys[n++] = Math.round(l) * KEY + i;
      }
      if (n < 2) return;
      const view = keys.subarray(0, n);
      view.sort();
      for (let k = 0; k < n; k++) {
        const ordered = desc ? n - 1 - k : k;
        const local = Math.floor(view[ordered]) % KEY;
        const so = base + (start + local) * step;
        const to = k * 4;
        rowBuf[to] = src[so];
        rowBuf[to + 1] = src[so + 1];
        rowBuf[to + 2] = src[so + 2];
        rowBuf[to + 3] = src[so + 3];
      }
      let k = 0;
      for (let i = 0; i < len && k < n; i++) {
        const o = base + (start + i) * step;
        if (luma(src[o], src[o + 1], src[o + 2]) < th) continue;
        const to = k * 4;
        if (amount >= 1) {
          dst[o] = rowBuf[to];
          dst[o + 1] = rowBuf[to + 1];
          dst[o + 2] = rowBuf[to + 2];
        } else {
          dst[o] = src[o] + (rowBuf[to] - src[o]) * amount;
          dst[o + 1] = src[o + 1] + (rowBuf[to + 1] - src[o + 1]) * amount;
          dst[o + 2] = src[o + 2] + (rowBuf[to + 2] - src[o + 2]) * amount;
        }
        k++;
      }
    };
    const rowStep = w * 4;
    const alt = axis === 'alt';
    for (let by = 0, ty = 0; ty < h; by++, ty += size) {
      const y1 = Math.min(h, ty + size);
      for (let bx = 0, tx = 0; tx < w; bx++, tx += size) {
        const x1 = Math.min(w, tx + size);
        const vertical = axis === 'v' || (alt && ((bx + by) & 1) === 1);
        if (vertical) {
          for (let x = tx; x < x1; x++) sortLine(x * 4, ty, y1 - ty, rowStep);
        } else {
          for (let y = ty; y < y1; y++) sortLine(y * rowStep, tx, x1 - tx, 4);
        }
      }
    }
  },

  tileShuffle(src, dst, w, h, p, ctx) {
    const size = Math.max(4, Math.round(num(p, 'size', 42) * refScale(w, h)));
    const density = clamp(num(p, 'density', 0.8), 0, 1);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const cols = Math.ceil(w / size);
    const rows = Math.ceil(h / size);
    const total = cols * rows;
    const perm = new Int32Array(total);
    for (let i = 0; i < total; i++) perm[i] = i;
    for (let i = total - 1; i > 0; i--) {
      const j = Math.floor(ctx.rand() * (i + 1));
      const t = perm[i];
      perm[i] = perm[j];
      perm[j] = t;
    }
    const rowStep = w * 4;
    for (let ty = 0; ty < rows; ty++) {
      const destY = ty * size;
      const dh = Math.min(size, h - destY);
      for (let tx = 0; tx < cols; tx++) {
        const destX = tx * size;
        const dw = Math.min(size, w - destX);
        const idx = ty * cols + tx;
        const from = perm[idx];
        const moved = from !== idx && hash2(tx, ty, ctx.seed) <= density;
        const sx = (from % cols) * size;
        const sy = Math.floor(from / cols) * size;
        const cw = moved ? Math.min(dw, w - sx) : 0;
        const ch = moved ? Math.min(dh, h - sy) : 0;
        for (let y = 0; y < dh; y++) {
          const base = (destY + y) * rowStep + destX * 4;
          if (!moved || y >= ch) {
            dst.set(src.subarray(base, base + dw * 4), base);
            continue;
          }
          const sBase = (sy + y) * rowStep + sx * 4;
          if (mix >= 1 && cw === dw) {
            dst.set(src.subarray(sBase, sBase + dw * 4), base);
          } else {
            for (let x = 0; x < dw; x++) {
              const o = base + x * 4;
              if (x < cw) {
                const so = sBase + x * 4;
                blendInto(src, dst, o, src[so], src[so + 1], src[so + 2], mix);
              } else {
                dst[o] = src[o];
                dst[o + 1] = src[o + 1];
                dst[o + 2] = src[o + 2];
                dst[o + 3] = src[o + 3];
              }
            }
          }
        }
      }
    }
  },

  interlace(src, dst, w, h, p, ctx) {
    dst.set(src);
    const spacing = clamp(Math.round(num(p, 'spacing', 3)), 2, 24);
    const thickness = clamp(Math.round(num(p, 'thickness', 1)), 1, 12);
    const shiftAmt = Math.max(0, num(p, 'shift', 26)) * refScale(w, h);
    const jitter = clamp(num(p, 'jitter', 0.5), 0, 1);
    const axis = str(p, 'axis', 'h');
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    if (mix <= 0 || shiftAmt <= 0) return;
    const vertical = axis === 'v';
    const span = vertical ? w : h;
    const rowStep = w * 4;
    const bands = Math.ceil(span / spacing);
    for (let i = 0; i < bands; i++) {
      const start = i * spacing;
      const alt = i % 2 === 0 ? 1 : -1;
      const rnd = hash2(i, 3, ctx.seed) * 2 - 1;
      const off = Math.round(shiftAmt * (alt * (1 - jitter) + rnd * jitter));
      if (off === 0) continue;
      const end = Math.min(span, start + thickness);
      for (let s = start; s < end; s++) {
        if (vertical) {
          for (let y = 0; y < h; y++) {
            let sy = y - off;
            if (sy < 0) sy = 0;
            else if (sy >= h) sy = h - 1;
            const o = y * rowStep + s * 4;
            const so = sy * rowStep + s * 4;
            blendInto(src, dst, o, src[so], src[so + 1], src[so + 2], mix);
          }
        } else {
          const base = s * rowStep;
          for (let x = 0; x < w; x++) {
            let sx = x - off;
            if (sx < 0) sx = 0;
            else if (sx >= w) sx = w - 1;
            const o = base + x * 4;
            const so = base + sx * 4;
            blendInto(src, dst, o, src[so], src[so + 1], src[so + 2], mix);
          }
        }
      }
    }
  },

  bandFlip(src, dst, w, h, p, ctx) {
    dst.set(src);
    const count = clamp(Math.round(num(p, 'count', 10)), 2, 60);
    const thickness = clamp(Math.round(num(p, 'thickness', 8)), 1, 40);
    const mode = str(p, 'mode', 'flip');
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    if (mix <= 0) return;
    const half = Math.ceil(w / 2) - 1;
    const rowStep = w * 4;
    for (let i = 0; i < count; i++) {
      const y0 = Math.floor(ctx.rand() * h);
      const hh = Math.min(h - y0, 1 + Math.floor(ctx.rand() * thickness));
      const center = Math.floor(ctx.rand() * w);
      for (let y = y0; y < y0 + hh; y++) {
        const base = y * rowStep;
        if (mode === 'flip') {
          for (let x = 0; x < w; x++) {
            const so = base + (w - 1 - x) * 4;
            blendInto(src, dst, base + x * 4, src[so], src[so + 1], src[so + 2], mix);
          }
        } else if (mode === 'mirror') {
          for (let x = 0; x < w; x++) {
            const sx = x <= half ? x : w - 1 - x;
            const so = base + sx * 4;
            blendInto(src, dst, base + x * 4, src[so], src[so + 1], src[so + 2], mix);
          }
        } else {
          const so = base + center * 4;
          const r = src[so];
          const g = src[so + 1];
          const b = src[so + 2];
          for (let x = 0; x < w; x++) {
            blendInto(src, dst, base + x * 4, r, g, b, mix);
          }
        }
      }
    }
  },

  kaleidoscope(src, dst, w, h, p) {
    const segments = clamp(Math.round(num(p, 'segments', 6)), 2, 16);
    const angle = (num(p, 'angle', 0) * Math.PI) / 180;
    const cx = clamp(num(p, 'centerX', 0.5), 0, 1) * w;
    const cy = clamp(num(p, 'centerY', 0.5), 0, 1) * h;
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const sector = (Math.PI * 2) / segments;
    const half = sector * 0.5;
    // Precompute cos/sin of the folded angle: avoids trig calls per pixel.
    const N = 720;
    const cosT = new Float32Array(N + 1);
    const sinT = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * half;
      cosT[i] = Math.cos(t);
      sinT[i] = Math.sin(t);
    }
    const lutScale = N / half;
    const rowStep = w * 4;
    for (let y = 0; y < h; y++) {
      const dy = y - cy;
      for (let x = 0; x < w; x++) {
        const dx = x - cx;
        const r = Math.sqrt(dx * dx + dy * dy);
        let t = fastAtan2(dy, dx) + angle;
        t = ((t % sector) + sector) % sector;
        if (t > half) t = sector - t;
        let li = (t * lutScale) | 0;
        if (li > N) li = N;
        let sx = Math.round(cx + cosT[li] * r);
        let sy = Math.round(cy + sinT[li] * r);
        if (sx < 0) sx = 0;
        else if (sx >= w) sx = w - 1;
        if (sy < 0) sy = 0;
        else if (sy >= h) sy = h - 1;
        const o = y * rowStep + x * 4;
        const so = sy * rowStep + sx * 4;
        blendInto(src, dst, o, src[so], src[so + 1], src[so + 2], mix);
      }
    }
  },

  confetti(src, dst, w, h, p, ctx) {
    dst.set(src);
    const count = clamp(Math.round(num(p, 'count', 10)), 1, 40);
    const size = clamp(num(p, 'size', 44) * refScale(w, h), 2, 180);
    const density = clamp(num(p, 'density', 0.65), 0, 1);
    const palette = str(p, 'palette', 'rgb');
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    if (mix <= 0 || density <= 0) return;
    const HUES: Record<string, number[]> = {
      rgb: [0, 30, 55, 120, 170, 200, 240, 280, 310, 335],
      neon: [305, 188, 268, 218, 330, 160],
      acid: [78, 105, 55, 42, 0, 320],
      ice: [186, 205, 236, 262, 300, 150],
    };
    const hues = HUES[palette] || HUES.rgb;
    const swatches: number[][] = [];
    for (let i = 0; i < 24; i++) {
      const hh = hues[i % hues.length] + (hash2(i, 5, ctx.seed) * 30 - 15);
      swatches.push([
        ...hsvToRgb(hh, 0.75 + hash2(i, 9, ctx.seed) * 0.25, 0.85 + hash2(i, 13, ctx.seed) * 0.15),
      ]);
    }
    let visits = Math.floor(w * h * 1.5);
    const rowStep = w * 4;
    for (let i = 0; i < count && visits > 0; i++) {
      const cx = Math.floor(ctx.rand() * w);
      const cy = Math.floor(ctx.rand() * h);
      const rad = Math.max(1, Math.round(size * (0.35 + ctx.rand() * 1.1)));
      const core = rad * rad;
      const x0 = Math.max(0, cx - rad);
      const x1 = Math.min(w - 1, cx + rad);
      const y0 = Math.max(0, cy - rad);
      const y1 = Math.min(h - 1, cy + rad);
      const seedA = ctx.seed + i * 131;
      const seedB = ctx.seed + 17 + i * 53;
      const seedC = ctx.seed + 41 + i * 17;
      for (let y = y0; y <= y1 && visits > 0; y++) {
        const dyy = y - cy;
        const base = y * rowStep;
        for (let x = x0; x <= x1 && visits > 0; x++) {
          visits--;
          const dxx = x - cx;
          const keep = 1 - (dxx * dxx + dyy * dyy) / core;
          if (keep <= 0) continue;
          if (hash2(x, y, seedA) > density * keep) continue;
          const pick = hash2(x, y, seedB);
          const sw = swatches[Math.floor(hash2(x, y, seedC) * swatches.length) % swatches.length];
          let r = sw[0];
          let g = sw[1];
          let b = sw[2];
          if (pick < 0.1) {
            r = 250;
            g = 248;
            b = 240;
          } else if (pick < 0.16) {
            r = 8;
            g = 6;
            b = 10;
          }
          blendInto(src, dst, base + x * 4, r, g, b, mix);
        }
      }
    }
  },

  deadLines(src, dst, w, h, p, ctx) {
    dst.set(src);
    const count = clamp(Math.round(num(p, 'count', 36)), 1, 160);
    const thickness = clamp(Math.round(num(p, 'thickness', 1)), 1, 6);
    const mode = str(p, 'mode', 'mixed');
    const axis = str(p, 'axis', 'h');
    const opacity = clamp(num(p, 'opacity', 0.9), 0, 1);
    if (opacity <= 0) return;
    const rowStep = w * 4;
    for (let i = 0; i < count; i++) {
      let kind = mode;
      if (mode === 'mixed') {
        const r = ctx.rand();
        kind = r < 0.34 ? 'rgb' : r < 0.67 ? 'mono' : 'static';
      }
      const horizontal = axis === 'h' ? true : axis === 'v' ? false : ctx.rand() < 0.7;
      let cr = 250;
      let cg = 246;
      let cb = 236;
      if (kind === 'rgb') {
        const r = ctx.rand();
        if (r < 0.3) {
          cr = 255;
          cg = 24;
          cb = 30;
        } else if (r < 0.6) {
          cr = 32;
          cg = 255;
          cb = 90;
        } else if (r < 0.85) {
          cr = 40;
          cg = 96;
          cb = 255;
        } else {
          cr = 255;
          cg = 40;
          cb = 220;
        }
      } else if (kind === 'mono') {
        if (ctx.rand() < 0.5) {
          cr = 6;
          cg = 5;
          cb = 8;
        }
      }
      const th = Math.min(thickness, 1 + Math.floor(ctx.rand() * thickness));
      const span = horizontal ? h : w;
      const cross = horizontal ? w : h;
      const start = Math.floor(ctx.rand() * span);
      const seed = ctx.seed + i * 37;
      for (let k = 0; k < th; k++) {
        const line = (start + k) % span;
        for (let c = 0; c < cross; c++) {
          const x = horizontal ? c : line;
          const y = horizontal ? line : c;
          if (hash2(x, y, seed) > 0.94) continue;
          const o = y * rowStep + x * 4;
          let r = cr;
          let g = cg;
          let b = cb;
          if (kind === 'static') {
            const n = Math.round(hash2(x, y, seed + 91) * 255);
            r = n;
            g = n;
            b = n;
          }
          dst[o] = src[o] + (r - src[o]) * opacity;
          dst[o + 1] = src[o + 1] + (g - src[o + 1]) * opacity;
          dst[o + 2] = src[o + 2] + (b - src[o + 2]) * opacity;
          dst[o + 3] = src[o + 3];
        }
      }
    }
  },

  systemText(src, dst, w, h, p, ctx) {
    const lines = clamp(Math.round(num(p, 'lines', 16)), 1, 60);
    const size = clamp(Math.round(num(p, 'size', 2)), 1, 5);
    const tone = str(p, 'tone', 'light');
    const opacity = clamp(num(p, 'opacity', 0.9), 0, 1);
    dst.set(src);
    if (opacity <= 0) return;
    const TONES: Record<string, [number, number, number]> = {
      light: [244, 240, 230],
      pink: [255, 90, 225],
      green: [150, 255, 80],
      amber: [255, 170, 40],
      dark: [8, 6, 10],
    };
    const fixed = TONES[tone] || null;
    const charW = 6 * size;
    const charH = 8 * size;
    const lineH = charH + Math.max(1, Math.floor(charH * 0.35));
    const maxChars = Math.max(1, Math.floor((w + charW) / charW));
    const rowStep = w * 4;
    const space = GLYPHS[' '];
    let y = Math.floor(ctx.rand() * lineH) - lineH;
    for (let l = 0; l < lines && y < h; l++) {
      let text = PHRASES[Math.floor(ctx.rand() * PHRASES.length)];
      if (text.length > maxChars) text = text.slice(0, maxChars);
      const x0 = Math.floor(ctx.rand() * Math.max(1, w * 0.3));
      for (let ci = 0; ci < text.length; ci++) {
        const glyph = GLYPHS[text[ci]] || space;
        const gx = x0 + ci * charW;
        if (gx >= w || gx + charW < 0) continue;
        for (let gy = 0; gy < 7; gy++) {
          const bits = glyph[gy];
          if (!bits) continue;
          for (let gxx = 0; gxx < 5; gxx++) {
            if (!(bits & (1 << (4 - gxx)))) continue;
            const px0 = gx + gxx * size;
            const py0 = y + gy * size;
            for (let dy = 0; dy < size; dy++) {
              const py = py0 + dy;
              if (py < 0 || py >= h) continue;
              const base = py * rowStep;
              for (let dx = 0; dx < size; dx++) {
                const px = px0 + dx;
                if (px < 0 || px >= w) continue;
                const o = base + px * 4;
                let r: number;
                let g: number;
                let b: number;
                if (fixed) {
                  r = fixed[0];
                  g = fixed[1];
                  b = fixed[2];
                } else if (luma(src[o], src[o + 1], src[o + 2]) > 128) {
                  r = 8;
                  g = 6;
                  b = 10;
                } else {
                  r = 244;
                  g = 240;
                  b = 230;
                }
                const t = opacity * (0.7 + 0.3 * hash2(px, py, ctx.seed + l * 17));
                dst[o] = src[o] + (r - src[o]) * t;
                dst[o + 1] = src[o + 1] + (g - src[o + 1]) * t;
                dst[o + 2] = src[o + 2] + (b - src[o + 2]) * t;
              }
            }
          }
        }
      }
      y += lineH;
    }
  },

  dither(src, dst, w, h, p) {
    const mKey = str(p, 'matrix', '4');
    const bay = BAYER[mKey] || BAYER['4'];
    const palette = str(p, 'palette', 'mono');
    const amount = clamp(num(p, 'amount', 1), 0, 1);
    if (amount <= 0) {
      dst.set(src);
      return;
    }
    const n = bay.n;
    const m = bay.m;
    const mask = n - 1;
    const inv = 255 / (n * n);
    const rowStep = w * 4;
    if (palette === 'rgb') {
      for (let y = 0; y < h; y++) {
        const rowM = (y & mask) * n;
        const base = y * rowStep;
        for (let x = 0; x < w; x++) {
          const th = (m[rowM + (x & mask)] + 0.5) * inv;
          const o = base + x * 4;
          const r = src[o] > th ? 255 : 0;
          const g = src[o + 1] > th ? 255 : 0;
          const b = src[o + 2] > th ? 255 : 0;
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
      return;
    }
    const pair = DITHER_TWO[palette] || DITHER_TWO.mono;
    const dark = pair[0];
    const light = pair[1];
    for (let y = 0; y < h; y++) {
      const rowM = (y & mask) * n;
      const base = y * rowStep;
      for (let x = 0; x < w; x++) {
        const th = (m[rowM + (x & mask)] + 0.5) * inv;
        const o = base + x * 4;
        const on = luma(src[o], src[o + 1], src[o + 2]) > th;
        const r = on ? light[0] : dark[0];
        const g = on ? light[1] : dark[1];
        const b = on ? light[2] : dark[2];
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

  noiseThreshold(src, dst, w, h, p, ctx) {
    const lv = clamp(num(p, 'level', 0.5), 0, 1);
    const grain = clamp(num(p, 'grain', 0.5), 0, 1);
    const size = clamp(Math.round(num(p, 'size', 2)), 1, 8);
    const dark = hexToRgb(str(p, 'dark', '#08060a'));
    const light = hexToRgb(str(p, 'light', '#f4f0e6'));
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    if (mix <= 0) {
      dst.set(src);
      return;
    }
    const rowStep = w * 4;
    for (let by = 0; by * size < h; by++) {
      const y0 = by * size;
      const y1 = Math.min(h, y0 + size);
      for (let bx = 0; bx * size < w; bx++) {
        const x0 = bx * size;
        const x1 = Math.min(w, x0 + size);
        const n = (hash2(bx, by, ctx.seed) - 0.5) * grain * 0.95;
        for (let y = y0; y < y1; y++) {
          const base = y * rowStep;
          for (let x = x0; x < x1; x++) {
            const o = base + x * 4;
            const on = luma(src[o], src[o + 1], src[o + 2]) / 255 + n > lv;
            const r = on ? light[0] : dark[0];
            const g = on ? light[1] : dark[1];
            const b = on ? light[2] : dark[2];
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

  blowout(src, dst, w, h, p) {
    const level = clamp(num(p, 'level', 0.5), 0, 1);
    const gain = clamp(num(p, 'gain', 2.2), 0.5, 4);
    const tint = hsvToRgb(num(p, 'tint', 300), 0.9, 1);
    const fringe = clamp(num(p, 'fringe', 0.2), 0, 0.5);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const lut = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) {
      lut[v] = clamp255(((v / 255 - 0.5) * gain + 0.5) * 255);
    }
    const lo = level * 0.5;
    const fr = tint[0] * fringe;
    const fg = tint[1] * fringe;
    const fb = tint[2] * fringe;
    const invSpan = level > 0.02 ? 1 / (1 - level + 1e-6) : 50;
    for (let i = 0; i < src.length; i += 4) {
      const r0 = lut[src[i]];
      const g0 = lut[src[i + 1]];
      const b0 = lut[src[i + 2]];
      const m = Math.max(r0, g0, b0) / 255;
      let k = m > level ? (m - level) * invSpan : 0;
      if (k > 1) k = 1;
      let r = r0 + (255 - r0) * k;
      let g = g0 + (255 - g0) * k;
      let b = b0 + (255 - b0) * k;
      if (fringe > 0) {
        const l = luma(r0, g0, b0) / 255;
        const band = smoothstep(lo, lo + 0.09, l) * (1 - smoothstep(level - 0.07, level + 0.02, l));
        r += fr * band * 255;
        g += fg * band * 255;
        b += fb * band * 255;
      }
      r = clamp255(r);
      g = clamp255(g);
      b = clamp255(b);
      if (mix >= 1) {
        dst[i] = r;
        dst[i + 1] = g;
        dst[i + 2] = b;
      } else {
        dst[i] = src[i] + (r - src[i]) * mix;
        dst[i + 1] = src[i + 1] + (g - src[i + 1]) * mix;
        dst[i + 2] = src[i + 2] + (b - src[i + 2]) * mix;
      }
      dst[i + 3] = src[i + 3];
    }
  },

  falseColor(src, dst, w, h, p) {
    const palette = str(p, 'palette', 'thermal');
    const cycle = clamp(num(p, 'cycle', 1), 0.2, 4);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const lut = FC_LUTS[palette] || FC_LUTS.thermal;
    for (let i = 0; i < src.length; i += 4) {
      let l = Math.round(luma(src[i], src[i + 1], src[i + 2]) * cycle);
      if (l > 255) l = 255;
      const j = l * 3;
      const r = lut[j];
      const g = lut[j + 1];
      const b = lut[j + 2];
      if (mix >= 1) {
        dst[i] = r;
        dst[i + 1] = g;
        dst[i + 2] = b;
      } else {
        dst[i] = src[i] + (r - src[i]) * mix;
        dst[i + 1] = src[i + 1] + (g - src[i + 1]) * mix;
        dst[i + 2] = src[i + 2] + (b - src[i + 2]) * mix;
      }
      dst[i + 3] = src[i + 3];
    }
  },

  edgeGlow(src, dst, w, h, p) {
    const strength = clamp(num(p, 'strength', 1.4), 0.1, 5);
    const hue = num(p, 'hue', 300);
    const amount = clamp(num(p, 'amount', 0.85), 0, 1);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const tint = hsvToRgb(hue, 0.92, 1);
    const n = w * h;
    const lum = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      lum[i] = luma(src[o], src[o + 1], src[o + 2]);
    }
    const k = (strength * 0.5) / 255;
    const dim = 1 - amount * 0.45;
    const tr = tint[0] * 255 * amount;
    const tg = tint[1] * 255 * amount;
    const tb = tint[2] * 255 * amount;
    const rowStep = w * 4;
    for (let y = 0; y < h; y++) {
      const ym = (y > 0 ? y - 1 : 0) * w;
      const yc = y * w;
      const yp = (y < h - 1 ? y + 1 : h - 1) * w;
      for (let x = 0; x < w; x++) {
        const xm = x > 0 ? x - 1 : 0;
        const xp = x < w - 1 ? x + 1 : w - 1;
        const gx =
          lum[ym + xp] + 2 * lum[yc + xp] + lum[yp + xp] -
          lum[ym + xm] - 2 * lum[yc + xm] - lum[yp + xm];
        const gy =
          lum[yp + xm] + 2 * lum[yp + x] + lum[yp + xp] -
          lum[ym + xm] - 2 * lum[ym + x] - lum[ym + xp];
        let e = (Math.abs(gx) + Math.abs(gy)) * k;
        if (e > 1) e = 1;
        const o = y * rowStep + x * 4;
        const r = clamp255(src[o] * dim + tr * e);
        const g = clamp255(src[o + 1] * dim + tg * e);
        const b = clamp255(src[o + 2] * dim + tb * e);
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

  channelCrush(src, dst, w, h, p) {
    const rn = clamp(Math.round(num(p, 'red', 4)), 2, 16);
    const gn = clamp(Math.round(num(p, 'green', 6)), 2, 16);
    const bn = clamp(Math.round(num(p, 'blue', 3)), 2, 16);
    const amount = clamp(num(p, 'amount', 1), 0, 1);
    if (amount <= 0) {
      dst.set(src);
      return;
    }
    const lutR = new Uint8ClampedArray(256);
    const lutG = new Uint8ClampedArray(256);
    const lutB = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) {
      lutR[v] = Math.round((Math.round((v / 255) * (rn - 1)) / (rn - 1)) * 255);
      lutG[v] = Math.round((Math.round((v / 255) * (gn - 1)) / (gn - 1)) * 255);
      lutB[v] = Math.round((Math.round((v / 255) * (bn - 1)) / (bn - 1)) * 255);
    }
    if (amount >= 1) {
      for (let i = 0; i < src.length; i += 4) {
        dst[i] = lutR[src[i]];
        dst[i + 1] = lutG[src[i + 1]];
        dst[i + 2] = lutB[src[i + 2]];
        dst[i + 3] = src[i + 3];
      }
      return;
    }
    for (let i = 0; i < src.length; i += 4) {
      dst[i] = src[i] + (lutR[src[i]] - src[i]) * amount;
      dst[i + 1] = src[i + 1] + (lutG[src[i + 1]] - src[i + 1]) * amount;
      dst[i + 2] = src[i + 2] + (lutB[src[i + 2]] - src[i + 2]) * amount;
      dst[i + 3] = src[i + 3];
    }
  },
};
