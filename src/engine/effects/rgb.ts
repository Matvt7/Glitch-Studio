import { clamp, lerp, num, str } from '../pixels';
import type { EffectFn } from '../types';

/**
 * RGB channel effects.
 *
 * Pixel distances are scaled by the render size so the look is identical in the
 * low-res preview and in a full-resolution export.
 */
function refScale(w: number, h: number): number {
  return Math.max(0.25, Math.max(w, h) / 900);
}

function clampI(v: number, max: number): number {
  return v < 0 ? 0 : v > max - 1 ? max - 1 : v;
}

const PERMUTATIONS: Record<string, [number, number, number]> = {
  gbr: [1, 2, 0],
  brg: [2, 0, 1],
  rbg: [0, 2, 1],
  grb: [1, 0, 2],
  bgr: [2, 1, 0],
};

export const rgbEffects: Record<string, EffectFn> = {
  // Classic channel separation. The three planes are pushed 120 degrees apart,
  // so equal gains still tear the image into colored fringes.
  rgbSplit(src, dst, w, h, p) {
    const dist = num(p, 'distance', 14) * refScale(w, h);
    const angle = (num(p, 'angle', 0) * Math.PI) / 180;
    const gains = [num(p, 'red', 1), num(p, 'green', 1), num(p, 'blue', 1)];
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const bx = Math.cos(angle) * dist;
    const by = Math.sin(angle) * dist;
    const dirs = [
      [1, 0],
      [-0.5, 0.866],
      [-0.5, -0.866],
    ];
    const offs: [number, number][] = [0, 1, 2].map((i) => {
      const g = gains[i];
      const rx = (bx * dirs[i][0] - by * dirs[i][1]) * g;
      const ry = (bx * dirs[i][1] + by * dirs[i][0]) * g;
      return [Math.round(rx), Math.round(ry)];
    });
    const [ro, go, bo] = offs;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const xr = clampI(x + ro[0], w);
        const yr = clampI(y + ro[1], h);
        const xg = clampI(x + go[0], w);
        const yg = clampI(y + go[1], h);
        const xb = clampI(x + bo[0], w);
        const yb = clampI(y + bo[1], h);
        dst[o] = lerp(src[o], src[(yr * w + xr) * 4], mix);
        dst[o + 1] = lerp(src[o + 1], src[(yg * w + xg) * 4 + 1], mix);
        dst[o + 2] = lerp(src[o + 2], src[(yb * w + xb) * 4 + 2], mix);
        dst[o + 3] = src[o + 3];
      }
    }
  },

  // Radial fringing: R drifts outward, B drifts inward, G stays.
  chromatic(src, dst, w, h, p) {
    const amount = num(p, 'amount', 16) * refScale(w, h);
    const cx = num(p, 'centerX', 0.5) * (w - 1);
    const cy = num(p, 'centerY', 0.5) * (h - 1);
    const falloff = Math.max(0.05, num(p, 'falloff', 1.2));
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const halfDiag = Math.max(1, Math.hypot(w, h) * 0.5);

    for (let y = 0; y < h; y++) {
      const vy = y - cy;
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const vx = x - cx;
        const len = Math.hypot(vx, vy);
        let ux = 0;
        let uy = 0;
        if (len > 0.001) {
          ux = vx / len;
          uy = vy / len;
        }
        const t = Math.pow(clamp(len / halfDiag, 0, 1.4), falloff);
        const d = amount * (0.18 + 0.82 * t);
        const xr = clampI(Math.round(x + ux * d), w);
        const yr = clampI(Math.round(y + uy * d), h);
        const xb = clampI(Math.round(x - ux * d * 0.8), w);
        const yb = clampI(Math.round(y - uy * d * 0.8), h);
        dst[o] = lerp(src[o], src[(yr * w + xr) * 4], mix);
        dst[o + 1] = src[o + 1];
        dst[o + 2] = lerp(src[o + 2], src[(yb * w + xb) * 4 + 2], mix);
        dst[o + 3] = src[o + 3];
      }
    }
  },

  // Hard bands with per-channel offsets.
  channelRows(src, dst, w, h, p, ctx) {
    const amount = num(p, 'amount', 24) * refScale(w, h);
    const rows = Math.max(2, Math.min(240, Math.round(num(p, 'rows', 40))));
    const chaos = clamp(num(p, 'chaos', 0.6), 0, 1);
    const axis = str(p, 'axis', 'h');
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const vertical = axis === 'v';
    const span = vertical ? w : h;
    const bands = Math.max(1, Math.min(rows, span));
    const offR = new Int32Array(bands);
    const offG = new Int32Array(bands);
    const offB = new Int32Array(bands);
    for (let i = 0; i < bands; i++) {
      // chaos decides how many bands are displaced; amount how far
      const displaced = ctx.rand() < 0.2 + chaos * 0.8;
      if (!displaced) continue;
      const spread = (r: number) => Math.round((r * 2 - 1) * amount);
      offR[i] = spread(ctx.rand());
      offG[i] = spread(ctx.rand());
      offB[i] = spread(ctx.rand());
    }

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const band = vertical ? Math.min(bands - 1, Math.floor((x / w) * bands)) : Math.min(bands - 1, Math.floor((y / h) * bands));
        const xr = clampI(x + offR[band], w);
        const xg = clampI(x + offG[band], w);
        const xb = clampI(x + offB[band], w);
        dst[o] = mix >= 1 ? src[(y * w + xr) * 4] : lerp(src[o], src[(y * w + xr) * 4], mix);
        dst[o + 1] =
          mix >= 1 ? src[(y * w + xg) * 4 + 1] : lerp(src[o + 1], src[(y * w + xg) * 4 + 1], mix);
        dst[o + 2] =
          mix >= 1 ? src[(y * w + xb) * 4 + 2] : lerp(src[o + 2], src[(y * w + xb) * 4 + 2], mix);
        dst[o + 3] = src[o + 3];
      }
    }
  },

  // Block grid with independent channel offsets.
  rgbNoise(src, dst, w, h, p, ctx) {
    const block = Math.max(2, Math.round(num(p, 'size', 24) * refScale(w, h)));
    const amount = Math.max(0, Math.round(num(p, 'amount', 12) * refScale(w, h)));
    const density = clamp(num(p, 'density', 0.35), 0, 1);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const cols = Math.ceil(w / block);
    const rows = Math.ceil(h / block);
    const total = cols * rows;
    const offR = new Int32Array(total);
    const offG = new Int32Array(total);
    const offB = new Int32Array(total);
    for (let i = 0; i < total; i++) {
      if (ctx.rand() > density) continue;
      const spread = () => Math.round((ctx.rand() * 2 - 1) * amount);
      offR[i] = spread();
      offG[i] = spread();
      offB[i] = spread();
    }

    for (let y = 0; y < h; y++) {
      const by = Math.min(rows - 1, Math.floor(y / block));
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const b = by * cols + Math.min(cols - 1, Math.floor(x / block));
        const dr = offR[b];
        const dg = offG[b];
        const db = offB[b];
        if (dr === 0 && dg === 0 && db === 0) {
          dst[o] = src[o];
          dst[o + 1] = src[o + 1];
          dst[o + 2] = src[o + 2];
          dst[o + 3] = src[o + 3];
          continue;
        }
        const xr = clampI(x + dr, w);
        const xg = clampI(x + dg, w);
        const xb = clampI(x + db, w);
        const ir = (y * w + xr) * 4;
        const ig = (y * w + xg) * 4;
        const ib = (y * w + xb) * 4;
        dst[o] = lerp(src[o], src[ir], mix);
        dst[o + 1] = lerp(src[o + 1], src[ig + 1], mix);
        dst[o + 2] = lerp(src[o + 2], src[ib + 2], mix);
        dst[o + 3] = src[o + 3];
      }
    }
  },

  // Remap the RGB planes. amount 0 leaves the source untouched.
  channelSwap(src, dst, w, h, p) {
    const perm = PERMUTATIONS[str(p, 'perm', 'gbr')] || PERMUTATIONS.gbr;
    const amount = clamp(num(p, 'amount', 0.7), 0, 1);
    const map = perm;
    for (let i = 0; i < w * h * 4; i += 4) {
      const r = src[i + map[0]];
      const g = src[i + map[1]];
      const b = src[i + map[2]];
      dst[i] = lerp(src[i], r, amount);
      dst[i + 1] = lerp(src[i + 1], g, amount);
      dst[i + 2] = lerp(src[i + 2], b, amount);
      dst[i + 3] = src[i + 3];
    }
  },
};
