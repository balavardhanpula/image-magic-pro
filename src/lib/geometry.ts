import type { Rect, Settings } from './types';

/** Size after crop and rotation, before resizing. */
export function orientedSize(width: number, height: number, crop: Rect | null, rotate: Settings['rotate']) {
  const w = crop ? crop.width : width;
  const h = crop ? crop.height : height;
  return rotate === 90 || rotate === 270 ? { width: h, height: w } : { width: w, height: h };
}

/** Final output size for a given oriented size and resize settings. */
export function targetSize(width: number, height: number, resize: Settings['resize']): { width: number; height: number } {
  const clamp = (n: number) => Math.max(1, Math.round(n));
  let w = width;
  let h = height;
  switch (resize.mode) {
    case 'percent':
      w = (width * resize.percent) / 100;
      h = (height * resize.percent) / 100;
      break;
    case 'width':
      w = resize.width;
      h = (height * resize.width) / width;
      break;
    case 'height':
      h = resize.height;
      w = (width * resize.height) / height;
      break;
    case 'exact':
      w = resize.width;
      h = resize.height;
      break;
    case 'fit': {
      const scale = Math.min(resize.width / width, resize.height / height);
      w = width * scale;
      h = height * scale;
      break;
    }
    default:
      break;
  }
  if (resize.noUpscale && resize.mode !== 'exact' && (w > width || h > height)) {
    return { width, height };
  }
  return { width: clamp(w), height: clamp(h) };
}

/** Largest crop of the given aspect ratio, centred in the image. */
export function centredCrop(width: number, height: number, ratio: number | null): Rect {
  if (!ratio) return { x: 0, y: 0, width, height };
  let w = width;
  let h = w / ratio;
  if (h > height) {
    h = height;
    w = h * ratio;
  }
  return { x: Math.round((width - w) / 2), y: Math.round((height - h) / 2), width: Math.round(w), height: Math.round(h) };
}

/** Keeps a crop inside the image and at least 8 px. */
export function clampRect(r: Rect, width: number, height: number): Rect {
  const w = Math.min(Math.max(8, r.width), width);
  const h = Math.min(Math.max(8, r.height), height);
  const x = Math.min(Math.max(0, r.x), width - w);
  const y = Math.min(Math.max(0, r.y), height - h);
  return { x: Math.round(x), y: Math.round(y), width: Math.round(w), height: Math.round(h) };
}
