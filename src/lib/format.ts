import type { ConcreteFormat, OutputFormat } from './types';

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb < 10 ? mb.toFixed(2) : mb.toFixed(1)} MB`;
}

/** Positive means smaller: 0.84 = 84% smaller. */
export function savings(before: number, after: number): number {
  if (before <= 0) return 0;
  return 1 - after / before;
}

export const FORMAT_LABEL: Record<ConcreteFormat, string> = {
  jpeg: 'JPEG',
  png: 'PNG',
  webp: 'WebP',
  avif: 'AVIF',
};

export const FORMAT_EXT: Record<ConcreteFormat, string> = {
  jpeg: 'jpg',
  png: 'png',
  webp: 'webp',
  avif: 'avif',
};

export const FORMAT_MIME: Record<ConcreteFormat, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
};

/** Maps a source MIME type or extension to an output format we can write. */
export function sourceToFormat(source: string): ConcreteFormat {
  const s = source.toLowerCase();
  if (s.includes('png')) return 'png';
  if (s.includes('webp')) return 'webp';
  if (s.includes('avif')) return 'avif';
  return 'jpeg';
}

export function resolveFormat(format: OutputFormat, source: string): ConcreteFormat {
  return format === 'original' ? sourceToFormat(source) : format;
}

export function supportsTransparency(format: ConcreteFormat): boolean {
  return format !== 'jpeg';
}

export function isLossy(format: ConcreteFormat, pngColors: number): boolean {
  return format !== 'png' || pngColors > 0;
}

export function baseName(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '') || 'image';
}

/**
 * Builds an output file name from a pattern.
 * Tokens: {name} original name, {n} 1-based index, {w} width, {h} height, {format}.
 */
export function applyPattern(
  pattern: string,
  values: { name: string; index: number; width: number; height: number; format: ConcreteFormat },
): string {
  const raw = (pattern.trim() || '{name}')
    .replaceAll('{name}', baseName(values.name))
    .replaceAll('{n}', String(values.index + 1))
    .replaceAll('{w}', String(values.width))
    .replaceAll('{h}', String(values.height))
    .replaceAll('{format}', FORMAT_EXT[values.format]);
  const safe = raw.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim() || 'image';
  return `${safe}.${FORMAT_EXT[values.format]}`;
}

/** Makes names unique within a batch: photo.jpg, photo-2.jpg, photo-3.jpg. */
export function uniqueNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((n) => {
    const key = n.toLowerCase();
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    if (count === 1) return n;
    const dot = n.lastIndexOf('.');
    return `${n.slice(0, dot)}-${count}${n.slice(dot)}`;
  });
}
