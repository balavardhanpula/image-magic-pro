/** Watermark logos live in memory, keyed by id, so settings stay small and serialisable. */

const bitmaps = new Map<string, ImageBitmap>();
const dataUrls = new Map<string, string>();

const MAX_SIDE = 800;

function uid() {
  return `logo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Loads a logo, shrinks it to a sensible size and returns its id. */
export async function registerLogo(file: Blob, id = uid()): Promise<string> {
  const source = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(source.width, source.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  source.close();
  bitmaps.set(id, await createImageBitmap(canvas));
  dataUrls.set(id, canvas.toDataURL('image/png'));
  return id;
}

export async function registerLogoFromDataUrl(dataUrl: string, id: string): Promise<string> {
  if (bitmaps.has(id)) return id;
  const blob = await (await fetch(dataUrl)).blob();
  return registerLogo(blob, id);
}

export function getLogo(id: string | null): ImageBitmap | null {
  return id ? bitmaps.get(id) ?? null : null;
}

export function logoDataUrl(id: string | null): string | null {
  return id ? dataUrls.get(id) ?? null : null;
}
