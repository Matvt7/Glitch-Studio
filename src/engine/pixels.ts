// Effects are CPU functions: read `src`, write every pixel of `dst`.
// Never mutate `src`.

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

/** perceptual-ish luminance 0..255 */
export function luma(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/** deterministic 32-bit hash -> 0..1 */
export function hash2(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** seeded RNG, returns 0..1 */
export function mulberry32(a: number): () => number {
  let t = a >>> 0;
  return function () {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = t;
    r = Math.imul(r ^ (r >>> 15), r | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** smooth value noise, 0..1 */
export function valueNoise2(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** fractal value noise, 0..1 */
export function fbm2(x: number, y: number, seed: number, octaves = 2): number {
  let total = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = x;
  let fy = y;
  for (let o = 0; o < octaves; o++) {
    total += valueNoise2(fx, fy, seed + o * 101) * amp;
    norm += amp;
    fx *= 2.03;
    fy *= 2.01;
    amp *= 0.5;
  }
  return total / norm;
}

/**
 * Bilinear sample from an RGBA buffer. Writes RGBA at out[o..o+3].
 * When `transparentOutside` is true, coordinates well outside the image write alpha 0.
 * Returns false when the sample was fully outside.
 */
export function sampleBilinear(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  x: number,
  y: number,
  out: Uint8ClampedArray,
  o: number,
  transparentOutside = false,
): boolean {
  if (transparentOutside && (x < -1 || y < -1 || x > w || y > h)) {
    out[o] = 0;
    out[o + 1] = 0;
    out[o + 2] = 0;
    out[o + 3] = 0;
    return false;
  }
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const xa = x0 < 0 ? 0 : x0 >= w ? w - 1 : x0;
  const xb = x0 + 1 < 0 ? 0 : x0 + 1 >= w ? w - 1 : x0 + 1;
  const ya = y0 < 0 ? 0 : y0 >= h ? h - 1 : y0;
  const yb = y0 + 1 < 0 ? 0 : y0 + 1 >= h ? h - 1 : y0 + 1;
  const i00 = (ya * w + xa) * 4;
  const i10 = (ya * w + xb) * 4;
  const i01 = (yb * w + xa) * 4;
  const i11 = (yb * w + xb) * 4;
  const w00 = (1 - fx) * (1 - fy);
  const w10 = fx * (1 - fy);
  const w01 = (1 - fx) * fy;
  const w11 = fx * fy;
  out[o] = src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11;
  out[o + 1] =
    src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11;
  out[o + 2] =
    src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11;
  out[o + 3] =
    src[i00 + 3] * w00 + src[i10 + 3] * w10 + src[i01 + 3] * w01 + src[i11 + 3] * w11;
  return true;
}

export function hexToRgb(hex: string): [number, number, number] {
  let s = (hex || '#000000').replace('#', '').trim();
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  const n = parseInt(s.slice(0, 6), 16);
  if (Number.isNaN(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const h = (v: number) => Math.round(clamp255(v)).toString(16).padStart(2, '0');
  return '#' + h(r) + h(g) + h(b);
}

/** h 0..360, s 0..1, v 0..1 */
export function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, max === 0 ? 0 : d / max, max];
}

/** h 0..360, s 0..1, v 0..1 -> rgb 0..255 */
export function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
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
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

const STYLE_HUES: Record<string, number[]> = {
  neon: [305, 188, 268, 218, 330, 160],
  acid: [78, 105, 55, 42, 0, 320],
  ice: [186, 205, 236, 262, 300, 150],
  rust: [18, 32, 4, 44, 350, 60],
  mono: [],
};

/**
 * Build a neon palette sorted dark -> light.
 * style: neon | acid | ice | rust | mono
 */
export function makePalette(seed: number, style: string, count: number): number[][] {
  const n = Math.max(2, Math.min(10, Math.round(count)));
  const rnd = mulberry32(seed | 0);
  const out: number[][] = [];
  if (style === 'mono') {
    for (let i = 0; i < n; i++) {
      const v = Math.round(((i + 1) / (n + 1)) * 255);
      out.push([v, v, v]);
    }
    return out;
  }
  const hues = STYLE_HUES[style] || STYLE_HUES.neon;
  for (let i = 0; i < n; i++) {
    const base = hues[Math.floor(rnd() * hues.length) % hues.length];
    const h = base + (rnd() * 44 - 22);
    const s = 0.7 + rnd() * 0.3;
    const v = 0.72 + rnd() * 0.28;
    out.push(hsvToRgb(h, s, v));
  }
  out[0] = [5, 3, 9];
  out[n - 1] = [246, 247, 255];
  out.sort((a, b) => luma(a[0], a[1], a[2]) - luma(b[0], b[1], b[2]));
  return out;
}

/** Build a 256*3 lookup table from a palette (linear interpolation). */
export function buildPaletteLut(pal: number[][]): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const t = (i / 255) * (pal.length - 1);
    const a = Math.floor(t);
    const b = Math.min(pal.length - 1, a + 1);
    const f = t - a;
    lut[i * 3] = pal[a][0] + (pal[b][0] - pal[a][0]) * f;
    lut[i * 3 + 1] = pal[a][1] + (pal[b][1] - pal[a][1]) * f;
    lut[i * 3 + 2] = pal[a][2] + (pal[b][2] - pal[a][2]) * f;
  }
  return lut;
}

/** Pick the nearest palette color by luminance t (0..1). */
export function paletteAt(pal: number[][], t: number): [number, number, number] {
  const i = clamp(Math.round(t * (pal.length - 1)), 0, pal.length - 1);
  const c = pal[i];
  return [c[0], c[1], c[2]];
}

/** Linear blend of src pixel into dst pixel at byte offset o. t = 0 keeps dst, 1 uses src. */
export function mixPixel(
  dst: Uint8ClampedArray,
  src: Uint8ClampedArray,
  o: number,
  t: number,
): void {
  if (t <= 0) return;
  if (t >= 1) {
    dst[o] = src[o];
    dst[o + 1] = src[o + 1];
    dst[o + 2] = src[o + 2];
    dst[o + 3] = src[o + 3];
    return;
  }
  dst[o] = src[o] + (dst[o] - src[o]) * (1 - t);
  dst[o + 1] = src[o + 1] + (dst[o + 1] - src[o + 1]) * (1 - t);
  dst[o + 2] = src[o + 2] + (dst[o + 2] - src[o + 2]) * (1 - t);
  dst[o + 3] = src[o + 3] + (dst[o + 3] - src[o + 3]) * (1 - t);
}

// param accessors (params arrive from the worker as plain JSON)
export function num(p: Record<string, unknown>, key: string, fallback = 0): number {
  const v = p[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

export function bool(p: Record<string, unknown>, key: string, fallback = false): boolean {
  const v = p[key];
  return typeof v === 'boolean' ? v : fallback;
}

export function str(p: Record<string, unknown>, key: string, fallback = ''): string {
  const v = p[key];
  return typeof v === 'string' ? v : fallback;
}
