import type { ConcreteFormat } from './types';
import { FORMAT_MIME } from './format';

export function isHeic(file: File): boolean {
  return /hei[cf]/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
}

export const ACCEPT = 'image/png,image/jpeg,image/webp,image/avif,image/gif,image/bmp,image/heic,image/heif,.heic,.heif,application/pdf,.pdf';

export function isSupportedFile(file: File): boolean {
  return file.type.startsWith('image/') || isHeic(file) || file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
}

const bitmaps = new Map<string, ImageBitmap>();

/** Decodes a file once and keeps the bitmap for repeated previews. */
export async function getBitmap(id: string, file: File): Promise<ImageBitmap> {
  const cached = bitmaps.get(id);
  if (cached) return cached;
  let source: Blob = file;
  if (isHeic(file)) {
    const { default: heic2any } = await import('heic2any');
    const converted = await heic2any({ blob: file, toType: 'image/png' });
    source = Array.isArray(converted) ? converted[0] : converted;
  }
  const bitmap = await createImageBitmap(source);
  bitmaps.set(id, bitmap);
  return bitmap;
}

export function forgetBitmap(id: string): void {
  bitmaps.get(id)?.close();
  bitmaps.delete(id);
}

/** A blob the browser can display, for files it can't show natively (HEIC). */
export async function previewBlob(bitmap: ImageBitmap): Promise<Blob> {
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvasToBlob(canvas, 'image/jpeg', 0.9);
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('The browser could not encode this image.'))), type, quality);
  });
}

export async function encodeCanvas(
  canvas: HTMLCanvasElement,
  format: ConcreteFormat,
  quality: number,
  pngColors: number,
): Promise<Blob> {
  const q = Math.min(100, Math.max(1, quality));
  if (format === 'avif') {
    const { default: encode } = await import('@jsquash/avif/encode');
    const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    const buffer = await encode(data, { quality: Math.round(q * 0.8), speed: 7 });
    return new Blob([buffer], { type: FORMAT_MIME.avif });
  }
  if (format === 'png' && pngColors > 0) {
    const UPNG = (await import('upng-js')).default;
    const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    const png = UPNG.encode([data.data.buffer as ArrayBuffer], canvas.width, canvas.height, pngColors);
    return new Blob([png], { type: FORMAT_MIME.png });
  }
  const blob = await canvasToBlob(canvas, FORMAT_MIME[format], format === 'png' ? undefined : q / 100);
  if (blob.type !== FORMAT_MIME[format]) {
    throw new Error(`This browser can't save ${format.toUpperCase()} images. Try Chrome, Edge or Firefox, or pick another format.`);
  }
  return blob;
}
