import type { ExifSummary } from './types';

const EMPTY: ExifSummary = { hasAny: false, fields: 0 };

export async function readExif(file: File): Promise<ExifSummary> {
  try {
    const exifr = (await import('exifr')).default;
    const data = await exifr.parse(file, { tiff: true, exif: true, gps: true, xmp: false, icc: false });
    if (!data) return EMPTY;
    const fields = Object.keys(data).length;
    const camera = [data.Make, data.Model].filter(Boolean).join(' ').trim() || undefined;
    const taken: Date | undefined = data.DateTimeOriginal ?? data.CreateDate;
    const gps =
      typeof data.latitude === 'number' && typeof data.longitude === 'number'
        ? { latitude: data.latitude, longitude: data.longitude }
        : undefined;
    return {
      hasAny: fields > 0,
      fields,
      camera,
      lens: data.LensModel || undefined,
      taken: taken instanceof Date && !Number.isNaN(taken.getTime()) ? taken.toLocaleString() : undefined,
      software: data.Software || undefined,
      gps,
    };
  } catch {
    return EMPTY;
  }
}
