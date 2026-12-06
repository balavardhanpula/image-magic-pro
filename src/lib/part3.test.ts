import { describe, expect, it } from 'vitest';
import { buildIco, extractPalette } from './devtools';
import { placeOnPage } from './pdf';
import { coverCrop, mmToPx, PAPER_SIZES, PHOTO_SIZES, sheetLayout } from './sheet';

const photo = (id: string) => PHOTO_SIZES.find((p) => p.id === id)!;
const paper = (id: string) => PAPER_SIZES.find((p) => p.id === id)!;

describe('sheetLayout', () => {
  it('fits 35×45 mm photos on a 4×6 in sheet at 300 dpi', () => {
    const L = sheetLayout(photo('35x45'), paper('4x6'));
    expect(L.cell).toEqual({ width: mmToPx(35), height: mmToPx(45) });
    expect(L.slots.length).toBe(L.cols * L.rows);
    expect(L.slots.length).toBeGreaterThanOrEqual(6);
    // Every photo is fully on the paper.
    for (const s of L.slots) {
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.y).toBeGreaterThanOrEqual(0);
      expect(s.x + L.cell.width).toBeLessThanOrEqual(L.width);
      expect(s.y + L.cell.height).toBeLessThanOrEqual(L.height);
    }
  });

  it('turns the paper when that fits more photos', () => {
    const L = sheetLayout(photo('2x2in'), paper('4x6'));
    expect(L.slots.length).toBe(2);
  });

  it('stops at the requested count', () => {
    expect(sheetLayout(photo('35x45'), paper('a4'), 4).slots.length).toBe(4);
  });
});

describe('coverCrop', () => {
  it('crops wide images to a portrait shape from the centre', () => {
    expect(coverCrop(400, 300, 35, 45)).toEqual({ x: (400 - 300 * (35 / 45)) / 2, y: 0, width: 300 * (35 / 45), height: 300 });
  });
});

describe('placeOnPage', () => {
  it('centres and fits images on A4, turning the page for landscape images', () => {
    const p = placeOnPage(4000, 3000, { pageSize: 'a4', margin: 'none' });
    expect(p.pageWidth).toBeGreaterThan(p.pageHeight);
    expect(p.height).toBeCloseTo(595.28, 1);
    expect(p.width / p.height).toBeCloseTo(4 / 3, 5);
    expect(p.x).toBeCloseTo((p.pageWidth - p.width) / 2, 5);
  });

  it('sizes the page to the image when asked', () => {
    const p = placeOnPage(800, 600, { pageSize: 'fit', margin: 'none' });
    expect([p.pageWidth, p.pageHeight]).toEqual([600, 450]);
  });
});

describe('buildIco', () => {
  it('writes a valid icon directory', () => {
    const a = new Uint8Array([1, 2, 3]);
    const b = new Uint8Array([4, 5]);
    const ico = buildIco([{ size: 16, png: a }, { size: 256, png: b }]);
    const v = new DataView(ico.buffer);
    expect(v.getUint16(2, true)).toBe(1);
    expect(v.getUint16(4, true)).toBe(2);
    expect(ico[6]).toBe(16);
    expect(ico[22]).toBe(0); // 256 is stored as 0
    expect(v.getUint32(6 + 12, true)).toBe(38);
    expect(Array.from(ico.slice(38, 41))).toEqual([1, 2, 3]);
    expect(Array.from(ico.slice(41))).toEqual([4, 5]);
  });
});

describe('extractPalette', () => {
  it('finds the main colours and their shares', () => {
    const px: number[] = [];
    for (let i = 0; i < 300; i++) px.push(211, 36, 107, 255);
    for (let i = 0; i < 100; i++) px.push(11, 134, 184, 255);
    for (let i = 0; i < 50; i++) px.push(0, 0, 0, 0); // transparent, ignored
    const p = extractPalette(new Uint8ClampedArray(px), 4);
    expect(p[0].hex).toBe('#d3246b');
    expect(p[0].share).toBeCloseTo(0.75, 2);
    expect(p[1].hex).toBe('#0b86b8');
  });
});
