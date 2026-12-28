import { clamp, clamp255, hash2, hexToRgb, luma, num, smoothstep, str } from '../pixels';
import type { EffectFn } from '../types';

const hueScratch = new Float64Array(3);

/** Vivid ink hues (degrees) used by the burst shards. */
const BURST_HUES: Record<string, number[]> = {
  neon: [312, 188, 332, 354, 46, 268],
  acid: [86, 344, 50, 0, 318, 190],
  ice: [188, 204, 236, 262, 300, 152],
};

/** Write a pure, saturated hue (hue6 in 0..6, val 0..1) into hueScratch. */
function pureHue(hue6: number, val: number): void {
  const h = ((hue6 % 6) + 6) % 6;
  const x = 1 - Math.abs((h % 2) - 1);
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 1) {
    r = 1;
    g = x;
  } else if (h < 2) {
    r = x;
    g = 1;
  } else if (h < 3) {
    g = 1;
    b = x;
  } else if (h < 4) {
    g = x;
    b = 1;
  } else if (h < 5) {
    r = x;
    b = 1;
  } else {
    r = 1;
    b = x;
  }
  hueScratch[0] = r * 255 * val;
  hueScratch[1] = g * 255 * val;
  hueScratch[2] = b * 255 * val;
}

/** Blend a color into dst at byte offset o. Alpha is left untouched. */
function putBlend(
  dst: Uint8ClampedArray,
  o: number,
  r: number,
  g: number,
  b: number,
  t: number,
): void {
  if (t <= 0) return;
  const k = t >= 1 ? 1 : t;
  dst[o] += (r - dst[o]) * k;
  dst[o + 1] += (g - dst[o + 1]) * k;
  dst[o + 2] += (b - dst[o + 2]) * k;
}

/** Fill a soft-edged dot for drip beads and splatter. */
function fillBead(
  dst: Uint8ClampedArray,
  w: number,
  h: number,
  cx: number,
  cy: number,
  rad: number,
  cr: number,
  cg: number,
  cb: number,
  alpha: number,
): void {
  const x0 = Math.max(0, Math.floor(cx - rad - 1));
  const x1 = Math.min(w - 1, Math.ceil(cx + rad + 1));
  const y0 = Math.max(0, Math.floor(cy - rad - 1));
  const y1 = Math.min(h - 1, Math.ceil(cy + rad + 1));
  const r2 = rad * rad;
  for (let y = y0; y <= y1; y++) {
    const dy = y - cy;
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const d2 = dx * dx + dy * dy;
      if (d2 > r2 + rad) continue;
      const t = 1 - smoothstep(r2 * 0.55, r2 + rad * 0.8, d2);
      putBlend(dst, (y * w + x) * 4, cr, cg, cb, alpha * t);
    }
  }
}

