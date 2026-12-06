import { encodeCanvas, getBitmap } from './codec';
import { applyFrame, drawWatermark, redactedSource, WATERMARK_FONT } from './effects';
import { applyPattern, resolveFormat, supportsTransparency } from './format';
import { orientedSize, targetSize } from './geometry';
import { getLogo } from './logo';
import type { FileItem, Output, Settings } from './types';

/** Draws crop → rotate/flip → resize onto a new canvas. */
export function render(
  bitmap: ImageBitmap | HTMLCanvasElement,
  item: FileItem,
  settings: Settings,
  scale: number,
  fill: string | null,
): HTMLCanvasElement {
  const crop = item.crop ?? { x: 0, y: 0, width: bitmap.width, height: bitmap.height };
  const oriented = orientedSize(bitmap.width, bitmap.height, item.crop, settings.rotate);
  const size = targetSize(oriented.width, oriented.height, settings.resize);
  const W = Math.max(1, Math.round(size.width * scale));
  const H = Math.max(1, Math.round(size.height * scale));
  const quarter = settings.rotate === 90 || settings.rotate === 270;
  const dw = quarter ? H : W;
  const dh = quarter ? W : H;

  // Halve in steps when shrinking a lot; one big jump looks jagged.
  let source: CanvasImageSource = bitmap;
  let sx = crop.x;
  let sy = crop.y;
  let sw = crop.width;
  let sh = crop.height;
  while (sw / 2 >= dw && sh / 2 >= dh) {
    const step = document.createElement('canvas');
    step.width = Math.round(sw / 2);
    step.height = Math.round(sh / 2);
    const sctx = step.getContext('2d')!;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(source, sx, sy, sw, sh, 0, 0, step.width, step.height);
    source = step;
    sx = 0;
    sy = 0;
    sw = step.width;
    sh = step.height;
  }

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate((settings.rotate * Math.PI) / 180);
  ctx.scale(settings.flipH ? -1 : 1, settings.flipV ? -1 : 1);
  ctx.drawImage(source, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
  return canvas;
}

/**
 * The whole edit, in order: redact → crop/rotate/resize → frame → watermark.
 * `scale` shrinks the result (used by target-size search); frame and watermark
 * are proportional, so they scale with it.
 */
export function compose(
  bitmap: ImageBitmap,
  item: FileItem,
  settings: Settings,
  scale: number,
  fill: string | null,
): HTMLCanvasElement {
  const source = redactedSource(item.id, bitmap, item.redactions);
  const framed = settings.frame.enabled;
  let canvas = render(source, item, settings, scale, framed ? null : fill);
  if (framed) canvas = applyFrame(canvas, settings.frame, fill);
  if (settings.watermark.enabled) drawWatermark(canvas, settings.watermark, getLogo(settings.watermark.logoId));
  return canvas;
}

/** Makes sure the watermark font is ready before drawing text with it. */
export async function ensureFonts(settings: Settings) {
  if (!settings.watermark.enabled || settings.watermark.kind !== 'text' || typeof document === 'undefined') return;
  try {
    await document.fonts.load(`650 32px ${WATERMARK_FONT}`);
  } catch {
    /* falls back to the system font */
  }
}

export function settingsKey(item: FileItem, settings: Settings, index: number): string {
  return JSON.stringify([item.crop, item.redactions, settings, index]);
}

export async function processItem(item: FileItem, settings: Settings, index: number): Promise<Output> {
  const bitmap = await getBitmap(item.id, item.file);
  await ensureFonts(settings);
  const format = resolveFormat(settings.format, item.sourceFormat);
  const fill = supportsTransparency(format) ? null : settings.background;

  let blob: Blob;
  let canvas: HTMLCanvasElement;
  let quality: number | null = format === 'png' ? null : settings.quality;
  let missedTarget = false;

  if (settings.sizeMode === 'quality') {
    canvas = compose(bitmap, item, settings, 1, fill);
    blob = await encodeCanvas(canvas, format, settings.quality, settings.pngColors);
  } else {
    const result = await fitToTarget(bitmap, item, settings, format, fill);
    ({ blob, canvas, quality, missedTarget } = result);
  }

  const name = applyPattern(settings.rename.pattern, {
    name: item.name,
    index,
    width: canvas.width,
    height: canvas.height,
    format,
  });

  return {
    blob,
    url: URL.createObjectURL(blob),
    width: canvas.width,
    height: canvas.height,
    name,
    format,
    quality,
    missedTarget,
  };
}

const PNG_PALETTES = [256, 128, 64, 32, 16];

/**
 * Finds the best quality that fits under the target size. If even the lowest
 * quality is too big, shrinks the image and tries again.
 */
async function fitToTarget(
  bitmap: ImageBitmap,
  item: FileItem,
  settings: Settings,
  format: ReturnType<typeof resolveFormat>,
  fill: string | null,
) {
  const target = Math.max(1, settings.targetKB) * 1024;
  // Exact sizes (form photos, signatures) must keep their pixels, so only quality may drop.
  // Otherwise a slightly smaller image looks far better than a heavily compressed one.
  const fixedSize = settings.resize.mode === 'exact';
  const minQuality = fixedSize ? 5 : 40;
  let scale = 1;
  let last: { blob: Blob; canvas: HTMLCanvasElement; quality: number | null } | null = null;

  for (let attempt = 0; attempt < 8; attempt++) {
    const canvas = compose(bitmap, item, settings, scale, fill);

    if (format === 'png') {
      for (const colors of [0, ...PNG_PALETTES]) {
        const blob = await encodeCanvas(canvas, 'png', 100, colors);
        last = { blob, canvas, quality: null };
        if (blob.size <= target) return { ...last, missedTarget: false };
      }
    } else {
      let low = minQuality;
      let high = 95;
      let best: Blob | null = null;
      let bestQ = low;
      const floor = await encodeCanvas(canvas, format, low, 0);
      last = { blob: floor, canvas, quality: low };
      if (floor.size <= target) {
        best = floor;
        while (high - low > 3) {
          const mid = Math.round((low + high) / 2);
          const blob = await encodeCanvas(canvas, format, mid, 0);
          if (blob.size <= target) {
            best = blob;
            bestQ = mid;
            low = mid;
          } else {
            high = mid;
          }
        }
        return { blob: best, canvas, quality: bestQ, missedTarget: false };
      }
    }

    if (fixedSize) break;
    const over = last!.blob.size / target;
    scale *= Math.max(0.35, Math.min(0.9, 0.95 / Math.sqrt(over)));
    if (canvas.width * scale < 16 || canvas.height * scale < 16) break;
  }
  return { ...last!, missedTarget: true };
}
