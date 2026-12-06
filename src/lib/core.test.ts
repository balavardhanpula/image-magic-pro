import { describe, expect, it } from 'vitest';
import { applyPattern, formatBytes, resolveFormat, savings, uniqueNames } from './format';
import { centredCrop, clampRect, orientedSize, targetSize } from './geometry';
import { DEFAULT_SETTINGS } from './types';

const r = DEFAULT_SETTINGS.resize;

describe('targetSize', () => {
  it('keeps size when not resizing', () => {
    expect(targetSize(4000, 3000, { ...r, mode: 'none' })).toEqual({ width: 4000, height: 3000 });
  });
  it('scales by percent and by width keeping ratio', () => {
    expect(targetSize(4000, 3000, { ...r, mode: 'percent', percent: 25 })).toEqual({ width: 1000, height: 750 });
    expect(targetSize(4000, 3000, { ...r, mode: 'width', width: 1920 })).toEqual({ width: 1920, height: 1440 });
  });
  it('fits inside a box', () => {
    expect(targetSize(4000, 2000, { ...r, mode: 'fit', width: 1000, height: 1000 })).toEqual({ width: 1000, height: 500 });
  });
  it('does not enlarge unless asked, but exact always applies', () => {
    expect(targetSize(800, 600, { ...r, mode: 'width', width: 1920, noUpscale: true })).toEqual({ width: 800, height: 600 });
    expect(targetSize(800, 600, { ...r, mode: 'width', width: 1920, noUpscale: false })).toEqual({ width: 1920, height: 1440 });
    expect(targetSize(800, 600, { ...r, mode: 'exact', width: 1080, height: 1080 })).toEqual({ width: 1080, height: 1080 });
  });
});

describe('geometry', () => {
  it('swaps sides for quarter turns and respects the crop', () => {
    expect(orientedSize(4000, 3000, null, 90)).toEqual({ width: 3000, height: 4000 });
    expect(orientedSize(4000, 3000, { x: 0, y: 0, width: 100, height: 50 }, 0)).toEqual({ width: 100, height: 50 });
  });
  it('centres the largest crop of a ratio', () => {
    expect(centredCrop(4000, 3000, 1)).toEqual({ x: 500, y: 0, width: 3000, height: 3000 });
    expect(centredCrop(400, 300, null)).toEqual({ x: 0, y: 0, width: 400, height: 300 });
  });
  it('keeps a crop inside the image', () => {
    expect(clampRect({ x: -20, y: 290, width: 100, height: 50 }, 400, 300)).toEqual({ x: 0, y: 250, width: 100, height: 50 });
  });
});

describe('format helpers', () => {
  it('formats sizes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(2.5 * 1024 * 1024)).toBe('2.50 MB');
  });
  it('computes savings', () => {
    expect(savings(1000, 160)).toBeCloseTo(0.84);
  });
  it('keeps the source format for "original"', () => {
    expect(resolveFormat('original', 'image/png')).toBe('png');
    expect(resolveFormat('original', 'image/heic')).toBe('jpeg');
    expect(resolveFormat('avif', 'image/png')).toBe('avif');
  });
  it('builds safe names from patterns', () => {
    expect(applyPattern('{name}-{w}x{h}', { name: 'IMG 01.HEIC', index: 0, width: 1080, height: 720, format: 'jpeg' })).toBe('IMG 01-1080x720.jpg');
    expect(applyPattern('trip/{n}', { name: 'a.png', index: 2, width: 1, height: 1, format: 'webp' })).toBe('trip-3.webp');
  });
  it('de-duplicates names in a batch', () => {
    expect(uniqueNames(['a.jpg', 'b.jpg', 'A.jpg'])).toEqual(['a.jpg', 'b.jpg', 'A-2.jpg']);
  });
});
