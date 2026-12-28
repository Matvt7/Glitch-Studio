import type { SourceImage } from './types';

const SUPPORTED = /^image\/(png|jpe?g|webp|gif|avif|bmp)$/i;
const MAX_SIDE = 3000;

export function isSupportedImage(file: File): boolean {
  return SUPPORTED.test(file.type) || /\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(file.name);
}

export async function loadImageSource(blob: Blob, name: string): Promise<SourceImage> {
  const bitmap = await createImageBitmap(blob);
  const longest = Math.max(bitmap.width, bitmap.height);
  const scale = Math.min(1, MAX_SIDE / longest);
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D is not available');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, w, h);
  const full = ctx.getImageData(0, 0, w, h);

  let displayBitmap: ImageBitmap;
  try {
    displayBitmap = await createImageBitmap(canvas);
  } catch {
    displayBitmap = bitmap;
  }
  if (displayBitmap !== bitmap) bitmap.close();

  return {
    bitmap: displayBitmap,
    full,
    width: w,
    height: h,
    name,
  };
}

export function fileDisplayName(name: string): string {
  const base = name.replace(/\.[^.]+$/, '');
  return (base || 'Untitled').replace(/[_-]+/g, ' ').slice(0, 40);
}
