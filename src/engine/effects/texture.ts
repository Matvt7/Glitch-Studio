import {
  bool,
  clamp,
  hash2,
  luma,
  makePalette,
  num,
  sampleBilinear,
  smoothstep,
  str,
} from '../pixels';
import type { EffectFn } from '../types';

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

export const textureEffects: Record<string, EffectFn> = {
  scanlines(src, dst, w, h, p) {
    const spacing = Math.max(2, num(p, 'spacing', 4));
    const thickness = Math.max(1, num(p, 'thickness', 1));
    const opacity = clamp(num(p, 'opacity', 0.5), 0, 1);
    const slant = num(p, 'slant', 0);
    const darkFactor = 1 - opacity * 0.92;
    const halfW = w / 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const offset = slant * (x - halfW) * 0.35;
        let phase = (y + offset) % spacing;
        if (phase < 0) phase += spacing;
        if (phase < thickness) {
          dst[o] = src[o] * darkFactor;
          dst[o + 1] = src[o + 1] * darkFactor;
          dst[o + 2] = src[o + 2] * darkFactor;
        } else {
          dst[o] = src[o];
          dst[o + 1] = src[o + 1];
          dst[o + 2] = src[o + 2];
        }
        dst[o + 3] = src[o + 3];
      }
    }
  },

  crt(src, dst, w, h, p, ctx) {
    const band = clamp(num(p, 'band', 0.4), 0, 1);
    const warp = clamp(num(p, 'warp', 0.25), 0, 1);
    const chroma = Math.max(0, num(p, 'chroma', 8));
    const flicker = clamp(num(p, 'flicker', 0.15), 0, 1);
    const roll = clamp(num(p, 'roll', 0.3), 0, 1);
    const cx = w / 2;
    const cy = h / 2;
    const tmp = new Uint8ClampedArray(4);

    const bandCenter = (roll * 0.8 + hash2(0, 0, ctx.seed) * 0.2) * h;
    const bandHalf = Math.max(10, h * 0.22);
    const rowGain = new Float32Array(h);
    const rowPulse = new Float32Array(h);
    for (let y = 0; y < h; y++) {
      const d = Math.abs(y - bandCenter) / bandHalf;
      const pulse = Math.max(0, 1 - d * d);
      const fl = (hash2(y, 7, ctx.seed) - 0.5) * flicker * 0.6;
      rowPulse[y] = pulse;
      rowGain[y] = 1 + pulse * band * 0.5 + fl;
    }

    const co = chroma * 0.5;
    const wrap = warp * 0.04;
    for (let y = 0; y < h; y++) {
      const gain = rowGain[y];
      const pulse = rowPulse[y];
      const ny = (y - cy) / (cy || 1);
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const nx = (x - cx) / (cx || 1);
        const r2 = nx * nx + ny * ny;
        const scale = 1 + wrap * r2;
        let sx = cx + (x - cx) * scale;
        let sy = cy + (y - cy) * scale;
        sx = clamp(sx, 0, w - 1);
        sy = clamp(sy, 0, h - 1);

        let r: number;
        let g: number;
        let b: number;
        if (co > 0.51) {
          sampleBilinear(src, w, h, sx + co, sy + co * 0.32, tmp, 0);
          r = tmp[0];
          sampleBilinear(src, w, h, sx, sy, tmp, 0);
          g = tmp[1];
          sampleBilinear(src, w, h, sx - co, sy - co * 0.32, tmp, 0);
          b = tmp[2];
        } else {
          sampleBilinear(src, w, h, sx, sy, tmp, 0);
          r = tmp[0];
          g = tmp[1];
          b = tmp[2];
        }

        const lift = pulse * band * 14;
        dst[o] = r * gain + lift;
        dst[o + 1] = g * gain + lift * 0.5;
        dst[o + 2] = b * gain + lift * 1.3;
        dst[o + 3] = src[o + 3];
      }
    }
  },

  staticNoise(src, dst, w, h, p, ctx) {
    const amount = clamp(num(p, 'amount', 0.25), 0, 1);
    const size = Math.max(1, Math.round(num(p, 'size', 1)));
    const mono = bool(p, 'mono', true);
    const strength = amount * 210;
    for (let y = 0; y < h; y++) {
      const cy = (y / size) | 0;
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const cxi = (x / size) | 0;
        const n1 = (hash2(cxi, cy, ctx.seed) - 0.5) * 2 * strength;
        if (mono) {
          dst[o] = src[o] + n1;
          dst[o + 1] = src[o + 1] + n1;
          dst[o + 2] = src[o + 2] + n1;
        } else {
          const n2 = (hash2(cxi, cy, ctx.seed + 101) - 0.5) * 2 * strength;
          const n3 = (hash2(cxi, cy, ctx.seed + 211) - 0.5) * 2 * strength;
          dst[o] = src[o] + n1;
          dst[o + 1] = src[o + 1] + n2;
          dst[o + 2] = src[o + 2] + n3;
        }
        dst[o + 3] = src[o + 3];
      }
    }
  },

  grain(src, dst, w, h, p, ctx) {
    const amount = clamp(num(p, 'amount', 0.25), 0, 1);
    const size = Math.max(1, Math.round(num(p, 'size', 1)));
    const mono = bool(p, 'mono', true);
    const mix = clamp(num(p, 'mix', 1), 0, 1);
    for (let y = 0; y < h; y++) {
      const cy = (y / size) | 0;
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const cxi = (x / size) | 0;
        const n1 = (hash2(cxi, cy, ctx.seed) - 0.5) * 2 * amount;
        let r: number;
        let g: number;
        let b: number;
        if (mono) {
          const k = 1 + n1 * 0.6;
          r = src[o] * k + n1 * 20;
          g = src[o + 1] * k + n1 * 20;
          b = src[o + 2] * k + n1 * 20;
        } else {
          const n2 = (hash2(cxi, cy, ctx.seed + 57) - 0.5) * 2 * amount;
          const n3 = (hash2(cxi, cy, ctx.seed + 131) - 0.5) * 2 * amount;
          r = src[o] * (1 + n1 * 0.6) + n1 * 20;
          g = src[o + 1] * (1 + n2 * 0.6) + n2 * 20;
          b = src[o + 2] * (1 + n3 * 0.6) + n3 * 20;
        }
        dst[o] = src[o] + (r - src[o]) * mix;
        dst[o + 1] = src[o + 1] + (g - src[o + 1]) * mix;
        dst[o + 2] = src[o + 2] + (b - src[o + 2]) * mix;
        dst[o + 3] = src[o + 3];
      }
    }
  },

  halftone(src, dst, w, h, p) {
    const size = clamp(num(p, 'size', 5), 2, 24);
    const angle = (clamp(num(p, 'angle', 45), 0, 90) * Math.PI) / 180;
    const mode = str(p, 'mode', 'dot');
    const mix = clamp(num(p, 'mix', 0.8), 0, 1);
    const boost = Math.max(0, num(p, 'boost', 1));
    const cos = Math.cos(angle) / size;
    const sin = Math.sin(angle) / size;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const r = src[o];
        const g = src[o + 1];
        const b = src[o + 2];
        const ink = 1 - clamp((luma(r, g, b) / 255) * boost, 0, 1);

        const u = x * cos + y * sin;
        const v = -x * sin + y * cos;
        const fu = u - Math.floor(u) - 0.5;
        const fv = v - Math.floor(v) - 0.5;

        let on = false;
        if (mode === 'line') {
          on = Math.abs(fv) < ink * 0.46;
        } else if (mode === 'cross') {
          on = Math.abs(fu) < ink * 0.4 || Math.abs(fv) < ink * 0.4;
        } else {
          const d = Math.sqrt(fu * fu + fv * fv);
          on = d < ink * 0.66;
        }

        let er: number;
        let eg: number;
        let eb: number;
        if (on) {
          er = r * 0.16 + 5;
          eg = g * 0.16 + 4;
          eb = b * 0.18 + 9;
        } else {
          er = 232 + (r - 128) * 0.08;
          eg = 231 + (g - 128) * 0.08;
          eb = 238 + (b - 128) * 0.08;
        }
        dst[o] = r + (er - r) * mix;
        dst[o + 1] = g + (eg - g) * mix;
        dst[o + 2] = b + (eb - b) * mix;
        dst[o + 3] = src[o + 3];
      }
    }
  },

  photocopy(src, dst, w, h, p, ctx) {
    const contrast = clamp(num(p, 'contrast', 1.8), 0, 3);
    const speckle = clamp(num(p, 'speckle', 0.4), 0, 1);
    const smear = clamp(num(p, 'smear', 0.3), 0, 1);
    const amount = clamp(num(p, 'amount', 0.85), 0, 1);
    const factor = 1 + contrast * 1.15;

    const rowShift = new Int16Array(h);
    for (let y = 0; y < h; y++) {
      if (ctx.rand() < smear * 0.22) {
        rowShift[y] = Math.round((ctx.rand() - 0.5) * smear * 0.14 * w);
      }
    }

    const whiteHoles = speckle * 0.035;
    const dustHoles = speckle * 0.02;

    for (let y = 0; y < h; y++) {
      const shift = rowShift[y];
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        let l = luma(src[o], src[o + 1], src[o + 2]);
        if (shift !== 0) {
          const sx = clamp(x + shift, 0, w - 1);
          const l2 = luma(
            src[(y * w + sx) * 4],
            src[(y * w + sx) * 4 + 1],
            src[(y * w + sx) * 4 + 2],
          );
          l = l * 0.5 + l2 * 0.5;
        }

        let toner = 128 + (l - 128) * factor;
        toner += (hash2(x, y, ctx.seed) - 0.5) * 20;

        if (hash2(x, y, ctx.seed + 71) < whiteHoles) toner = 246;
        else if (hash2(x, y, ctx.seed + 137) < dustHoles) toner = 8;

        const tr = toner * 0.97;
        const tg = toner;
        const tb = toner * 1.03 + 2;
        dst[o] = src[o] + (tr - src[o]) * amount;
        dst[o + 1] = src[o + 1] + (tg - src[o + 1]) * amount;
        dst[o + 2] = src[o + 2] + (tb - src[o + 2]) * amount;
        dst[o + 3] = src[o + 3];
      }
    }
  },

  xerox(src, dst, w, h, p, ctx) {
    const level = clamp(num(p, 'level', 0.5), 0.05, 0.95) * 255;
    const grain = clamp(num(p, 'grain', 0.4), 0, 1);
    const misregister = Math.round(clamp(num(p, 'misregister', 5), 0, 30));
    const amount = clamp(num(p, 'amount', 0.9), 0, 1);
    const grainAmt = grain * 120;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const dither = (hash2(x, y, ctx.seed) - 0.5) * grainAmt;
        const on = luma(src[o], src[o + 1], src[o + 2]) + dither < level;

        let r = on ? 9 : 248;
        let g = on ? 7 : 247;
        let b = on ? 12 : 243;

        if (misregister > 0) {
          const lx = clamp(x - misregister, 0, w - 1);
          const rx = clamp(x + misregister, 0, w - 1);
          const lo = (y * w + lx) * 4;
          const ro = (y * w + rx) * 4;
          const ghostA =
            luma(src[lo], src[lo + 1], src[lo + 2]) + dither * 0.5 < level;
          const ghostB =
            luma(src[ro], src[ro + 1], src[ro + 2]) + dither * 0.5 < level;
          if (ghostA) {
            r = Math.min(255, r + 82);
            g = Math.max(0, g - 25);
            b = Math.min(255, b + 58);
          }
          if (ghostB) {
            r = Math.max(0, r - 26);
            g = Math.min(255, g + 34);
            b = Math.min(255, b + 52);
          }
        }

        const paperNoise = (hash2(x, y, ctx.seed + 303) - 0.5) * 10;
        dst[o] = src[o] + (r + paperNoise - src[o]) * amount;
        dst[o + 1] = src[o + 1] + (g + paperNoise - src[o + 1]) * amount;
        dst[o + 2] = src[o + 2] + (b + paperNoise - src[o + 2]) * amount;
        dst[o + 3] = src[o + 3];
      }
    }
  },

  crosshatch(src, dst, w, h, p) {
    const spacing = clamp(num(p, 'spacing', 8), 2, 30);
    const angle = (clamp(num(p, 'angle', 45), 0, 90) * Math.PI) / 180;
    const opacity = clamp(num(p, 'opacity', 0.5), 0, 1);
    const tone = str(p, 'tone', 'dark');
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const cos2 = Math.cos(angle + Math.PI / 2);
    const sin2 = Math.sin(angle + Math.PI / 2);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const u = (x * cos + y * sin) / spacing;
        const v = (x * cos2 + y * sin2) / spacing;
        const du = Math.abs(u - Math.round(u)) * spacing;
        const dv = Math.abs(v - Math.round(v)) * spacing;
        const lineA = clamp(1 - du / 0.95, 0, 1);
        const lineB = clamp(1 - dv / 0.95, 0, 1) * 0.65;
        const hatch = Math.max(lineA, lineB) * opacity * 0.92;
        if (hatch <= 0.002) {
          dst[o] = src[o];
          dst[o + 1] = src[o + 1];
          dst[o + 2] = src[o + 2];
        } else if (tone === 'light') {
          const r = src[o] + (238 - src[o]) * hatch;
          const g = src[o + 1] + (238 - src[o + 1]) * hatch;
          const b = src[o + 2] + (246 - src[o + 2]) * hatch;
          dst[o] = r;
          dst[o + 1] = g;
          dst[o + 2] = b;
        } else {
          const r = src[o] * (1 - hatch * 0.92);
          const g = src[o + 1] * (1 - hatch * 0.92);
          const b = src[o + 2] * (1 - hatch * 0.92);
          dst[o] = r;
          dst[o + 1] = g;
          dst[o + 2] = b;
        }
        dst[o + 3] = src[o + 3];
      }
    }
  },

  scratches(src, dst, w, h, p, ctx) {
    dst.set(src);
    const count = Math.max(1, Math.round(num(p, 'count', 12)));
    const length = clamp(num(p, 'length', 0.6), 0, 1);
    const opacity = clamp(num(p, 'opacity', 0.5), 0, 1);
    const baseAngle = (num(p, 'angle', 90) * Math.PI) / 180;
    const tone = str(p, 'tone', 'light');
    const diag = Math.hypot(w, h);

    for (let i = 0; i < count; i++) {
      const a = baseAngle + (ctx.rand() - 0.5) * 0.55;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      const len = Math.max(
        6,
        Math.round(length * diag * (0.18 + ctx.rand() * 0.7)),
      );
      const x0 = ctx.rand() * w;
      const y0 = ctx.rand() * h;
      const strength = opacity * (0.3 + ctx.rand() * 0.7);
      const thick = ctx.rand() < 0.35 ? 2 : 1;
      const colored = ctx.rand() < 0.28;
      const magenta = ctx.rand() < 0.5;

      let cr: number;
      let cg: number;
      let cb: number;
      if (tone === 'light') {
        cr = 246;
        cg = 244;
        cb = 252;
        if (colored) {
          if (magenta) {
            cr = 255;
            cg = 96;
            cb = 220;
          } else {
            cr = 110;
            cg = 244;
            cb = 255;
          }
        }
      } else {
        cr = 7;
        cg = 6;
        cb = 10;
        if (colored) {
          if (magenta) {
            cr = 74;
            cg = 4;
            cb = 58;
          } else {
            cr = 4;
            cg = 50;
            cb = 66;
          }
        }
      }

      for (let s = 0; s < len; s++) {
        const px = Math.round(x0 + dx * s);
        const py = Math.round(y0 + dy * s);
        if (px < 0 || px >= w || py < 0 || py >= h) continue;
        const falloff = 1 - (s / len) * 0.35;
        const o = (py * w + px) * 4;
        putBlend(dst, o, cr, cg, cb, strength * falloff);
        if (thick === 2 && px + 1 < w) {
          putBlend(dst, o + 4, cr, cg, cb, strength * falloff * 0.55);
        }
      }
    }
  },

  speckles(src, dst, w, h, p, ctx) {
    dst.set(src);
    const count = Math.max(10, Math.round(num(p, 'count', 150)));
    const size = clamp(num(p, 'size', 2), 1, 8);
    const paletteStyle = str(p, 'palette', 'neon');
    const alpha = clamp(num(p, 'alpha', 0.7), 0, 1);
    const pal = makePalette(ctx.seed + 77, paletteStyle, 5);

    for (let i = 0; i < count; i++) {
      const x = Math.floor(ctx.rand() * w);
      const y = Math.floor(ctx.rand() * h);
      const c = pal[Math.floor(ctx.rand() * pal.length)];
      const a = alpha * (0.35 + ctx.rand() * 0.65);
      const vertical = ctx.rand() < 0.22;
      const sw = vertical ? 1 : Math.max(1, Math.round(1 + ctx.rand() * size));
      const sh = vertical ? Math.max(1, Math.round(1 + ctx.rand() * size * 2)) : Math.max(1, Math.round(1 + ctx.rand() * size));

      for (let sy = 0; sy < sh; sy++) {
        const py = y + sy;
        if (py >= h) break;
        const row = py * w;
        for (let sx = 0; sx < sw; sx++) {
          const px = x + sx;
          if (px >= w) break;
          const o = (row + px) * 4;
          putBlend(dst, o, c[0], c[1], c[2], a);
        }
      }
    }
  },

  vignette(src, dst, w, h, p) {
    const amount = clamp(num(p, 'amount', 0.6), 0, 1);
    const radius = clamp(num(p, 'radius', 0.8), 0.2, 1.3);
    const cx = w / 2;
    const cy = h / 2;
    for (let y = 0; y < h; y++) {
      const ny = (y - cy) / (cy || 1);
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const nx = (x - cx) / (cx || 1);
        const r = Math.sqrt(nx * nx + ny * ny);
        const falloff = smoothstep(radius, radius + 0.55, r);
        const k = 1 - amount * falloff * 0.96;
        dst[o] = src[o] * k;
        dst[o + 1] = src[o + 1] * k;
        dst[o + 2] = src[o + 2] * k;
        dst[o + 3] = src[o + 3];
      }
    }
  },
};