export const inkEffects: Record<string, EffectFn> = {
  inkPaper(src, dst, w, h, p, ctx) {
    const paperT = clamp(num(p, 'paper', 0.62), 0.15, 0.98) * 255;
    const inkT = clamp(num(p, 'ink', 0.3), 0.02, 0.7) * 255;
    const color = clamp(num(p, 'color', 0.9), 0, 1);
    const dither = clamp(num(p, 'dither', 0.45), 0, 1);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    const [dr, dg, db] = hexToRgb(str(p, 'dark', '#0b0a0d'));
    const [lr, lg, lb] = hexToRgb(str(p, 'light', '#f5f2ea'));
    const seed = ctx.seed | 0;
    const midT = inkT + (paperT - inkT) * 0.35;
    const nAmp = dither * 90;

    for (let y = 0; y < h; y++) {
      let o = y * w * 4;
      for (let x = 0; x < w; x++, o += 4) {
      const r = src[o];
      const g = src[o + 1];
      const b = src[o + 2];
      const l = luma(r, g, b);
      const mx = r > g ? (r > b ? r : b) : g > b ? g : b;
      const mn = r < g ? (r < b ? r : b) : g < b ? g : b;
      const delta = mx - mn;
      const sat = mx > 0 ? delta / mx : 0;
      const accW =
        color * smoothstep(0.3, 0.56, sat) * smoothstep(0.2, 0.44, mx / 255);
      const noise = (hash2(x, y, seed) - 0.5) * nAmp;

      let nr: number;
      let ng: number;
      let nb: number;
      if (l + noise * 0.3 >= paperT) {
        nr = lr;
        ng = lg;
        nb = lb;
      } else if (l + noise * 0.3 <= inkT) {
        nr = dr;
        ng = dg;
        nb = db;
      } else if (l + noise >= midT) {
        nr = lr;
        ng = lg;
        nb = lb;
      } else {
        nr = dr;
        ng = dg;
        nb = db;
      }

      if (accW > 0.002) {
        let hue6 = 0;
        if (delta > 0) {
          if (mx === r) {
            hue6 = (g - b) / delta;
            if (hue6 < 0) hue6 += 6;
          } else if (mx === g) {
            hue6 = (b - r) / delta + 2;
          } else {
            hue6 = (r - g) / delta + 4;
          }
        }
        pureHue(hue6, 0.76 + 0.24 * (mx / 255));
        nr += (hueScratch[0] - nr) * accW;
        ng += (hueScratch[1] - ng) * accW;
        nb += (hueScratch[2] - nb) * accW;
      }

      if (mix >= 0.999) {
        dst[o] = clamp255(nr);
        dst[o + 1] = clamp255(ng);
        dst[o + 2] = clamp255(nb);
      } else {
        dst[o] = clamp255(r + (nr - r) * mix);
        dst[o + 1] = clamp255(g + (ng - g) * mix);
        dst[o + 2] = clamp255(b + (nb - b) * mix);
      }
      dst[o + 3] = src[o + 3];
      }
    }
  },

  inkBurst(src, dst, w, h, p, ctx) {
    dst.set(src);
    const count = clamp(Math.round(num(p, 'count', 96)), 1, 300);
    const lengthPct = clamp(num(p, 'length', 55), 1, 100);
    const spreadDeg = clamp(num(p, 'spread', 360), 4, 360);
    const baseAngle = (num(p, 'angle', 0) * Math.PI) / 180;
    const chaos = clamp(num(p, 'chaos', 0.6), 0, 1);
    const thickness = clamp(num(p, 'thickness', 3.2), 0.4, 14);
    const opacity = clamp(num(p, 'opacity', 0.92), 0, 1);
    const paletteStyle = str(p, 'palette', 'neon');
    const cx = clamp(num(p, 'centerX', 0.5), 0, 1) * w;
    const cy = clamp(num(p, 'centerY', 0.5), 0, 1) * h;
    if (opacity <= 0 || w < 1 || h < 1) return;

    const maxDim = Math.max(w, h);
    const scale = Math.max(0.5, maxDim / 900);
    const maxLen = (lengthPct / 100) * Math.hypot(w, h) * 0.72;
    const fullCircle = spreadDeg >= 359.5;
    const spread = fullCircle ? Math.PI * 2 : (spreadDeg * Math.PI) / 180;
    const mono = paletteStyle === 'mono';
    const hues = BURST_HUES[paletteStyle] || BURST_HUES.neon;
    const rand = ctx.rand;
    const INK_R = 10;
    const INK_G = 9;
    const INK_B = 12;
    const PAPER_R = 246;
    const PAPER_G = 243;
    const PAPER_B = 236;

    for (let i = 0; i < count; i++) {
      const t = rand();
      const ang = fullCircle
        ? baseAngle + t * Math.PI * 2
        : baseAngle + (t - 0.5) * spread;
      const lenRoll = Math.pow(rand(), 0.85 + chaos * 1.0);
      const len = Math.max(5 * scale, maxLen * (0.1 + 0.9 * lenRoll));
      const r0 = maxLen * chaos * 0.45 * Math.pow(rand(), 1.4);
      const halfW = Math.max(
        0.45,
        thickness * scale * (0.3 + rand() * 1.6) * (0.45 + 0.55 * (1 - lenRoll)),
      );
      const bend = (rand() * 2 - 1) * chaos * 0.5;

      let cr: number;
      let cg: number;
      let cb: number;
      const pick = rand();
      if (mono) {
        if (pick < 0.58) {
          cr = INK_R;
          cg = INK_G;
          cb = INK_B;
        } else {
          cr = PAPER_R;
          cg = PAPER_G;
          cb = PAPER_B;
        }
      } else if (pick < 0.42) {
        cr = INK_R;
        cg = INK_G;
        cb = INK_B;
      } else if (pick < 0.86) {
        const hue = hues[Math.floor(rand() * hues.length) % hues.length] + (rand() * 2 - 1) * 14;
        pureHue(hue / 60, 0.82 + rand() * 0.18);
        cr = hueScratch[0];
        cg = hueScratch[1];
        cb = hueScratch[2];
      } else {
        cr = PAPER_R;
        cg = PAPER_G;
        cb = PAPER_B;
      }
      const alpha = opacity * (0.5 + rand() * 0.5);
      const steps = Math.max(2, Math.ceil(len));

      for (let s = 0; s <= steps; s++) {
        const f = s / steps;
        const a2 = ang + bend * f * f;
        const dx = Math.cos(a2);
        const dy = Math.sin(a2);
        const rr = r0 + f * len;
        const px = cx + dx * rr;
        const py = cy + dy * rr;
        if (px < -halfW - 2 || py < -halfW - 2 || px > w + halfW + 2 || py > h + halfW + 2) {
          continue;
        }
        const hw = halfW * Math.pow(1 - f, 0.8) + 0.3;
        const ux = -dy;
        const uy = dx;
        const ks = Math.ceil(hw / 0.7);
        for (let kk = -ks; kk <= ks; kk++) {
          const k = kk * 0.7;
          if (Math.abs(k) > hw) continue;
          const xi = Math.round(px + ux * k);
          const yi = Math.round(py + uy * k);
          if (xi < 0 || yi < 0 || xi >= w || yi >= h) continue;
          const edge = 1 - Math.abs(k) / (hw + 0.4);
          putBlend(dst, (yi * w + xi) * 4, cr, cg, cb, alpha * (0.55 + 0.45 * edge));
        }
      }
    }
  },

  inkDrips(src, dst, w, h, p, ctx) {
    dst.set(src);
    const count = clamp(Math.round(num(p, 'count', 42)), 1, 200);
    const lengthPct = clamp(num(p, 'length', 60), 1, 100) / 100;
    const width = clamp(num(p, 'width', 5), 1, 18);
    const opacity = clamp(num(p, 'opacity', 0.92), 0, 1);
    const direction = str(p, 'direction', 'down');
    if (opacity <= 0 || w < 1 || h < 2) return;

    const rand = ctx.rand;
    const scale = Math.max(0.5, Math.max(w, h) / 900);
    const maxLen = h * lengthPct;

    for (let i = 0; i < count; i++) {
      // Pick a seed pixel that holds ink or a strong color.
      let sx = 0;
      let sy = 0;
      let br = 0;
      let bg = 0;
      let bb = 0;
      let best = -2;
      for (let tries = 0; tries < 6; tries++) {
        const tx = Math.floor(rand() * w);
        const ty = Math.floor(rand() * h);
        const o = (ty * w + tx) * 4;
        const r = src[o];
        const g = src[o + 1];
        const b = src[o + 2];
        const mx = r > g ? (r > b ? r : b) : g > b ? g : b;
        const mn = r < g ? (r < b ? r : b) : g < b ? g : b;
        const sat = mx > 0 ? (mx - mn) / mx : 0;
        const score = (1 - luma(r, g, b) / 255) * 0.75 + sat * 1.2 + rand() * 0.15;
        if (score > best) {
          best = score;
          sx = tx;
          sy = ty;
          br = r;
          bg = g;
          bb = b;
        }
      }

      const mx = br > bg ? (br > bb ? br : bb) : bg > bb ? bg : bb;
      const mn = br < bg ? (br < bb ? br : bb) : bg < bb ? bg : bb;
      const delta = mx - mn;
      const sat = mx > 0 ? delta / mx : 0;

      let cr = 10;
      let cg = 9;
      let cb = 12;
      if (sat > 0.34 && mx > 76) {
        let hue6 = 0;
        if (delta > 0) {
          if (mx === br) {
            hue6 = (bg - bb) / delta;
            if (hue6 < 0) hue6 += 6;
          } else if (mx === bg) {
            hue6 = (bb - br) / delta + 2;
          } else {
            hue6 = (br - bg) / delta + 4;
          }
        }
        pureHue(hue6, 0.62 + 0.38 * (mx / 255));
        cr = hueScratch[0];
        cg = hueScratch[1];
        cb = hueScratch[2];
      }

      const up =
        direction === 'up' ? true : direction === 'both' ? rand() < 0.5 : false;
      const room = up ? sy : h - 1 - sy;
      const len = Math.floor(
        Math.min(room, maxLen * (0.2 + 0.8 * Math.pow(rand(), 1.4))),
      );
      if (len < 3) continue;

      const baseHalf = Math.max(0.6, width * scale * 0.5 * (0.5 + rand() * 1.0));
      let x = sx + (rand() * 2 - 1) * 1.5;
      const drift = (rand() * 2 - 1) * (0.08 + rand() * 0.18) * scale;
      const wiggle = 0.2 + 0.45 * rand();
      const alpha = opacity * (0.65 + rand() * 0.35);
      const phase = rand() * Math.PI * 2;

      for (let s = 0; s < len; s++) {
        const f = s / len;
        x +=
          drift +
          Math.sin(s * 0.04 + phase) * wiggle * scale * 0.3 +
          (rand() - 0.5) * 0.35;
        const yy = up ? sy - s : sy + s;
        if (yy < 0 || yy >= h) continue;
        const gap = 0.01 + f * 0.04 + (f > 0.9 ? 0.1 : 0);
        if (rand() < gap) continue;
        const wobble = 0.82 + 0.18 * Math.sin(s * 0.2 + phase);
        const halfW = Math.max(0.5, baseHalf * (1 - 0.55 * f * f) * wobble);
        const a = alpha * (1 - 0.25 * f) * (0.7 + 0.3 * rand());
        const ks = Math.ceil(halfW / 0.6);
        for (let kk = -ks; kk <= ks; kk++) {
          const k = kk * 0.6;
          if (Math.abs(k) > halfW) continue;
          const px = Math.round(x + k);
          if (px < 0 || px >= w) continue;
          const edge = 1 - Math.abs(k) / (halfW + 0.35);
          putBlend(dst, (yy * w + px) * 4, cr, cg, cb, a * (0.5 + 0.5 * edge));
        }
      }

      // Bead at the tip and a few satellite droplets.
      const beads = 1 + Math.floor(rand() * 3);
      for (let b = 0; b < beads; b++) {
        const f = b === 0 ? 1 : rand();
        const by = Math.round(up ? sy - len * f : sy + len * f);
        const off = b === 0 ? 0 : (rand() * 2 - 1) * (4 + rand() * 10) * scale;
        const bx = Math.round(x + off);
        const rad = Math.max(0.8, ((b === 0 ? 1.8 : 0.8) + rand() * 1.8) * scale);
        fillBead(dst, w, h, bx, by, rad, cr, cg, cb, alpha * (0.75 + rand() * 0.25));
      }
    }
  },
};
